import React, { useState } from "react";
import { money } from "./api";
import BookCover from "./BookCover";
import Icon from "./Icon";
import { useResource } from "./useResource";

function searchable(value) {
  return value.toLocaleLowerCase("vi").normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
}

export function Storefront({ catalog, onOpen, onShelf, query = "", onQueryChange, genre = "", onGenreChange }) {
  const { data: books = [], error, loading, reload } = catalog;
  const [localGenre, setLocalGenre] = useState("");
  const [localQuery, setLocalQuery] = useState("");
  const activeGenre = onGenreChange ? genre : localGenre;
  const activeQuery = onQueryChange ? query : localQuery;
  const setGenre = onGenreChange ?? setLocalGenre;
  const setQuery = onQueryChange ?? setLocalQuery;
  const search = searchable(activeQuery.trim());
  const filtered = books.filter((book) =>
    (!activeGenre || book.genre === activeGenre) && searchable(`${book.title} ${book.author}`).includes(search),
  );
  const featured = books[0];

  return (
    <>
      <section className="hero" aria-labelledby="store-title">
        <div className="hero-visual" aria-hidden="true">
          <img src="/media/conan-editorial-hero.webp" alt="" width="1536" height="1024" fetchPriority="high" />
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
          <div className="catalogue-search">
            <Icon name="search" />
            <input type="search" placeholder="Tìm truyện, tác giả…" aria-label="Tìm truyện"
              value={activeQuery} onChange={(event) => setQuery(event.target.value)} />
          </div>
        </div>
        {!!books.length && <div className="catalogue-toolbar">
          <div className="filters" role="group" aria-label="Lọc theo thể loại">
            {["", ...new Set(books.map((book) => book.genre))].map((item) => (
              <button key={item} className={activeGenre === item ? "active" : ""} aria-pressed={activeGenre === item} onClick={() => setGenre(item)}>
                {item || "Tất cả"}
              </button>
            ))}
          </div>
          <span className="result-count">{filtered.length} bộ truyện</span>
        </div>}
        {error && <p role="alert" className="alert">{error.message}{" "}<button onClick={reload}>Tải lại</button></p>}
        {loading && !books.length && <p role="status" className="loading-state">Đang tải kệ truyện…</p>}
        {!loading && !error && !filtered.length && <div className="empty-state panel">
          <span className="surface-icon"><Icon name="search" size={25} /></span>
          <p>Không tìm thấy bộ truyện.</p>
          {(activeQuery || activeGenre) && <button onClick={() => { setQuery(""); setGenre(""); }}>Xóa bộ lọc</button>}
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
                  <strong>{book.price == null ? "Chưa mở bán" : money(book.price)}</strong>
                  <span className="tile-arrow"><Icon name="arrow" size={17} /></span>
                </span>
                {book.price != null && !book.available && <small className="stock-label">Tạm hết hàng</small>}
              </span>
            </button>
          ))}
        </div>}
      </section>
    </>
  );
}

export function BookDetail({ id, onAdd, onCart, onShop }) {
  const { data: book, error, loading, reload } = useResource(`catalog/${encodeURIComponent(id)}`);
  const [variantId, setVariantId] = useState(null);
  const variants = book?.variants ?? [];
  const selected = variants.find((item) => item.id === variantId)
    ?? variants.find((item) => item.available > 0) ?? variants[0];

  return (
    <>
      <button className="back" onClick={onShop}><Icon name="back" size={17} /> Kệ truyện</button>
      {loading && <p role="status" className="loading-state">Đang tải thông tin bộ truyện…</p>}
      {error && <p role="alert" className="alert">{error.message}{" "}<button onClick={reload}>Thử lại</button></p>}
      {book && (
        <div className="detail">
          <BookCover book={book} size="detail" />
          <article className="detail-copy">
            <span className="product-genre">{book.genre}</span>
            <h1>{book.title}</h1>
            <p className="detail-author">{book.author}</p>
            <p className="detail-description">{book.description}</p>
            {selected ? (
              <div className="purchase-panel">
                <div className="purchase-summary">
                  <strong>{money(selected.price)}</strong>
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
                <div className="actions">
                  <button className="primary" disabled={!selected.available} onClick={() => onAdd(book, selected)}>
                    <Icon name="bag" size={19} /> Thêm vào giỏ
                  </button>
                  <button onClick={onCart}>Xem giỏ hàng</button>
                </div>
              </div>
            ) : <p>Bộ truyện hiện chưa có phiên bản nào được mở bán.</p>}
          </article>
        </div>
      )}
    </>
  );
}
