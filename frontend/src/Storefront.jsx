import React, { Suspense, lazy, useEffect, useMemo, useState } from "react";
import { money } from "./api";
import BookCover from "./BookCover";
import Icon from "./Icon";
import { useResource } from "./useResource";

const BookPreviewModal = lazy(() => import("./BookPreviewModal"));

function searchable(value) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

const inStock = (book) => book.available > 0;
const onSale = (book) => Boolean(book.promoted || book.salePercent > 0 || (book.price != null && book.listPrice > book.price));

function byPrice(direction) {
  return (a, b) => {
    if (a.price == null || b.price == null) return Number(a.price == null) - Number(b.price == null);
    return direction * (a.price - b.price);
  };
}

const sortOrders = {
  ascending: byPrice(1),
  descending: byPrice(-1),
  promotion: (a, b) => Number(onSale(b)) - Number(onSale(a)),
  stock: (a, b) => Number(inStock(b)) - Number(inStock(a)),
};

function ShelfSkeleton() {
  return (
    <div role="status" aria-label="Đang tải kệ truyện" className="catalogue-grid shelf-skeleton">
      {Array.from({ length: 8 }, (_, index) => (
        <div key={index} className="skeleton-card" aria-hidden="true">
          <div className="book-art--card" />
          <div className="tile-content"><span /><span /><span /><span /></div>
        </div>
      ))}
    </div>
  );
}

