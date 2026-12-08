import React, { useCallback, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { advanceSession, api, currentUser, saved, sessionExpired } from "./api";
import Account from "./Account";
import Admin from "./Admin";
import AssistantChat from "./AssistantChat";
import AuthDialog from "./AuthDialog";
import Bookstore from "./Bookstore";
import Cart, { cartLimit } from "./Cart";
import HeaderSearch from "./HeaderSearch";
import Icon from "./Icon";
import Orders from "./Orders";
import { BookDetail, Storefront } from "./Storefront";
import { useResource } from "./useResource";
import "./style.css";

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
    const qty = Math.min(99, (previous?.qty ?? 0) + line.qty);
    combined.set(line.sku, { ...line, qty });
  }
  return [...combined.values()];
}

function App() {
  const [{ user, cart }, setSession] = useState(() => ({ user: undefined, cart: saved(guestCartKey, []) }));
  const [route, setRoute] = useState(readRoute);
  const [authMode, setAuthMode] = useState(null);
  const [authMessage, setAuthMessage] = useState("");
  const [logoutBusy, setLogoutBusy] = useState(false);
  const [cartVersion, setCartVersion] = useState(0);
  const [appError, setAppError] = useState("");
  const [notice, setNotice] = useState("");
  const [chat, setChat] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedGenre, setSelectedGenre] = useState("");
  const activeUser = useRef(undefined);
  const completedOrders = useRef(new Set());
  const catalog = useResource("catalog");
  const { page, id } = route;
  const admin = user?.role === "admin";
  const staff = user?.role === "staff" || admin;
  const privatePage = ["orders", "account", "admin", "bookstore"].includes(page);

  const changeSession = useCallback((nextUser) => {
    activeUser.current = nextUser;
    advanceSession();
    setSession((current) => {
      if (current.user?.id === nextUser?.id) return { user: nextUser, cart: current.cart };
      const stored = saved(cartStorage(nextUser), []);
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
      setAuthMessage("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để tiếp tục.");
      setAuthMode("login");
    }
    window.addEventListener(sessionExpired, reauthenticate);
    return () => window.removeEventListener(sessionExpired, reauthenticate);
  }, [user, changeSession]);

  useEffect(() => {
    localStorage.setItem(cartStorage(user), JSON.stringify(cart));
    if (user) localStorage.removeItem(guestCartKey);
  }, [user, cart]);

  useEffect(() => {
    function backOrForward() {
      setRoute(readRoute());
      setAppError("");
    }
    window.addEventListener("popstate", backOrForward);
    return () => window.removeEventListener("popstate", backOrForward);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3200);
    return () => clearTimeout(timer);
  }, [notice]);

  function go(path) {
    if (path !== window.location.pathname) window.history.pushState(null, "", path);
    setRoute(readRoute());
    setAppError("");
    window.scrollTo(0, 0);
  }

  function goShelf() {
    if (page !== "shop") go(paths.shop);
    requestAnimationFrame(() => {
      const shelf = document.getElementById("ke-truyen");
      shelf?.focus({ preventScroll: true });
      shelf?.scrollIntoView({ block: "start" });
    });
  }

  function setCart(update) {
    setSession((current) => ({ ...current, cart: update(current.cart) }));
  }

  function add(book, variant, count = 1) {
    const qtyToAdd = Math.max(1, Number(count) || 1);
    const maxAllowed = Math.min(99, variant.available);
    const line = cart.find((item) => item.sku === variant.id);
    if ((line?.qty ?? 0) >= maxAllowed || (!line && cart.length >= cartLimit)) {
      setAppError(line ? "Đã đạt số lượng tối đa có thể đặt." : `Giỏ hàng có tối đa ${cartLimit} tập và phiên bản khác nhau.`);
      return;
    }
    const nextQty = Math.min(maxAllowed, (line?.qty ?? 0) + qtyToAdd);
    const item = {
      sku: variant.id, bookId: book.id, qty: nextQty, title: book.title, volume: variant.volume,
      edition: variant.edition, price: variant.price, available: variant.available,
    };
    setCart((items) => line ? items.map((row) => row.sku === item.sku ? item : row) : [...items, item]);
    setAppError("");
    setNotice(qtyToAdd > 1 ? `Đã thêm ${qtyToAdd} cuốn vào giỏ hàng` : "Đã thêm vào giỏ hàng");
  }

  function runAssistantActions(actions) {
    if (!Array.isArray(actions) || !actions.length) return;
    for (const action of actions) {
      if (action.type === "SEARCH") {
        setSearchQuery(action.query ?? "");
        setSelectedGenre(action.genre ?? "");
        goShelf();
      } else if (action.type === "OPEN_BOOK" && action.bookId) {
        go(`/truyen/${encodeURIComponent(action.bookId)}`);
      } else if (action.type === "ADD_TO_CART" && action.bookId && action.variantId) {
        add(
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
      } else if (action.type === "OPEN_CART") {
        go(paths.cart);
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

  function completed(order) {
    if (completedOrders.current.has(order.id)) return;
    completedOrders.current.add(order.id);
    const ordered = new Map(order.items.map((item) => [item.sku, item.qty]));
    function removeOrdered(items) {
      return items.map((item) => ({ ...item, qty: item.qty - (ordered.get(item.sku) ?? 0) }))
        .filter((item) => item.qty > 0);
    }
    if (order.owner === activeUser.current?.id) {
      setCart(removeOrdered);
      if (readRoute().page === "cart") openOrder(order.id);
    } else {
      const key = cartStorage({ id: order.owner });
      localStorage.setItem(key, JSON.stringify(removeOrdered(saved(key, []))));
    }
  }

  const cartCount = cart.reduce((sum, item) => sum + item.qty, 0);
  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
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
            {staff && <button aria-current={page === "bookstore" ? "page" : undefined} onClick={() => go(paths.bookstore)}>Nhà sách</button>}
            {admin && <button aria-current={page === "admin" ? "page" : undefined} onClick={() => go(paths.admin)}>Quản trị</button>}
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
      <main id="main-content">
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
        {page === "book" && <BookDetail key={id} id={id} onAdd={add} onBuyNow={(book, variant, qty) => { add(book, variant, qty); go(paths.cart); }} onShop={() => go(paths.shop)} />}
        <Cart key={cartVersion} active={page === "cart"} items={cart} books={catalog.data ?? []} setItems={setCart} user={user}
          signIn={() => openAuth("login")} onShop={() => go(paths.shop)} onComplete={completed} />
        {privatePage && !user && (
          <section className="panel access-panel empty-state">
            <span className="surface-icon"><Icon name="user" size={24} /></span>
            <h1>{page === "orders" ? "Đơn hàng của tôi" : page === "account" ? "Tài khoản" : page === "bookstore" ? "Nhà sách Conan · Vận hành" : "Quản trị nhà sách"}</h1>
            {user === undefined ? <p role="status">Đang kiểm tra phiên đăng nhập…</p> : <>
              <p>Đăng nhập để tiếp tục.</p>
              <button className="primary" onClick={() => openAuth("login")}>Đăng nhập</button>
            </>}
          </section>
        )}
        {page === "orders" && user && <Orders key={id ?? "history"} id={id}
          onList={() => go(paths.orders)} onOpen={openOrder} onShop={() => go(paths.shop)} />}
        {page === "account" && user && <Account key={user.id} user={user} />}
        {page === "bookstore" && staff && <Bookstore catalog={catalog} />}
        {page === "bookstore" && user && !staff && <section className="panel access-panel empty-state">
          <span className="surface-icon"><Icon name="user" size={24} /></span>
          <h1>Nhà sách Conan · Vận hành</h1>
          <p role="alert">Tài khoản của bạn không có quyền truy cập trang Nhà sách.</p>
          <button onClick={() => go(paths.shop)}>Về kệ truyện</button>
        </section>}
        {page === "admin" && admin && <Admin catalog={catalog} user={user} />}
        {page === "admin" && user && !admin && <section className="panel access-panel empty-state">
          <span className="surface-icon"><Icon name="user" size={24} /></span>
          <h1>Quản trị nhà sách</h1>
          <p role="alert">Tài khoản của bạn không có quyền quản trị.</p>
          <button onClick={() => go(paths.shop)}>Về kệ truyện</button>
        </section>}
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
      {notice && <div role="status" className="toast"><Icon name="check" size={19} /> {notice}</div>}
      {page !== "admin" && (
        <button className="chatButton" aria-label="Trợ lý Conan" aria-expanded={chat} aria-controls={chat ? "conan-chat" : undefined} onClick={() => setChat((value) => !value)}>
          <Icon name={chat ? "close" : "spark"} size={21} /> <span>Trợ lý Conan</span>
        </button>
      )}
      {chat && page !== "admin" && (
        <AssistantChat
          close={() => setChat(false)}
          messages={chatMessages}
          setMessages={setChatMessages}
          onActions={runAssistantActions}
          onOpenCart={() => go(paths.cart)}
        />
      )}
      {authMode && <AuthDialog key={authMode} mode={authMode} message={authMessage} onClose={() => setAuthMode(null)}
        onSwitch={setAuthMode} onSuccess={(nextUser) => {
          changeSession(nextUser);
          setAuthMode(null);
        }} />}
    </>
  );
}

createRoot(document.getElementById("root")).render(<App />);
