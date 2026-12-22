import React, { useId, useRef, useState } from "react";
import { api } from "./api";
import BookCover from "./BookCover";
import { genres } from "./bookThemes";
import { parsePreview, serializePreview } from "./bookPreviews";
import { BookPrice, CoverPicker, PreviewEditor, SaleStatus, StoreCard, compressCover } from "./BookEditor";
import Icon from "./Icon";

const blank = { title: "", genre: "", author: "", description: "" };

/**
 * Shared form field renderer for book and AI document forms.
 */
export function Fields({ value, set, fields }) {
  const formId = useId();
  return Object.entries(fields).map(([k, [label, maxLength]]) => (
    <div className="admin-field" key={k}>
      <label htmlFor={`${formId}-${k}`}>{label}</label>
      {["body", "description"].includes(k) ? (
        <textarea
          id={`${formId}-${k}`}
          required
          maxLength={maxLength}
          value={value[k] ?? ""}
          onChange={(e) => set({ ...value, [k]: e.target.value })}
        />
      ) : (
        <input
          id={`${formId}-${k}`}
          list={k === "genre" ? `${formId}-genres` : undefined}
          role={k === "genre" ? "textbox" : undefined}
          required
          maxLength={maxLength}
          value={value[k] ?? ""}
          onChange={(e) => set({ ...value, [k]: e.target.value })}
        />
      )}
      {k === "genre" && (
        <datalist id={`${formId}-genres`}>
          {genres.map((genre) => <option key={genre} value={genre} />)}
        </datalist>
      )}
    </div>
  ));
}

const openingSku = { volume: "1", edition: "Bìa mềm", price: "", quantity: "1", salePercent: "0" };
const emptySku = { volume: "", edition: "", price: "", quantity: "", salePercent: "0" };

function skuPayload(sku) {
  return {
    volume: Number(sku.volume),
    edition: sku.edition.trim(),
    price: Number(sku.price),
    quantity: Number(sku.quantity),
    salePercent: Number(sku.salePercent),
  };
}

function SkuFields({ value, set, initial = false }) {
  return (
    <div className="sku-fields">
      {[
        ["volume", initial ? "Tập đầu tiên" : "Tập", 1, 2147483647],
        ["edition", initial ? "Phiên bản đầu tiên" : "Phiên bản"],
        ["price", initial ? "Giá bán mở bán (đ)" : "Giá bán", 1, 100000000],
        ["quantity", initial ? "Tồn kho ban đầu" : "Tồn đầu", 0, 2147483647],
        ["salePercent", "Giảm giá (%)", 0, 90],
      ].map(([key, label, min, max]) => (
        <label key={key}>
          {label}
          <input
            name={key}
            type={min == null ? "text" : "number"}
            min={min}
            max={max}
            maxLength={key === "edition" ? 80 : undefined}
            pattern={key === "edition" ? ".*\\S.*" : undefined}
            required={!initial || (key !== "price" && value.price > 0)}
            placeholder={key === "price" ? "Ví dụ 50000" : undefined}
            value={value[key]}
            onChange={(e) => set({ ...value, [key]: e.target.value })}
          />
        </label>
      ))}
    </div>
  );
}

