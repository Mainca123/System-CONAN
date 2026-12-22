import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { advanceSession, api, currentUser, saved, saveLocal, sessionExpired } from "./api";
import { cartLimit, maxCartQuantity } from "./cartConstants";
import HeaderSearch from "./HeaderSearch";
import Icon from "./Icon";
import { BookDetail, Storefront } from "./Storefront";
import { ToastProvider, useToast } from "./Toast";
import { useResource } from "./useResource";
import "./style.css";

const Account = lazy(() => import("./Account"));
const Admin = lazy(() => import("./Admin"));
const AssistantChat = lazy(() => import("./AssistantChat"));
const AuthDialog = lazy(() => import("./AuthDialog"));
const Bookstore = lazy(() => import("./Bookstore"));
const Cart = lazy(() => import("./Cart"));
const Orders = lazy(() => import("./Orders"));

const routeFallback = <p role="status" className="loading-state">Đang tải…</p>;

const paths = {
  shop: "/",
  orders: "/don-hang",
  account: "/tai-khoan",
  bookstore: "/nha-sach",
  admin: "/quan-tri",
  cart: "/gio-hang",
};

function currentSurface() {
  const segment = window.location.pathname.split("/")[1];
  if (segment === "quan-tri") return "admin";
  if (segment === "nha-sach") return "bookstore";
  return "customer";
}

function readRoute() {
  const surface = currentSurface();
  if (surface !== "customer") return { page: surface };
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  const match = /^\/(truyen|don-hang)\/([a-zA-Z0-9-]+)$/.exec(path);
  if (match) return { page: match[1] === "truyen" ? "book" : "orders", id: match[2] };
  return { page: Object.keys(paths).find((page) => paths[page] === path) ?? "missing" };
}

const guestCartKey = "conan-cart:guest";

function cartStorage(user) {
  return user ? `conan-cart:${user.id}` : guestCartKey;
}

function mergeCart(personal, guest) {
  const combined = new Map(personal.map((line) => [line.sku, line]));
  for (const line of guest) {
    const previous = combined.get(line.sku);
    const qty = Math.min(maxCartQuantity, (previous?.qty ?? 0) + line.qty);
    combined.set(line.sku, { ...line, qty });
  }
  return [...combined.values()];
}

function readCart(user) {
  const stored = saved(cartStorage(user), []);
  if (!Array.isArray(stored)) return [];
  return mergeCart([], stored.filter((line) =>
    Number.isSafeInteger(line?.sku) && line.sku > 0 && Number.isSafeInteger(line.qty) && line.qty > 0,
  ));
}

function App() {
  const [surface, setSurface] = useState(currentSurface);
  useEffect(() => {
    const update = () => setSurface(currentSurface());
    window.addEventListener("popstate", update);
    return () => window.removeEventListener("popstate", update);
  }, []);
  return <Surface key={surface} surface={surface} />;
}

const wrongShopRole = "Tài khoản này không dùng để mua hàng. Vui lòng đăng nhập bằng tài khoản khách hàng.";

