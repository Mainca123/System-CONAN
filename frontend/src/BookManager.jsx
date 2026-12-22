import React, { useEffect, useId, useRef, useState } from "react";
import { api } from "./api";
import BookCover from "./BookCover";
import { genres } from "./bookThemes";
import { parsePreview, serializePreview } from "./bookPreviews";
import { BookPrice, CoverPicker, PreviewEditor, SaleStatus, StoreCard, compressCover, saleStatus } from "./BookEditor";
import { compareText, Facts, Filter, Filters, matches, MissingRecord, Records } from "./OperationsPanels";
import { ConfirmDialog, SubpageHeader, usePortalList, usePortalRoute } from "./PortalCommon";
import { useResource } from "./useResource";
import VolumeManagement, { addVolume, VolumeFields } from "./VolumeManagement";
import "./portalOperations.css";

const blank = { title: "", author: "", genre: "", description: "" };
const fields = { title: ["Tên bộ truyện", 150], author: ["Tác giả", 100], genre: ["Thể loại", 80], description: ["Mô tả", 4000] };

export function Fields({ value, set, fields, genreOptions = genres }) {
  const prefix = useId();
  return Object.entries(fields).map(([field, [label, maxLength]]) => {
    const props = {
      id: prefix + field, name: field, required: true, value: value[field] ?? "",
      onChange: event => set({ ...value, [field]: event.target.value }),
    };
    const currentGenre = field === "genre" ? (value.genre ?? "") : "";
    const missingCurrent = field === "genre" && currentGenre && !genreOptions.includes(currentGenre);
    return <div key={field} className="admin-field">
      <label htmlFor={props.id}>{label}</label>
      {["body", "description"].includes(field) ? <textarea {...props} maxLength={maxLength} rows={5} />
        : field === "genre" ? (
          <select {...props}>
            <option value="">-- Chọn thể loại --</option>
            {missingCurrent && <option value={currentGenre}>{currentGenre} (đã ẩn)</option>}
            {genreOptions.map(genre => <option key={genre} value={genre}>{genre}</option>)}
          </select>
        ) : <input {...props} maxLength={maxLength} pattern=".*\S.*" />}
    </div>;
  });
}

function BookList({ catalog, options }) {
  const { go } = usePortalRoute();
  const list = usePortalList("books", { pageSize: 10 });
  const rows = (catalog.data || []).filter(book => matches(list.query, book.title, book.author, book.genre, book.id)
    && (!list.filters.genre || list.filters.genre === book.genre)
    && (!list.filters.availability || list.filters.availability === saleStatus(book)))
    .sort((a, b) => compareText(a.title, b.title) || a.id - b.id);
  function open(view, id) {
    list.rememberRow(id);
    go({ view, id });
  }
  return <>
    <SubpageHeader title="Bộ truyện và kho" primary={{ label: "Thêm bộ truyện", icon: "plus", onClick: () => go({ view: "create" }) }} />
    <Filters list={list} resource={catalog} search="Tìm theo tên truyện, tác giả, thể loại hoặc mã">
      <Filter list={list} field="genre" label="Thể loại" options={options} />
      <Filter list={list} field="availability" label="Tình trạng" options={["Đang bán", "Hết hàng", "Chưa có phiên bản"]} />
    </Filters>
    <Records list={list} resource={catalog} rows={rows} title="Bộ truyện"
      columns={["Bộ truyện", "Giá từ", "Có thể bán", "Tình trạng", "Thao tác"]}
      cells={book => [
        <div className="ops-book"><BookCover book={book} size="mini" />
          <div><strong>{book.title}</strong><small>{book.author} · {book.genre}</small></div>
        </div>,
        <BookPrice item={book} />, book.available ?? 0, <SaleStatus item={book} />,
        <div className="ops-actions">
          <button type="button" onClick={() => open("detail", book.id)}>Xem chi tiết</button>
          <button type="button" onClick={() => open("edit", book.id)}>Chỉnh sửa</button>
          <button type="button" onClick={() => open("volumes", book.id)}>Tập và tồn kho</button>
        </div>,
      ]} />
  </>;
}