export function Storefront({ catalog, onOpen, onShelf, query = "", onQueryChange, genre = "", onGenreChange }) {
  const { data: books = [], error, loading, reload } = catalog;
  const [localGenre, setLocalGenre] = useState("");
  const [localQuery, setLocalQuery] = useState("");
  const [sort, setSort] = useState("default");
  const [stockOnly, setStockOnly] = useState(false);
  const activeGenre = onGenreChange ? genre : localGenre;
  const activeQuery = onQueryChange ? query : localQuery;
  const setGenre = onGenreChange ?? setLocalGenre;
  const setQuery = onQueryChange ?? setLocalQuery;
  const search = searchable(activeQuery.trim());
  const genres = useMemo(
    () => ["", ...new Set(books.map((book) => book.genre))],
    [books],
  );
  const indexedBooks = useMemo(
    () => books.map((book) => ({ book, text: searchable(`${book.title} ${book.author} ${book.genre}`) })),
    [books],
  );
  const filtered = useMemo(() => {
    const matches = indexedBooks
      .filter(({ book, text }) => (!activeGenre || book.genre === activeGenre)
        && (!stockOnly || inStock(book)) && (!search || text.includes(search)))
      .map(({ book }) => book);
    return sort === "default" ? matches : matches.sort(sortOrders[sort]);
  }, [indexedBooks, activeGenre, search, stockOnly, sort]);
  const featured = books[0];

  return (
    <>
      <section className="hero" aria-labelledby="store-title">
        <div className="hero-visual" aria-hidden="true">
          <img src="/media/conan-editorial-hero.webp" alt="" width="1536" height="1024" fetchPriority="high" decoding="async" />
        </div>
        <div className="hero-copy">
          <h1 id="store-title">Một trang sách,<br /><em>một thế giới.</em></h1>
          <p>Tìm bộ truyện Việt cho lần đọc tiếp theo, từ kỳ ảo đến trinh thám.</p>
          <div className="hero-actions">
            <button className="hero-primary" onClick={onShelf}>Khám phá kệ truyện <Icon name="down" size={17} /></button>
            {featured && <button className="hero-featured" onClick={() => onOpen(featured.id)}>
              Bộ truyện nổi bật <Icon name="external" size={15} />
            </button>}
          </div>
        </div>
      </section>
      <section className="catalogue" id="ke-truyen" tabIndex={-1} aria-labelledby="shelf-title">
        <div className="catalogue-heading">
          <h2 id="shelf-title">Kệ truyện</h2>
          {!!books.length && <span className="result-count" aria-live="polite">{filtered.length} bộ truyện</span>}
        </div>
        {!!books.length && <div className="catalogue-toolbar">
          <div className="filters" role="group" aria-label="Lọc theo thể loại">
            {genres.map((item) => (
              <button key={item} className={activeGenre === item ? "active" : ""} aria-pressed={activeGenre === item} onClick={() => setGenre(item)}>
                {item || "Tất cả"}
              </button>
            ))}
          </div>
          <div className="catalogue-options">
            <button className="stock-filter" aria-pressed={stockOnly} onClick={() => setStockOnly(!stockOnly)}>
              <span aria-hidden="true">{stockOnly && <Icon name="check" size={13} />}</span>
              Chỉ hiện còn hàng
            </button>
            <select aria-label="Sắp xếp" value={sort} onChange={(event) => setSort(event.target.value)}>
              <option value="default">Mặc định</option>
              <option value="ascending">Giá thấp → cao</option>
              <option value="descending">Giá cao → thấp</option>
              <option value="promotion">Đang khuyến mãi</option>
              <option value="stock">Sẵn hàng</option>
            </select>
          </div>
        </div>}
        {error && <p role="alert" className="alert">{error.message}{" "}<button onClick={reload}>Tải lại</button></p>}
        {loading && !books.length && <ShelfSkeleton />}
        {!loading && !error && !filtered.length && <div className="empty-state panel">
          <span className="surface-icon"><Icon name="search" size={25} /></span>
          <p>{books.length ? "Không tìm thấy bộ truyện." : "Kệ truyện đang được cập nhật."}</p>
          {(activeQuery || activeGenre || stockOnly) && <button onClick={() => { setQuery(""); setGenre(""); setStockOnly(false); }}>Xóa bộ lọc</button>}
        </div>}
        {!!filtered.length && <div className="catalogue-grid">
          {filtered.map((book) => (
            <button className="tile" key={book.id} onClick={() => onOpen(book.id)}>
              <BookCover book={book} />
              <span className="tile-content">
                <small className="tile-genre">{book.genre}</small>
                <strong className="tile-title">{book.title}</strong>
                <span className="tile-author">{book.author}</span>
                <span className="tile-footer">
                  {book.price == null ? (
                    <strong>Chưa mở bán</strong>
                  ) : book.listPrice && book.listPrice > book.price ? (
                    <span className="price-group">
                      <strong>{money(book.price)}</strong>
                      <del className="price-original">{money(book.listPrice)}</del>
                      {book.salePercent ? <span className="promo-badge">-{book.salePercent}%</span> : null}
                    </span>
                  ) : (
                    <strong>{money(book.price)}</strong>
                  )}
                  <span className="tile-arrow"><Icon name="arrow" size={17} /></span>
                </span>
                {book.price != null && !inStock(book) && <small className="stock-label">Tạm hết hàng</small>}
              </span>
            </button>
          ))}
        </div>}
      </section>
    </>
  );
}