function Surface({ surface }) {
  const shopping = surface === "customer";
  const [{ identity, cart }, setSession] = useState(() => ({ identity: undefined, cart: shopping ? readCart() : [] }));
  const incompatible = shopping && identity && identity.role !== "customer";
  const user = !shopping || identity?.role === "customer" || identity === undefined ? identity : null;
  const [lookupError, setLookupError] = useState(false);
  const generation = useRef(0);
  const channel = useRef(null);
  const [route, setRoute] = useState(readRoute);
  const [authMode, setAuthMode] = useState(null);
  const [authMessage, setAuthMessage] = useState("");
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [cartVersion, setCartVersion] = useState(0);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [appError, setAppError] = useState("");
  const notify = useToast();
  const [chat, setChat] = useState(false);
  const [chatMounted, setChatMounted] = useState(false);
  const chatButton = useRef(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("");
  const [cartMounted, setCartMounted] = useState(() => readRoute().page === "cart");
  const activeUser = useRef(undefined);
  const completedOrders = useRef(new Set());
  const catalog = useResource("catalog");
  const { page, id } = route;
  useEffect(() => {
    if (page === "cart") setCartMounted(true);
  }, [page]);
  const privatePage = page === "orders" || page === "account";

  const changeSession = useCallback((next, broadcast = false) => {
    if (currentSurface() !== surface) return;
    generation.current++;
    if (broadcast) channel.current?.postMessage("invalidate");
    const previous = activeUser.current;
    activeUser.current = next;
    setLookupError(false);
    if (previous?.id !== next?.id || previous?.role !== next?.role || broadcast) advanceSession();
    setPlacedOrder((current) => current?.owner === next?.id ? current : null);
    setSession((current) => {
      if (!shopping) return { identity: next, cart: [] };
      const oldCustomer = current.identity?.role === "customer" ? current.identity : null;
      const customer = next?.role === "customer" ? next : null;
      if (oldCustomer?.id === customer?.id) return { ...current, identity: next };
      const stored = readCart(customer);
      return { identity: next, cart: customer && !oldCustomer ? mergeCart(stored, current.cart) : stored };
    });
  }, [shopping, surface]);

  const verify = useCallback(async () => {
    const request = ++generation.current;
    try {
      const next = await currentUser();
      if (request !== generation.current) return;
      if (next && activeUser.current?.id !== next.id) setAuthMode(null);
      if (!shopping && activeUser.current && activeUser.current.id !== next?.id) {
        window.history.replaceState(null, "", paths[surface]);
        setRoute(readRoute());
      }
      changeSession(next);
    } catch {
      if (request !== generation.current) return;
      changeSession(null);
      setLookupError(true);
    }
  }, [changeSession, shopping, surface]);

  useEffect(() => {
    verify();
    const events = typeof BroadcastChannel === "function" ? new BroadcastChannel("conan-session") : null;
    channel.current = events;
    if (events) events.onmessage = verify;
    const visible = () => { if (!document.hidden) verify(); };
    const restored = (event) => { if (event.persisted) verify(); };
    document.addEventListener("visibilitychange", visible);
    window.addEventListener("pageshow", restored);
    return () => {
      generation.current++;
      events?.close();
      channel.current = null;
      document.removeEventListener("visibilitychange", visible);
      window.removeEventListener("pageshow", restored);
    };
  }, [verify]);

  function clearPortal() {
    window.history.replaceState(null, "", paths[surface]);
    setRoute(readRoute());
  }

  useEffect(() => {
    if (!identity) return;
    function reauthenticate() {
      if (currentSurface() !== surface) return;
      changeSession(null);
      setAuthMessage("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.");
      if (shopping) setAuthMode("login");
      else clearPortal();
    }
    window.addEventListener(sessionExpired, reauthenticate);
    return () => window.removeEventListener(sessionExpired, reauthenticate);
  }, [identity, changeSession, surface, shopping]);

  useEffect(() => {
    if (!shopping || incompatible || identity === undefined || currentSurface() !== surface) return;
    saveLocal(cartStorage(user), cart);
    if (user?.role === "customer") saveLocal(guestCartKey);
  }, [shopping, surface, incompatible, identity, user, cart]);

  useEffect(() => {
    function backOrForward() {
      if (currentSurface() !== surface) return;
      setRoute(readRoute());
      setAppError("");
    }
    window.addEventListener("popstate", backOrForward);
    return () => window.removeEventListener("popstate", backOrForward);
  }, [surface]);

  const closeChat = useCallback(() => {
    setChat(false);
    chatButton.current?.focus({ preventScroll: true });
  }, []);

  function go(path) {
    if (currentSurface() !== "customer") return;
    if (path !== window.location.pathname) window.history.pushState(null, "", path);
    setRoute(readRoute());
    setAppError("");
    window.scrollTo(0, 0);
  }

  function goShelf({ keepFocus = false } = {}) {
    if (page !== "shop") go(paths.shop);
    requestAnimationFrame(() => {
      const shelf = document.getElementById("ke-truyen");
      if (!keepFocus) shelf?.focus({ preventScroll: true });
      shelf?.scrollIntoView({ block: "start" });
    });
  }

  function setCart(update) {
    if (currentSurface() !== "customer" || activeUser.current?.id !== user?.id) return;
    setSession((current) => ({ ...current, cart: update(current.cart) }));
  }

  function add(book, variant, count = 1) {
    const qtyToAdd = Math.max(1, Math.trunc(Number(count)) || 1);
    const maxAllowed = Math.min(maxCartQuantity, variant.available);
    const line = cart.find((item) => item.sku === variant.id);
    if (!Number.isFinite(maxAllowed) || maxAllowed < 1) {
      setAppError("Tập này đã hết hàng.");
      return false;
    }
    if ((line?.qty ?? 0) >= maxAllowed || (!line && cart.length >= cartLimit)) {
      setAppError(line ? "Đã đạt số lượng tối đa có thể đặt." : `Giỏ hàng có tối đa ${cartLimit} tập và phiên bản khác nhau.`);
      return false;
    }
    const item = {
      sku: variant.id, bookId: book.id, title: book.title, volume: variant.volume,
      edition: variant.edition, price: variant.price, available: variant.available,
    };
    setCart((items) => {
      const existing = items.find((row) => row.sku === item.sku);
      if ((existing?.qty ?? 0) >= maxAllowed || (!existing && items.length >= cartLimit)) return items;
      const next = { ...item, qty: Math.min(maxAllowed, (existing?.qty ?? 0) + qtyToAdd) };
      return existing ? items.map((row) => row.sku === item.sku ? next : row) : [...items, next];
    });
    setAppError("");
    const added = Math.min(qtyToAdd, maxAllowed - (line?.qty ?? 0));
    notify(added > 1 ? `Đã thêm ${added} cuốn vào giỏ hàng` : "Đã thêm vào giỏ hàng");
    return true;
  }

  function runAssistantActions(actions, { showRecommendations = false } = {}) {
    if (currentSurface() !== "customer" || activeUser.current?.id !== user?.id) return;
    if (!Array.isArray(actions) || !actions.length) return;
    for (const action of actions) {
      if (action.type === "SEARCH") {
        if (!showRecommendations) setChat(false);
        setSearchQuery(action.query ?? "");
        setSelectedGenre(action.genre ?? "");
        goShelf({ keepFocus: showRecommendations });
      } else if (action.type === "OPEN_BOOK" && action.bookId) {
        setChat(false);
        go(`/truyen/${encodeURIComponent(action.bookId)}`);
        document.getElementById("main-content")?.focus({ preventScroll: true });
      } else if (action.type === "ADD_TO_CART" && action.bookId && action.variantId) {
        const added = add(
          { id: action.bookId, title: action.bookTitle },
          {
            id: action.variantId,
            volume: action.volume,
            edition: action.edition,
            price: action.price,
            available: action.available,
          },
          action.quantity ?? 1,
        );
        if (!added) {
          setChat(false);
          document.getElementById("main-content")?.focus();
        }
      } else if (action.type === "OPEN_CART") {
        setChat(false);
        go(paths.cart);
        document.getElementById("main-content")?.focus({ preventScroll: true });
      }
    }
  }

  function openAuth(mode) {
    if (incompatible || identity === undefined) return;
    setAuthMessage("");
    setAuthMode(mode);
  }

  function acceptPortal(account) {
    setAuthMessage("");
    changeSession(account, true);
    if (!account && currentSurface() === surface) clearPortal();
  }

  async function acceptCustomer(account) {
    if (account?.role !== "customer") {
      try {
        await api("auth/logout", "POST");
        changeSession(null, true);
      } catch (error) {
        changeSession(account, true);
        return wrongShopRole + " " + error.message + " Hãy đóng hộp thoại và thử đăng xuất lại.";
      }
      return wrongShopRole;
    }
    changeSession(account, true);
  }

  async function logout() {
    if (logoutBusy) return;
    setLogoutBusy(true);
    try {
      await api("auth/logout", "POST");
      if (currentSurface() !== surface) return;
      setChat(false);
      setChatMounted(false);
      setAppError("");
      setAuthMessage("");
      changeSession(null, true);
      setCartVersion((value) => value + 1);
      if (!shopping) clearPortal();
      else {
        notify("Đã đăng xuất.");
        if (["orders", "account"].includes(readRoute().page)) go(paths.shop);
      }
    } catch (error) {
      if (!shopping) throw error;
      setAppError(error.message);
    } finally {
      setLogoutBusy(false);
    }
  }

  function openOrder(orderId) {
    go(`${paths.orders}/${encodeURIComponent(orderId)}`);
  }

  function completed(order, owner) {
    if (currentSurface() !== "customer" || completedOrders.current.has(order.id)) return;
    completedOrders.current.add(order.id);
    const ordered = new Map(order.items.map((item) => [item.sku, item.qty]));
    function removeOrdered(items) {
      return items.map((item) => ({ ...item, qty: item.qty - (ordered.get(item.sku) ?? 0) }))
        .filter((item) => item.qty > 0);
    }
    if (activeUser.current?.role === "customer" && owner === activeUser.current.id) {
      setPlacedOrder({ owner, order });
      setCart(removeOrdered);
      if (readRoute().page === "cart") openOrder(order.id);
    } else {
      const checkoutUser = { id: owner };
      saveLocal(cartStorage(checkoutUser), removeOrdered(readCart(checkoutUser)));
    }
  }

  if (!shopping) {
    const Portal = surface === "admin" ? Admin : Bookstore;
    return (
      <Suspense fallback={routeFallback}>
        {lookupError && <div role="alert" className="alert">Không kiểm tra được phiên đăng nhập. <button onClick={verify}>Thử lại</button></div>}
        {authMessage && <p role="alert" className="alert">{authMessage}</p>}
        <Portal key={user?.id ?? "guest"} catalog={catalog} user={user} onAuthSuccess={acceptPortal} onLogout={logout} />
      </Suspense>
    );
  }

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  return (
    <>
      <header className="site-header">
        <div className="bar">
          <button className="brand" aria-label="Trang chủ Nhà sách Conan" onClick={() => go(paths.shop)}>
            <span className="brand-mark"><Icon name="book" size={23} /></span>
            <span className="brand-type"><strong>Conan<span>.</span></strong><small>NHÀ SÁCH</small></span>
          </button>
          <nav className="main-navigation" aria-label="Menu chính">
            <button aria-current={page === "shop" ? "page" : undefined} onClick={() => go(paths.shop)}>Khám phá</button>
            <button onClick={goShelf}>Kệ truyện</button>
            {user && <>
              <button aria-current={page === "orders" ? "page" : undefined} onClick={() => go(paths.orders)}>Đơn hàng</button>
              <button aria-current={page === "account" ? "page" : undefined} onClick={() => go(paths.account)}>Tài khoản</button>
            </>}
          </nav>
          <HeaderSearch
            books={catalog.data ?? []}
            value={searchQuery}
            onChange={setSearchQuery}
            onSubmit={(term) => {
              setSearchQuery(term);
              goShelf();
            }}
            onSelectBook={(bookId) => go(`/truyen/${bookId}`)}
          />
          <div className="header-actions">
            {!incompatible && (user ? <button className="header-link" disabled={logoutBusy} onClick={logout}>Đăng xuất</button> : <>
              <button className="header-link" disabled={user === undefined} onClick={() => openAuth("login")}>Đăng nhập</button>
              <button className="header-register" disabled={user === undefined} onClick={() => openAuth("register")}>Đăng ký</button>
            </>)}
            <button className="cart" aria-current={page === "cart" ? "page" : undefined} aria-label={`Giỏ hàng ${cartCount}`} onClick={() => go(paths.cart)}>
              <Icon name="bag" size={20} /> <span>Giỏ hàng</span> <b>{cartCount}</b>
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        {incompatible && <div className="session-warning" role="alert">
          <span>Tài khoản này không dùng để mua hàng. Đăng xuất sẽ kết thúc phiên trên các thẻ khác.</span>
          <button disabled={logoutBusy} onClick={logout}>Đăng xuất</button>
        </div>}
        {appError && <p role="alert" className="alert">{appError}</p>}
        <div hidden={page !== "shop"}>
          <Storefront
            catalog={catalog}
            onShelf={goShelf}
            onOpen={(bookId) => go(`/truyen/${bookId}`)}
            query={searchQuery}
            onQueryChange={setSearchQuery}
            genre={selectedGenre}
            onGenreChange={setSelectedGenre}
          />
        </div>
        {page === "book" && <BookDetail key={id} id={id} onAdd={add} onBuyNow={(book, variant, qty) => { if (add(book, variant, qty)) go(paths.cart); }} onShop={() => go(paths.shop)} />}
        {cartMounted && !incompatible && (
          <Suspense fallback={page === "cart" ? routeFallback : null}>
            <Cart key={cartVersion} active={page === "cart"} items={cart} books={catalog.data ?? []} setItems={setCart} user={user}
              signIn={() => openAuth("login")} onShop={() => go(paths.shop)} onComplete={completed} />
          </Suspense>
        )}
        {privatePage && !user && !incompatible && (
          <section className="panel access-panel empty-state">
            <span className="surface-icon"><Icon name="user" size={24} /></span>
            <h1>{page === "orders" ? "Đơn hàng của tôi" : "Tài khoản"}</h1>
            {user === undefined ? <p role="status">Đang kiểm tra phiên đăng nhập…</p> : <>
              <p>Đăng nhập để tiếp tục.</p>
              <button className="primary" onClick={() => openAuth("login")}>Đăng nhập</button>
            </>}
          </section>
        )}
        {page === "orders" && user && (
          <Suspense fallback={routeFallback}>
            <Orders key={user.id + "/" + (id ?? "history")} id={id}
              initialOrder={placedOrder?.owner === user.id && placedOrder.order.id === id ? placedOrder.order : null}
              onList={() => go(paths.orders)} onOpen={openOrder} onShop={() => go(paths.shop)} />
          </Suspense>
        )}
        {page === "account" && user && (
          <Suspense fallback={routeFallback}>
            <Account key={user.id} user={user} />
          </Suspense>
        )}
        {page === "missing" && <section className="panel access-panel empty-state">
          <span className="surface-icon"><Icon name="search" size={24} /></span>
          <h1>Không tìm thấy trang</h1>
          <button onClick={() => go(paths.shop)}>Về kệ truyện</button>
        </section>}
      </main>
      <footer className="site-footer">
        <div className="footer-inner">
          <span><Icon name="book" size={19} /> Nhà sách Conan</span>
          <button className="text-button" onClick={goShelf}>Xem danh mục <Icon name="external" size={15} /></button>
        </div>
      </footer>
      {!incompatible && <button ref={chatButton} className="chatButton" aria-label="Trợ lý Conan" aria-expanded={chat} aria-controls={chat ? "conan-chat" : undefined}
        onClick={() => { setChatMounted(true); setChat(!chat); }}>
        <Icon name={chat ? "close" : "spark"} size={21} /> <span>Trợ lý Conan</span>
      </button>}
      {chatMounted && !incompatible && !lookupError && user !== undefined && (
        <Suspense fallback={null}>
          <AssistantChat
            key={user?.id ?? "guest"}
            open={chat}
            close={closeChat}
            onActions={runAssistantActions}
            onOpenCart={() => runAssistantActions([{ type: "OPEN_CART" }])}
          />
        </Suspense>
      )}
      {authMode && (
        <Suspense fallback={null}>
          <AuthDialog mode={authMode} message={authMessage} onClose={() => setAuthMode(null)}
            onSwitch={setAuthMode} onSuccess={acceptCustomer} />
        </Suspense>
      )}
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <ToastProvider>
    <a className="skip-link" href="#main-content">Chuyển tới nội dung chính</a>
    <App />
  </ToastProvider>,
);
