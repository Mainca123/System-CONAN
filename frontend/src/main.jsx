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

function readRoute() {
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
  const [{ user, cart }, setSession] = useState(() => ({ user: undefined, cart: readCart() }));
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
  const admin = user?.role === "admin";
  const staff = user?.role === "staff" || admin;
  const privatePage = page === "orders" || page === "account";

  const changeSession = useCallback((nextUser) => {
    activeUser.current = nextUser;
    advanceSession();
    setPlacedOrder((current) => current?.owner === nextUser?.id ? current : null);
    setSession((current) => {
      if (current.user?.id === nextUser?.id) return { user: nextUser, cart: current.cart };
      const stored = readCart(nextUser);
      return { user: nextUser, cart: nextUser && !current.user ? mergeCart(stored, current.cart) : stored };
    });
  }, []);

  useEffect(() => {
    let active = true;
    currentUser().then(
      (nextUser) => { if (active) changeSession(nextUser); },
      () => { if (active) changeSession(null); },
    );
    return () => { active = false; };
  }, [changeSession]);

  useEffect(() => {
    if (!user) return;
    function reauthenticate() {
      changeSession(null);
      const currentPage = readRoute().page;
      if (currentPage === "admin" || currentPage === "bookstore") return;
      setAuthMessage("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.");
      setAuthMode("login");
    }
    window.addEventListener(sessionExpired, reauthenticate);
    return () => window.removeEventListener(sessionExpired, reauthenticate);
  }, [user, changeSession]);

  useEffect(() => {
    saveLocal(cartStorage(user), cart);
    if (user) saveLocal(guestCartKey);
  }, [user, cart]);

  useEffect(() => {
    function backOrForward() {
      setRoute(readRoute());
      setAppError("");
    }
    window.addEventListener("popstate", backOrForward);
    return () => window.removeEventListener("popstate", backOrForward);
  }, []);

  const closeChat = useCallback(() => {
    setChat(false);
    chatButton.current?.focus({ preventScroll: true });
  }, []);

  function go(path) {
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
    setAuthMessage("");
    setAuthMode(mode);
  }

  async function logout() {
    setLogoutBusy(true);
    try {
      await api("auth/logout", "POST");
      setChat(false);
      setChatMounted(false);
      notify("Đã đăng xuất.");
      changeSession(null);
      setCartVersion((value) => value + 1);
      if (["orders", "account", "admin", "bookstore"].includes(readRoute().page)) go(paths.shop);
    } catch (error) {
      setAppError(error.message);
    } finally {
      setLogoutBusy(false);
    }
  }

  function openOrder(orderId) {
    go(`${paths.orders}/${encodeURIComponent(orderId)}`);
  }

  function completed(order, owner) {
    if (completedOrders.current.has(order.id)) return;
    completedOrders.current.add(order.id);
    const ordered = new Map(order.items.map((item) => [item.sku, item.qty]));
    function removeOrdered(items) {
      return items.map((item) => ({ ...item, qty: item.qty - (ordered.get(item.sku) ?? 0) }))
        .filter((item) => item.qty > 0);
    }
    if (owner === activeUser.current?.id) {
      setPlacedOrder({ owner, order });
      setCart(removeOrdered);
      if (readRoute().page === "cart") openOrder(order.id);
    } else {
      const checkoutUser = { id: owner };
      saveLocal(cartStorage(checkoutUser), removeOrdered(readCart(checkoutUser)));
    }
  }

  if (page === "admin") {
    return (
      <Suspense fallback={routeFallback}>
        <Admin catalog={catalog} user={user} onAuthSuccess={changeSession} onLogout={logout} onGoStorefront={() => go(paths.shop)} />
      </Suspense>
    );
  }

  if (page === "bookstore") {
    return (
      <Suspense fallback={routeFallback}>
        <Bookstore catalog={catalog} user={user} onAuthSuccess={changeSession} onLogout={logout} onGoStorefront={() => go(paths.shop)} />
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
            {user ? <button className="header-link" disabled={logoutBusy} onClick={logout}>Đăng xuất</button> : <>
              <button className="header-link" disabled={user === undefined} onClick={() => openAuth("login")}>Đăng nhập</button>
              <button className="header-register" disabled={user === undefined} onClick={() => openAuth("register")}>Đăng ký</button>
            </>}
            <button className="cart" aria-current={page === "cart" ? "page" : undefined} aria-label={`Giỏ hàng ${cartCount}`} onClick={() => go(paths.cart)}>
              <Icon name="bag" size={20} /> <span>Giỏ hàng</span> <b>{cartCount}</b>
            </button>
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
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
        {cartMounted && (
          <Suspense fallback={page === "cart" ? routeFallback : null}>
            <Cart key={cartVersion} active={page === "cart"} items={cart} books={catalog.data ?? []} setItems={setCart} user={user}
              signIn={() => openAuth("login")} onShop={() => go(paths.shop)} onComplete={completed} />
          </Suspense>
        )}
        {privatePage && !user && (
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
      <button ref={chatButton} className="chatButton" aria-label="Trợ lý Conan" aria-expanded={chat} aria-controls={chat ? "conan-chat" : undefined}
        onClick={() => { setChatMounted(true); setChat(!chat); }}>
        <Icon name={chat ? "close" : "spark"} size={21} /> <span>Trợ lý Conan</span>
      </button>
      {chatMounted && user !== undefined && (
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
          <AuthDialog key={authMode} mode={authMode} message={authMessage} onClose={() => setAuthMode(null)}
            onSwitch={setAuthMode} onSuccess={(nextUser) => {
              changeSession(nextUser);
              setAuthMode(null);
              if (nextUser?.role === "admin") go(paths.admin);
              else if (nextUser?.role === "staff") go(paths.bookstore);
            }} />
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
