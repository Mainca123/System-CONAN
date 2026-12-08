import React, { useId, useRef, useState } from "react";
import { api, money, status } from "./api";
import BookCover from "./BookCover";
import { OrderLines, OrderMetadata } from "./Orders";
import { useResource } from "./useResource";
import Icon from "./Icon";
const blank = { title: "", genre: "", author: "", description: "" },
  emptyDoc = { title: "", source: "", body: "" };
const sections = [["Truyện và kho", "layers"], ["Đơn hàng", "box"], ["Tài liệu AI", "spark"]];
function Fields({ value, set, fields }) {
  const formId = useId();
  return Object.entries(fields).map(([k, [label, maxLength]]) => (
    <div className="admin-field" key={k}>
      <label htmlFor={`${formId}-${k}`}>{label}</label>
      {["body", "description"].includes(k) ? (
        <textarea
          id={`${formId}-${k}`}
          required
          maxLength={maxLength}
          value={value[k]}
          onChange={(e) => set({ ...value, [k]: e.target.value })}
        />
      ) : (
        <input
          id={`${formId}-${k}`}
          required
          maxLength={maxLength}
          value={value[k]}
          onChange={(e) => set({ ...value, [k]: e.target.value })}
        />
      )}
    </div>
  ));
}
export default function Admin({ catalog }) {
  const [page, setPage] = useState("Truyện và kho"),
    [book, setBook] = useState(blank),
    [doc, setDoc] = useState(emptyDoc),
    [msg, setMsg] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const [selectedBook, setSelectedBook] = useState("");
  const [bookLoading, setBookLoading] = useState(false);
  const bookRequest = useRef(0);
  const orders = useResource(page === "Đơn hàng" ? "orders/admin" : null);
  const documents = useResource(page === "Tài liệu AI" ? "assistant/documents" : null);
  const books = catalog.data ?? [];
  const fromCatalog = Boolean(doc.id && !doc.id.startsWith("doc-"));

  async function run(fn, reload) {
    setBusy(true);
    setMsg("");
    setError("");
    try {
      await fn();
      reload?.();
      setMsg("Đã cập nhật");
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
      const selected = await api("catalog/" + id);
      if (request === bookRequest.current) setBook(selected);
    } catch (e) {
      if (request === bookRequest.current) setError(e.message);
    } finally {
      if (request === bookRequest.current) setBookLoading(false);
    }
  }
  return (
    <section className="admin-page">
      <div className="page-heading"><h1>Quản trị nhà sách</h1></div>
      <div className="admin-layout">
      <div className="admin-navigation panel" role="group" aria-label="Mục quản trị">
        {sections.map(([p, icon]) => (
          <button
            key={p}
            className={p === page ? "active" : ""}
            disabled={busy || bookLoading}
            aria-pressed={p === page}
            onClick={() => {
              setPage(p);
              setMsg("");
              setError("");
            }}
          >
            <Icon name={icon} size={19} /> {p} <Icon name="chevron" size={15} />
          </button>
        ))}
      </div>
      <div className="admin-content">
      {msg && <p role="status" className="success-note"><Icon name="check" size={18} /> {msg}</p>}
      {error && <p className="alert" role="alert">{error}</p>}
      {page === "Truyện và kho" && catalog.error && <p role="alert" className="alert">
        {catalog.error.message}{" "}<button onClick={catalog.reload}>Tải lại danh mục</button>
      </p>}
      <fieldset disabled={busy}>
        {page === "Truyện và kho" && (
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
                run(async () => {
                  const updated = await api(
                    "catalog" + (book.id ? "/" + book.id : ""),
                    book.id ? "PUT" : "POST", payload,
                  );
                  setBook(updated);
                  setSelectedBook(String(updated.id));
                }, catalog.reload);
              }}
            >
              <h2>Danh mục truyện</h2>
              <label htmlFor="admin-book">Bộ truyện</label>
              <select id="admin-book" value={selectedBook} onChange={(e) => selectBook(e.target.value)}>
                <option value="">{catalog.loading && !books.length ? "Đang tải danh mục…" : "Tạo bộ mới"}</option>
                {book.id && !books.some((item) => item.id === book.id) && <option value={book.id}>{book.title}</option>}
                {books.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
              </select>
              {bookLoading && <p role="status">Đang tải bộ truyện…</p>}
              {selectedBook && !book.id && !bookLoading && <button type="button" onClick={() => selectBook(selectedBook)}>
                Tải lại bộ truyện
              </button>}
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
                    <button type="button" onClick={() => {
                      if (confirm("Ẩn bộ truyện khỏi cửa hàng?")) {
                        run(async () => {
                          await api("catalog/" + book.id, "DELETE");
                          setBook(blank);
                          setSelectedBook("");
                        }, catalog.reload);
                      }
                    }}>Ẩn bộ</button>
                  )}
                </div>
              </fieldset>
            </form>
            {!book.id && <section className="panel admin-book-index" aria-labelledby="admin-index-title">
              <div className="heading">
                <h2 id="admin-index-title">Bộ truyện hiện có</h2>
                {!!books.length && <span className="result-count">{books.length} bộ truyện</span>}
              </div>
              {catalog.loading && !books.length && <p className="loading-state" role="status">Đang tải danh mục…</p>}
              {!catalog.loading && !catalog.error && !books.length && <p>Danh mục đang trống.</p>}
              {!!books.length && <ul>
                {books.map((item) => (
                  <li key={item.id}>
                    <button className="admin-book-row" disabled={bookLoading} onClick={() => selectBook(String(item.id))}>
                      <BookCover book={item} size="mini" />
                      <span><strong>{item.title}</strong><small>{item.author} · {item.genre}</small></span>
                      <Icon name="chevron" size={17} />
                    </button>
                  </li>
                ))}
              </ul>}
            </section>}
            {book.id && (
              <section className="panel admin-stock">
                <h2>Kho theo SKU</h2>
                {book.variants.map((v) => (
                  <form
                    className="stock"
                    key={v.id + "-" + v.price + "-" + v.on_hand}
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
                        setBook((current) => ({ ...current, variants: current.variants.map((row) =>
                          row.id === v.id ? { ...row, ...stock, price } : row,
                        ) }));
                      }, catalog.reload);
                    }}
                  >
                    <strong>
                      Tập {v.volume} · {v.edition}
                    </strong>
                    <p>
                      {money(v.price)} · Tổng tồn {v.on_hand} · Đang giữ {v.held} · Có thể bán {v.available}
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
                    let v = Object.fromEntries(new FormData(form));
                    for (const k of ["volume", "price", "quantity"])
                      v[k] = +v[k];
                    run(async () => {
                      setBook(
                        await api(
                          "catalog/" + book.id + "/variants",
                          "POST",
                          v,
                        ),
                      );
                      form.reset();
                    }, catalog.reload);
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
        )}
        {page === "Đơn hàng" && (
          <>
            <button onClick={orders.reload} disabled={orders.loading}><Icon name="refresh" size={17} /> Làm mới</button>
            {orders.loading && !orders.data && <p role="status">Đang tải đơn hàng…</p>}
            {orders.error && <p role="alert" className="alert">{orders.error.message}</p>}
            {orders.data?.length === 0 && <p>Chưa có đơn hàng.</p>}
            {orders.data?.map((o) => (
              <article className="panel order-card" key={o.id}>
                <small className="order-id">Mã đơn #{o.id}</small>
                <h3>
                  {status[o.status] ?? o.status} · {money(o.total)}
                </h3>
                <OrderMetadata order={o} />
                <OrderLines items={o.items} />
                {["CONFIRMED", "SHIPPED"].includes(o.status) && (
                  <button
                    disabled={orders.loading}
                    onClick={() => run(() => api("orders/admin/" + encodeURIComponent(o.id), "PATCH", {
                      status: o.status === "CONFIRMED" ? "SHIPPED" : "DELIVERED",
                    }), orders.reload)}
                  >
                    {o.status === "CONFIRMED"
                      ? "Bắt đầu giao"
                      : "Đánh dấu đã giao"}
                  </button>
                )}
              </article>
            ))}
          </>
        )}
        {page === "Tài liệu AI" && (
          <form
            className="panel admin-documents"
            onSubmit={(e) => {
              e.preventDefault();
              if (fromCatalog) return;
              run(async () => {
                const { id, title, source, body } = doc;
                await api(
                  "assistant/documents" + (id ? "/" + encodeURIComponent(id) : ""),
                  id ? "PUT" : "POST",
                  { title, source, body },
                );
                setDoc(emptyDoc);
              }, documents.reload);
            }}
          >
            <h2>Tài liệu AI</h2>
            {documents.error && <p role="alert" className="alert">{documents.error.message}{" "}
              <button type="button" onClick={documents.reload}>Tải lại tài liệu</button>
            </p>}
            <label htmlFor="admin-document">Chọn tài liệu</label>
            <select id="admin-document" value={doc.id ?? ""}
              onChange={(e) => setDoc(documents.data?.find((d) => d.id === e.target.value) ?? emptyDoc)}>
              <option value="">{documents.loading ? "Đang tải tài liệu…" : "Tài liệu mới"}</option>
              {documents.data?.map((d) => <option key={d.id} value={d.id}>
                {d.title}{d.id.startsWith("book-") ? " · Từ danh mục" : ""}
              </option>)}
            </select>
            {fromCatalog && <p>Để cập nhật tài liệu này, sửa bộ truyện tương ứng trong mục Truyện và kho.</p>}
            <fieldset disabled={fromCatalog}>
              <Fields value={doc} set={setDoc}
                fields={{ title: ["Tiêu đề", 180], source: ["Nguồn", 240], body: ["Nội dung", 12000] }} />
            </fieldset>
            {!fromCatalog && <div className="actions">
              <button className="primary">Lưu và lập chỉ mục</button>
              {doc.id && (
                <button type="button" onClick={() => {
                  if (confirm("Xóa tài liệu đã chọn?")) {
                    run(async () => {
                      await api("assistant/documents/" + encodeURIComponent(doc.id), "DELETE");
                      setDoc(emptyDoc);
                    }, documents.reload);
                  }
                }}>Xóa tài liệu</button>
              )}
            </div>}
          </form>
        )}
      </fieldset>
      </div>
      </div>
    </section>
  );
}
