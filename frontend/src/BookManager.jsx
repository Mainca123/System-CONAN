import React, { useId, useRef, useState } from "react";
import { api, money } from "./api";
import BookCover from "./BookCover";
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
          required
          maxLength={maxLength}
          value={value[k] ?? ""}
          onChange={(e) => set({ ...value, [k]: e.target.value })}
        />
      )}
    </div>
  ));
}

/**
 * Reusable book catalog and SKU inventory management component.
 */
export default function BookManager({ catalog, allowArchive = true }) {
  const [book, setBook] = useState(blank);
  const [selectedBook, setSelectedBook] = useState("");
  const [bookLoading, setBookLoading] = useState(false);
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const bookRequest = useRef(0);
  const selectId = useId();
  const books = catalog?.data ?? [];

  async function run(fn, reload, successMessage = "Đã cập nhật") {
    setBusy(true);
    setMsg("");
    setError("");
    try {
      const message = await fn();
      reload?.();
      setMsg(typeof message === "string" && message ? message : successMessage);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function selectBook(id) {
    const request = ++bookRequest.current;
    setSelectedBook(id);
    setMsg("");
    setError("");
    setBook(blank);
    setBookLoading(Boolean(id));
    if (!id) return;
    try {
      const selected = await api("catalog/" + encodeURIComponent(id));
      if (request === bookRequest.current) setBook(selected);
    } catch (e) {
      if (request === bookRequest.current) setError(e.message);
    } finally {
      if (request === bookRequest.current) setBookLoading(false);
    }
  }

  return (
    <>
      {msg && (
        <p role="status" className="success-note">
          <Icon name="check" size={18} /> {msg}
        </p>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      {catalog?.error && (
        <p role="alert" className="alert">
          {catalog.error.message}{" "}
          <button type="button" onClick={catalog.reload}>
            Tải lại danh mục
          </button>
        </p>
      )}
      <fieldset disabled={busy}>
        <div className="admin-catalogue">
          <form
            className="panel admin-book-form"
            onSubmit={(e) => {
              e.preventDefault();
              const payload = {
                title: book.title,
                author: book.author,
                genre: book.genre,
                description: book.description,
              };
              if (bookLoading || (selectedBook && !book.id)) return;
              const isEdit = Boolean(book.id);
              run(async () => {
                const updated = await api(
                  "catalog" + (isEdit ? "/" + book.id : ""),
                  isEdit ? "PUT" : "POST",
                  payload,
                );
                setBook(updated);
                setSelectedBook(String(updated.id));
                return isEdit ? "Đã cập nhật bộ truyện." : "Đã tạo bộ truyện mới.";
              }, catalog?.reload);
            }}
          >
            <h2>Danh mục truyện</h2>
            <label htmlFor={selectId}>Bộ truyện</label>
            <select
              id={selectId}
              value={selectedBook}
              onChange={(e) => selectBook(e.target.value)}
            >
              <option value="">
                {catalog?.loading && !books.length ? "Đang tải danh mục…" : "Tạo bộ mới"}
              </option>
              {book.id && !books.some((item) => item.id === book.id) && (
                <option value={book.id}>{book.title}</option>
              )}
              {books.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.title}
                </option>
              ))}
            </select>
            {bookLoading && <p role="status">Đang tải bộ truyện…</p>}
            {selectedBook && !book.id && !bookLoading && (
              <button type="button" onClick={() => selectBook(selectedBook)}>
                Tải lại bộ truyện
              </button>
            )}
            <fieldset disabled={bookLoading || Boolean(selectedBook && !book.id)}>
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
              <div className="actions">
                <button className="primary">Lưu bộ truyện</button>
                {book.id && (
                  <button type="button" onClick={() => selectBook("")}>
                    Tạo bộ mới
                  </button>
                )}
                {book.id && allowArchive && (
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm("Ẩn bộ truyện khỏi cửa hàng?")) {
                        run(async () => {
                          await api("catalog/" + book.id, "DELETE");
                          setBook(blank);
                          setSelectedBook("");
                          return "Đã ẩn bộ truyện khỏi cửa hàng.";
                        }, catalog?.reload);
                      }
                    }}
                  >
                    Ẩn bộ
                  </button>
                )}
              </div>
            </fieldset>
          </form>

          {!book.id && (
            <section className="panel admin-book-index" aria-labelledby="admin-index-title">
              <div className="heading">
                <h2 id="admin-index-title">Bộ truyện hiện có</h2>
                {!!books.length && (
                  <span className="result-count">{books.length} bộ truyện</span>
                )}
              </div>
              {catalog?.loading && !books.length && (
                <p className="loading-state" role="status">
                  Đang tải danh mục…
                </p>
              )}
              {!catalog?.loading && !catalog?.error && !books.length && (
                <p>Danh mục đang trống.</p>
              )}
              {!!books.length && (
                <ul>
                  {books.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className="admin-book-row"
                        disabled={bookLoading}
                        onClick={() => selectBook(String(item.id))}
                      >
                        <BookCover book={item} size="mini" />
                        <span>
                          <strong>{item.title}</strong>
                          <small>
                            {item.author} · {item.genre}
                          </small>
                        </span>
                        <Icon name="chevron" size={17} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {book.id && (
            <section className="panel admin-stock">
              <h2>Kho theo SKU</h2>
              {(book.variants ?? []).map((v) => (
                <form
                  className="stock"
                  key={`${v.id}-${v.price}-${v.on_hand}`}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const form = e.currentTarget;
                    const data = new FormData(form);
                    const delta = Number(data.get("delta"));
                    const price = Number(data.get("price"));
                    run(async () => {
                      const stock = await api("catalog/stock/" + v.id, "POST", {
                        delta,
                        price,
                      });
                      form.elements.delta.value = "0";
                      setBook((current) => ({
                        ...current,
                        variants: (current.variants ?? []).map((row) =>
                          row.id === v.id ? { ...row, ...stock, price } : row,
                        ),
                      }));
                      return `Đã cập nhật kho Tập ${v.volume} · ${v.edition}.`;
                    }, catalog?.reload);
                  }}
                >
                  <strong>
                    Tập {v.volume} · {v.edition}
                  </strong>
                  <p>
                    {money(v.price)} · Tổng tồn {v.on_hand} · Đang giữ {v.held} · Có thể bán{" "}
                    {v.available}
                  </p>
                  <label>
                    Điều chỉnh (+/-)
                    <input
                      type="number"
                      name="delta"
                      defaultValue="0"
                      min="-2147483648"
                      max="2147483647"
                      required
                      placeholder="+ nhập / − giảm"
                      aria-label="Lượng điều chỉnh"
                    />
                  </label>
                  <label>
                    Giá bán (đ)
                    <input
                      name="price"
                      type="number"
                      min="1"
                      max="100000000"
                      defaultValue={v.price}
                      required
                    />
                  </label>
                  <button>Cập nhật kho</button>
                </form>
              ))}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const form = e.currentTarget;
                  const v = Object.fromEntries(new FormData(form));
                  for (const k of ["volume", "price", "quantity"]) {
                    v[k] = +v[k];
                  }
                  run(async () => {
                    setBook(await api("catalog/" + book.id + "/variants", "POST", v));
                    form.reset();
                    return `Đã thêm phiên bản Tập ${v.volume} · ${v.edition}.`;
                  }, catalog?.reload);
                }}
              >
                <h3>Thêm phiên bản</h3>
                {[
                  ["volume", "Tập", 1, 2147483647],
                  ["edition", "Phiên bản"],
                  ["price", "Giá bán", 1, 100000000],
                  ["quantity", "Tồn đầu", 0, 2147483647],
                ].map(([k, l, min, max]) => (
                  <label key={k}>
                    {l}
                    <input
                      name={k}
                      type={min == null ? "text" : "number"}
                      min={min}
                      max={max}
                      maxLength={k === "edition" ? 80 : undefined}
                      required
                    />
                  </label>
                ))}
                <button>Thêm SKU</button>
              </form>
            </section>
          )}
        </div>
      </fieldset>
    </>
  );
}