function BookDetail({ book, finish, allowArchive }) {
  const { go, back } = usePortalRoute();
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const variants = book.variants || [];
  const count = parsePreview(book.previewJson).pages.filter(p => p.imageUrl).length;
  const volumes = () => go({ view: "volumes", id: book.id });
  async function archive() {
    if (busy) return;
    setBusy(true);
    try {
      await api("catalog/" + book.id, "DELETE");
      finish({ view: "list" }, "Đã ẩn bộ truyện khỏi danh mục.");
    } catch (failure) {
      setError(failure.message);
      setConfirm(false);
      setBusy(false);
    }
  }
  return <>
    <SubpageHeader title={book.title} onBack={() => back()}
      primary={{ label: "Chỉnh sửa", icon: "edit", onClick: () => go({ view: "edit", id: book.id }) }}
      secondary={<>
        <button type="button" onClick={volumes}>Tập và tồn kho</button>
        {allowArchive && <button type="button" className="danger" onClick={() => setConfirm(true)}>Ẩn bộ truyện</button>}
      </>} />
    {error && <p role="alert" className="alert">{error}</p>}
    <div className="ops-split">
      <section className="panel">
        <h2>Thông tin bộ truyện</h2>
        <Facts entries={[["Mã bộ truyện", book.id], ["Tác giả", book.author], ["Thể loại", book.genre]]} />
        <h3>Mô tả</h3><p className="ops-text">{book.description}</p>
      </section>
      <StoreCard book={book} previewCount={count} />
    </div>
    <section className="panel">
      <h2>Tập và phiên bản ({variants.length})</h2>
      {!variants.length && <p>Chưa có phiên bản</p>}
      {variants.slice(0, 4).map(v => <div key={v.id} className="ops-summary">
        <strong>Tập {v.volume} · {v.edition}</strong><BookPrice item={v} /><span>Có thể bán {v.available} cuốn</span>
      </div>)}
      <button type="button" onClick={volumes}>Quản lý tập và tồn kho</button>
    </section>
    <ConfirmDialog open={confirm} busy={busy} danger title="Ẩn bộ truyện khỏi danh mục?"
      message={`“${book.title}” sẽ không còn hiển thị trong danh mục. Bạn không thể khôi phục tại đây.`}
      confirmLabel="Ẩn bộ truyện" onCancel={() => setConfirm(false)} onConfirm={archive} />
  </>;
}