function BookIndex({ books, catalog, bookLoading, selectBook }) {
  const [query, setQuery] = useState("");
  const filtered = books.filter((item) =>
    [item.title, item.author, item.genre].some((text) =>
      text?.toLocaleLowerCase("vi").includes(query.trim().toLocaleLowerCase("vi"))));
  return (
    <section className="panel admin-book-index" aria-labelledby="admin-index-title">
      <div className="heading">
        <h2 id="admin-index-title">Bộ truyện hiện có</h2>
        {!!books.length && <span className="result-count">{filtered.length} bộ truyện</span>}
      </div>
      <input type="search" placeholder="Tìm nhanh bộ truyện…" aria-label="Tìm nhanh bộ truyện"
        value={query} onChange={(e) => setQuery(e.target.value)} />
      {catalog?.loading && !books.length && <p className="loading-state" role="status">Đang tải danh mục…</p>}
      {!catalog?.loading && !catalog?.error && !filtered.length && (
        <p>{books.length ? "Không tìm thấy bộ truyện." : "Danh mục đang trống."}</p>
      )}
      <ul>
        {filtered.map((item) => (
          <li key={item.id}>
            <button type="button" className="admin-book-row" disabled={bookLoading}
              onClick={() => selectBook(String(item.id))}>
              <BookCover book={item} size="mini" />
              <span>
                <strong>{item.title}</strong>
                <small>{item.author} · {item.genre}</small>
                <small><BookPrice item={item} /> · Còn {item.available ?? 0} cuốn</small>
              </span>
              <SaleStatus item={item} />
              <Icon name="chevron" size={17} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function BookManager({ catalog, allowArchive = true }) {
  const [book, setBook] = useState(blank);
  const [preview, setPreview] = useState({ pages: [] });
  const [opening, setOpening] = useState(true);
  const [sku, setSku] = useState(openingSku);
  const [coverFailed, setCoverFailed] = useState(false);
  const [selectedBook, setSelectedBook] = useState("");
  const [bookLoading, setBookLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bookRequest = useRef(0);
  const selectId = useId();
  const books = catalog?.data ?? [];
  const previewJson = serializePreview(preview);
  const previewCount = (preview?.pages ?? []).filter((p) => Boolean(p?.imageUrl)).length;
  const coverUrl = book.coverUrl?.trim() || null;

  function loadBook(next) {
    setBook(next);
    setPreview(parsePreview(next.previewJson));
    if (next.coverUrl !== coverUrl) setCoverFailed(false);
    setOpening(true);
    setSku(next.id ? emptySku : openingSku);
    setSelectedBook(next.id ? String(next.id) : "");
  }

  function changeCover(value) {
    if (value.trim() !== coverUrl) setCoverFailed(false);
    setBook((current) => ({ ...current, coverUrl: value }));
  }

  async function run(fn, reload) {
    setBusy(true);
    setMsg("");
    setError("");
    try {
      const message = await fn();
      reload?.();
      setMsg(message);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function selectBook(id) {
    const request = ++bookRequest.current;
    loadBook(blank);
    setSelectedBook(id);
    setMsg("");
    setError("");
    setBookLoading(Boolean(id));
    if (!id) return;
    try {
      const selected = await api("catalog/" + encodeURIComponent(id));
      if (request === bookRequest.current) loadBook(selected);
    } catch (e) {
      if (request === bookRequest.current) setError(e.message);
    } finally {
      if (request === bookRequest.current) setBookLoading(false);
    }
  }

  function saveBook(event) {
    event.preventDefault();
    if (bookLoading || (selectedBook && !book.id)) return;
    const { title, author, genre, description } = book;
    run(async () => {
      const saved = await api(book.id ? "catalog/" + book.id : "catalog", book.id ? "PUT" : "POST", {
        title, author, genre, description, coverUrl, previewJson,
      });
      loadBook(saved);
      if (book.id) return "Đã cập nhật bộ truyện.";
      if (!opening || !(sku.price > 0)) return "Đã tạo bộ truyện mới.";
      try {
        loadBook(await api(`catalog/${saved.id}/variants`, "POST", skuPayload(sku)));
        return "Đã tạo bộ truyện và phiên bản đầu tiên.";
      } catch (e) {
        setSku(sku);
        catalog?.reload();
        throw new Error(`Đã lưu bộ truyện nhưng chưa thêm được SKU. ${e.message} Kiểm tra và thử lại ở mục Thêm phiên bản.`);
      }
    }, catalog?.reload);
  }

  function addSku(event) {
    event.preventDefault();
    run(async () => {
      const updated = await api(`catalog/${book.id}/variants`, "POST", skuPayload(sku));
      // Inventory changes must not discard unsaved edits to the book.
      setBook((current) => ({ ...current, variants: updated.variants }));
      setSku(emptySku);
      return `Đã thêm phiên bản Tập ${sku.volume} · ${sku.edition}.`;
    }, catalog?.reload);
  }

  function updateStock(event, variant) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    run(async () => {
      await api("catalog/stock/" + variant.id, "POST", {
        delta: Number(data.get("delta")),
        price: Number(data.get("price")),
        salePercent: Number(data.get("salePercent")),
      });
      form.elements.delta.value = "0";
      catalog?.reload();
      // Read back authoritative promotional prices and held stock after the write.
      try {
        const updated = await api("catalog/" + book.id);
        setBook((current) => ({ ...current, variants: updated.variants }));
      } catch (e) {
        throw new Error(`Đã cập nhật kho. Hãy tải lại bộ truyện để xem số liệu mới. ${e.message}`);
      }
      return `Đã cập nhật kho Tập ${variant.volume} · ${variant.edition}.`;
    });
  }

  return (
    <>
      {msg && <p role="status" className="success-note"><Icon name="check" size={18} /> {msg}</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {catalog?.error && (
        <p role="alert" className="alert">
          {catalog.error.message}{" "}
          <button type="button" onClick={catalog.reload}>Tải lại danh mục</button>
        </p>
      )}
      <fieldset disabled={busy}>
        <div className="admin-catalogue">
          <form className="panel admin-book-form" onSubmit={saveBook}>
            <h2>Danh mục truyện</h2>
            <label htmlFor={selectId}>Bộ truyện</label>
            <select id={selectId} value={selectedBook} onChange={(e) => selectBook(e.target.value)}>
              <option value="">
                {catalog?.loading && !books.length ? "Đang tải danh mục…" : "Tạo bộ mới"}
              </option>
              {book.id && !books.some((item) => item.id === book.id) && (
                <option value={book.id}>{book.title}</option>
              )}
              {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </select>
            {bookLoading && <p role="status">Đang tải bộ truyện…</p>}
            {selectedBook && !book.id && !bookLoading && (
              <button type="button" onClick={() => selectBook(selectedBook)}>Tải lại bộ truyện</button>
            )}
            <fieldset disabled={bookLoading || Boolean(selectedBook && !book.id)}>
              <StoreCard
                book={{ ...book, coverUrl: /^(https:\/\/|data:image\/)/i.test(coverUrl) ? coverUrl : null }}
                initial={opening ? sku : null}
                customPreview={Boolean(previewJson)}
                previewCount={previewCount}
                failed={coverFailed}
                onImageError={() => setCoverFailed(true)}
              />
              <div className="book-fields">
                <Fields
                  value={book}
                  set={setBook}
                  fields={{
                    title: ["Tên bộ", 150],
                    author: ["Tác giả", 100],
                    genre: ["Thể loại", 80],
                    description: ["Mô tả", 4000],
                  }}
                />
              </div>
              <CoverPicker value={book.coverUrl} onChange={changeCover} failed={coverFailed}
                onUpload={(file) => run(async () => {
                  changeCover(await compressCover(file));
                  return "Đã xử lý ảnh bìa. Lưu bộ truyện để áp dụng.";
                })} />
              {!book.id && (
                <div className="opening-sku">
                  <label>
                    <input type="checkbox" checked={opening} onChange={(e) => setOpening(e.target.checked)} />
                    Mở bán ngay (tạo phiên bản SKU đầu tiên)
                  </label>
                  {opening && <>
                    <small>Để trống giá nếu bạn muốn tạo bộ truyện trước và thêm SKU sau.</small>
                    <SkuFields initial value={sku} set={setSku} />
                  </>}
                </div>
              )}
              <PreviewEditor key={book.id || "new"} value={preview} onChange={setPreview} onError={setError} />
              <div className="actions">
                <button className="primary">Lưu bộ truyện</button>
                {book.id && <button type="button" onClick={() => selectBook("")}>Tạo bộ mới</button>}
                {book.id && allowArchive && (
                  <button type="button" onClick={() => {
                    if (confirm("Ẩn bộ truyện khỏi cửa hàng?")) {
                      run(async () => {
                        await api("catalog/" + book.id, "DELETE");
                        loadBook(blank);
                        return "Đã ẩn bộ truyện khỏi cửa hàng.";
                      }, catalog?.reload);
                    }
                  }}>Ẩn bộ</button>
                )}
              </div>
            </fieldset>
          </form>

          {!book.id ? (
            <BookIndex books={books} catalog={catalog} bookLoading={bookLoading} selectBook={selectBook} />
          ) : (
            <section className="panel admin-stock">
              <div className="heading">
                <h2>Kho theo SKU</h2>
                <a href={`/truyen/${book.id}`} target="_blank" rel="noopener noreferrer">
                  Xem trên cửa hàng <Icon name="arrow" size={15} />
                </a>
              </div>
              {!book.variants?.length && <p>Chưa có SKU</p>}
              {(book.variants ?? []).map((v) => (
                <form className="stock" key={`${v.id}-${v.listPrice}-${v.price}-${v.salePercent}-${v.on_hand}`}
                  onSubmit={(event) => updateStock(event, v)}>
                  <strong>Tập {v.volume} · {v.edition}</strong>
                  <BookPrice item={v} />
                  <p>Tổng tồn {v.on_hand} · Đang giữ {v.held} · Có thể bán {v.available}</p>
                  <label>
                    Điều chỉnh (+/-)
                    <input type="number" name="delta" defaultValue="0" min="-2147483648" max="2147483647"
                      required placeholder="+ nhập / − giảm" aria-label="Lượng điều chỉnh" />
                  </label>
                  <label>
                    Giá bán (đ)
                    <input name="price" type="number" min="1" max="100000000" defaultValue={v.listPrice ?? v.price} required />
                  </label>
                  <label>
                    Giảm giá (%)
                    <input name="salePercent" type="number" min="0" max="90" defaultValue={v.salePercent ?? 0} required />
                  </label>
                  <button>Cập nhật kho</button>
                </form>
              ))}
              <form onSubmit={addSku}>
                <h3>Thêm phiên bản</h3>
                <SkuFields value={sku} set={setSku} />
                <button>Thêm SKU</button>
              </form>
            </section>
          )}
        </div>
      </fieldset>
    </>
  );
}