export function BookDetail({ id, onAdd, onBuyNow, onShop }) {
  const { data: book, error, loading, reload } = useResource(`catalog/${encodeURIComponent(id)}`);
  const [variantId, setVariantId] = useState(null);
  const [qty, setQty] = useState(1);
  const [previewOpen, setPreviewOpen] = useState(false);
  const variants = book?.variants ?? [];
  const selected = variants.find((item) => item.id === variantId)
    ?? variants.find((item) => item.available > 0) ?? variants[0];
  const maxQty = selected?.available ? Math.min(99, selected.available) : 1;

  useEffect(() => {
    setQty(1);
  }, [selected?.id]);

  function updateQty(value) {
    const parsed = Number.parseInt(value, 10);
    if (Number.isNaN(parsed)) {
      setQty(1);
      return;
    }
    setQty(Math.max(1, Math.min(maxQty, parsed)));
  }

  return (
    <>
      <button className="back" onClick={onShop}><Icon name="back" size={17} /> Kệ truyện</button>
      {loading && <p role="status" className="loading-state">Đang tải thông tin bộ truyện…</p>}
      {error && <p role="alert" className="alert">{error.message}{" "}<button onClick={reload}>Thử lại</button></p>}
      {book && (
        <div className="detail">
          <div className="detail-media">
            <button
              type="button"
              className="detail-cover-button"
              onClick={() => setPreviewOpen(true)}
              aria-label={`Đọc thử 5 trang đầu của ${book.title}`}
            >
              <BookCover book={book} size="detail" />
            </button>
            <button type="button" className="preview-trigger" onClick={() => setPreviewOpen(true)}>
              <Icon name="book" size={18} /> Đọc thử 5 trang đầu
            </button>
          </div>
          <article className="detail-copy">
            <span className="product-genre">{book.genre}</span>
            <h1>{book.title}</h1>
            <p className="detail-author">{book.author}</p>
            <p className="detail-description">{book.description}</p>
            {selected ? (
              <div className="purchase-panel">
                <div className="purchase-summary">
                  <span className="price-group">
                    <strong>{money(selected.price)}</strong>
                    {selected.listPrice && selected.listPrice > selected.price && (
                      <>
                        <del className="price-original">{money(selected.listPrice)}</del>
                        <span className="promo-badge">
                          {selected.promotion?.name
                            ? `${selected.promotion.name} (-${selected.savingsPercent ?? selected.salePercent}%)`
                            : `-${selected.savingsPercent ?? selected.salePercent}%`}
                        </span>
                      </>
                    )}
                  </span>
                  <span className={`availability${selected.available ? "" : " unavailable"}`}>
                    <span aria-hidden="true" />{selected.available ? `Còn ${selected.available} cuốn` : "Hết hàng"}
                  </span>
                </div>
                <label htmlFor="book-variant">Tập và phiên bản</label>
                <select id="book-variant" value={selected.id} onChange={(event) => setVariantId(Number(event.target.value))}>
                  {variants.map((item) => <option key={item.id} value={item.id}>
                    Tập {item.volume} · {item.edition}{item.available ? "" : " · Hết hàng"}
                  </option>)}
                </select>
                <div className="qty-field">
                  <label htmlFor="book-qty">Số lượng</label>
                  <div className="qty-stepper">
                    <button
                      type="button"
                      aria-label="Giảm số lượng"
                      disabled={!selected.available || qty <= 1}
                      onClick={() => setQty((current) => Math.max(1, current - 1))}
                    >
                      −
                    </button>
                    <input
                      id="book-qty"
                      type="number"
                      min="1"
                      max={maxQty}
                      value={qty}
                      disabled={!selected.available}
                      onChange={(event) => updateQty(event.target.value)}
                    />
                    <button
                      type="button"
                      aria-label="Tăng số lượng"
                      disabled={!selected.available || qty >= maxQty}
                      onClick={() => setQty((current) => Math.min(maxQty, current + 1))}
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="actions">
                  <button className="primary" disabled={!selected.available} onClick={() => onAdd(book, selected, qty)}>
                    <Icon name="bag" size={19} /> Thêm vào giỏ
                  </button>
                  <button className="buy-now" disabled={!selected.available} onClick={() => onBuyNow(book, selected, qty)}>
                    Mua ngay <Icon name="arrow" size={18} />
                  </button>
                </div>
              </div>
            ) : <p>Bộ truyện hiện chưa có phiên bản nào được mở bán.</p>}
          </article>
        </div>
      )}
      {previewOpen && book && (
        <Suspense fallback={null}>
          <BookPreviewModal
            book={book}
            selectedVariant={selected}
            onClose={() => setPreviewOpen(false)}
            onBuyNow={() => {
              setPreviewOpen(false);
              if (selected?.available) onBuyNow(book, selected, qty);
            }}
          />
        </Suspense>
      )}
    </>
  );
}