function BookForm({ initial = blank, options, finish }) {
  const { setDirty, back } = usePortalRoute();
  const [book, setBook] = useState(initial);
  const [originalPreview] = useState(() => parsePreview(initial.previewJson));
  const [preview, setPreview] = useState(originalPreview);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [changedPages, setChangedPages] = useState(false);
  const [failed, setFailed] = useState(false);
  const [opening, setOpening] = useState(false);
  const [volume, setVolume] = useState({ volume: "1", edition: "Bìa mềm", price: "", quantity: "1", salePercent: "0" });
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const editing = !!initial.id;
  const coverUrl = book.coverUrl?.trim() || null;
  const count = preview.pages.filter(p => p.imageUrl).length;
  const previewCover = coverUrl === initial.coverUrl || /^(https:\/\/|data:image\/)/i.test(coverUrl) ? coverUrl : null;
  const malformed = initial.previewJson && !originalPreview.chapter && !originalPreview.quote && !originalPreview.pages.length;

  function changeCover(value) {
    setFailed(false);
    setBook(current => ({ ...current, coverUrl: value }));
    setDirty(true);
  }

  async function upload(file) {
    setUploading(true);
    setError("");
    try {
      const result = await compressCover(file);
      if (mounted.current) changeCover(result);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setUploading(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    if (busy || uploading) return;
    const metadata = Object.fromEntries(Object.keys(fields).map(key => [key, book[key].trim()]));
    if (Object.values(metadata).some(value => !value)) return setError("Vui lòng điền đầy đủ thông tin bộ truyện.");
    const previewJson = changedPages ? serializePreview(preview) : initial.previewJson ?? null;
    if (previewJson?.length > 1000000) return setError("Dữ liệu đọc thử quá lớn. Vui lòng giảm dung lượng ảnh.");
    setBusy(true);
    setError("");
    try {
      const saved = await api(editing ? "catalog/" + book.id : "catalog", editing ? "PUT" : "POST",
        { ...metadata, coverUrl, previewJson });
      if (!mounted.current || !opening) {
        finish({ view: "detail", id: saved.id }, editing ? "Đã cập nhật bộ truyện." : "Đã tạo bộ truyện.");
        return;
      }
      try {
        await addVolume(saved.id, volume);
      } catch (failure) {
        finish({ view: "add-volume", id: saved.id }, "", {
          value: volume, error: "Đã tạo bộ truyện. Chưa thêm được phiên bản đầu tiên. " + failure.message,
        });
        return;
      }
      finish({ view: "volumes", id: saved.id }, "Đã tạo bộ truyện và phiên bản đầu tiên.");
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }

  return <>
    <SubpageHeader title={editing ? "Chỉnh sửa bộ truyện" : "Thêm bộ truyện"} onBack={() => !busy && back()}
      backLabel={editing ? "Quay lại chi tiết" : "Quay lại danh sách"} />
    <div className="ops-split">
      <form className="panel" onSubmit={save} onChange={() => setDirty(true)}>
        <fieldset disabled={busy || uploading}>
          <h2>Thông tin bộ truyện</h2>
          <div className="book-fields"><Fields value={book} set={setBook} fields={fields} genreOptions={options} /></div>
          <CoverPicker value={book.coverUrl} original={initial.coverUrl} failed={failed} onChange={changeCover} onUpload={upload} />
          {malformed && <p className="notice">Không đọc được mẫu cũ. Tải trang mới sẽ thay thế dữ liệu đọc thử hiện có.</p>}
          <PreviewEditor value={preview} onChange={next => {
            if (!mounted.current) return;
            setPreview(next);
            setChangedPages(true);
            setDirty(true);
          }} onError={setError} uploading={uploading} setUploading={setUploading} />
          {!editing && <div className="opening-sku">
            <label><input type="checkbox" checked={opening} onChange={e => setOpening(e.target.checked)} />Thêm phiên bản đầu tiên</label>
            {opening && <VolumeFields value={volume} set={setVolume} />}
          </div>}
        </fieldset>
        {error && <p role="alert" className="alert">{error}</p>}
        {uploading && <p role="status">Đang xử lý ảnh…</p>}
        <button className="primary" type="submit" disabled={busy || uploading}>
          {busy ? "Đang lưu…" : editing ? "Lưu thay đổi" : "Tạo bộ truyện"}
        </button>
      </form>
      <StoreCard book={{ ...book, coverUrl: previewCover }} initial={opening ? volume : null}
        previewCount={count} onImageError={() => setFailed(true)} />
    </div>
  </>;
}

export default function BookManager({ catalog, allowArchive = true }) {
  const { view, id, variant, userId, surface, go, setDirty } = usePortalRoute();
  const nested = view !== "list" && view !== "create";
  const current = [view, id, variant].join(":");
  const resource = useResource(nested ? "catalog/" + encodeURIComponent(id) : null, 0, [surface, userId, current].join(":"));
  const genresResource = useResource("catalog/genres", 0, [surface, userId].join(":"));
  const [result, setResult] = useState(null);
  const reloadCatalog = catalog.reload;
  useEffect(() => {
    if (surface === "admin") reloadCatalog();
  }, [surface, reloadCatalog]);
  const active = useRef(null);
  useEffect(() => {
    active.current = current;
    setResult(value => value?.route === current ? value : null);
    return () => { active.current = null; };
  }, [current]);
  function finish(target, message, draft) {
    catalog.reload();
    if (active.current !== current) return;
    setResult({ route: [target.view, target.id, ""].join(":"), message, draft });
    setDirty(false);
    go(target, { force: true, replace: true });
  }
  const book = resource.data;
  const activeGenres = (genresResource.data?.length
    ? genresResource.data.map(g => g.name).filter(Boolean)
    : [...new Set([...genres, ...(catalog.data || []).map(b => b.genre).filter(Boolean)])]
  ).sort(compareText);
  const filterOptions = [...new Set([...activeGenres, ...(catalog.data || []).map(b => b.genre).filter(Boolean)])].sort(compareText);
  const notice = result?.route === current ? result : null;
  let screen;
  if (view === "list") screen = <BookList catalog={catalog} options={filterOptions} />;
  else if (view === "create") screen = <BookForm key="create" options={activeGenres} finish={finish} />;
  else if (!book || String(book.id) !== id) screen = <MissingRecord title="Thông tin bộ truyện" resource={resource} onBack={() => go({ view: "list" })} />;
  else if (view === "edit") screen = <BookForm key={id} initial={book} options={activeGenres} finish={finish} />;
  else if (view === "detail") screen = <BookDetail key={id} book={book} allowArchive={allowArchive} finish={finish} />;
  else screen = <VolumeManagement book={book} resource={resource} finish={finish} draft={notice?.draft} />;
  return <section className="ops">
    {notice?.message && <p role="status" className="success-note">{notice.message}</p>}
    {screen}
  </section>;
}
