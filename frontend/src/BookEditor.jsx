import React, { useRef } from "react";
import { money } from "./api";
import BookCover from "./BookCover";

export async function compressCover(file) {
  if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
    throw new Error("Vui lòng chọn ảnh PNG, JPEG hoặc WebP.");
  }
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("Không đọc được ảnh. Vui lòng chọn tệp khác.");
  });
  try {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    // The limit includes the base64 expansion and data URL prefix.
    let scale = Math.min(1, 420 / image.width, 600 / image.height);
    while (true) {
      canvas.width = Math.max(1, Math.floor(image.width * scale));
      canvas.height = Math.max(1, Math.floor(image.height * scale));
      context.imageSmoothingQuality = "high";
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      let url = canvas.toDataURL("image/webp", 0.82);
      if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", 0.82);
      if (url.length <= 80000) return url;
      scale *= 0.85;
    }
  } finally {
    image.close();
  }
}

export function CoverPicker({ value, onChange, onUpload, failed }) {
  const input = useRef(null);
  const uploaded = value?.startsWith("data:image/");
  return (
    <div className="cover-picker">
      <label>
        Ảnh bìa (URL HTTPS)
        <input type="url" pattern="https://.+" placeholder={uploaded ? "Đã tải ảnh từ máy" : "https://…"}
          title="Nhập liên kết ảnh bắt đầu bằng https://" value={uploaded ? "" : value || ""}
          onChange={(event) => onChange(event.target.value)} />
      </label>
      <input ref={input} hidden type="file" accept="image/png,image/jpeg,image/webp"
        aria-label="Chọn tệp ảnh bìa" onChange={(event) => {
          const file = event.target.files[0];
          event.target.value = "";
          if (file) onUpload(file);
        }} />
      <div className="cover-actions">
        <button type="button" onClick={() => input.current.click()}>Tải ảnh từ máy</button>
        {value && <button type="button" onClick={() => onChange("")}>Xóa ảnh bìa</button>}
      </div>
      {failed && <small role="alert">Không tải được ảnh. Cửa hàng sẽ dùng bìa mặc định.</small>}
    </div>
  );
}

export function PreviewEditor({ value, onChange }) {
  function changePage(index, field, text) {
    const pages = Array.from({ length: 5 }, (_, i) => value.pages[i] || {});
    pages[index] = { ...pages[index], [field]: text };
    onChange({ ...value, pages });
  }

  return (
    <details className="preview-editor">
      <summary>Tùy chỉnh đọc thử 5 trang (tùy chọn)</summary>
      <small>Trang để trống sẽ được tạo tự động theo bộ truyện và thể loại.</small>
      <label>Tên chương mở đầu
        <input placeholder="Chương 1 · Vụ án đầu tiên" value={value.chapter ?? ""}
          onChange={(e) => onChange({ ...value, chapter: e.target.value })} />
      </label>
      <label>Câu trích dẫn bìa lót
        <input value={value.quote ?? ""} onChange={(e) => onChange({ ...value, quote: e.target.value })} />
      </label>
      {Array.from({ length: 5 }, (_, i) => (
        <fieldset className="preview-row" key={i}>
          <legend>Trang {i + 1}</legend>
          {[
            ["caption", "Lời dẫn / Nội dung trang"],
            ["dialogue", "Lời thoại"],
            ["imageUrl", "URL ảnh trang (tùy chọn)"],
          ].map(([key, label]) => (
            <input key={key} type={key === "imageUrl" ? "url" : "text"}
              aria-label={`${label} · Trang ${i + 1}`} placeholder={label}
              value={value.pages[i]?.[key] ?? ""}
              onInvalid={(e) => { e.target.closest("details").open = true; }}
              onChange={(e) => changePage(i, key, e.target.value)} />
          ))}
        </fieldset>
      ))}
    </details>
  );
}

export function BookPrice({ item }) {
  if (item?.price == null) return <strong>Chưa mở bán</strong>;
  return (
    <span className="price-group">
      <strong>{money(item.price)}</strong>
      {item.listPrice > item.price && <>
        <del className="price-original">{money(item.listPrice)}</del>
        {!!item.salePercent && <span className="promo-badge">-{item.salePercent}%</span>}
      </>}
    </span>
  );
}

export function SaleStatus({ item }) {
  const status = item?.price == null ? "Chưa có SKU" : item.available > 0 ? "Đang bán" : "Hết hàng";
  return <span className="sale-status" data-status={status}>{status}</span>;
}

function saleSummary(book, initial) {
  if (!book.id) {
    if (!(initial?.price > 0)) return null;
    return {
      price: Math.round(initial.price * (100 - initial.salePercent) / 100),
      listPrice: Number(initial.price),
      salePercent: Number(initial.salePercent),
      available: Number(initial.quantity),
    };
  }
  const variants = book.variants || [];
  if (!variants.length) return null;
  const cheapest = variants.reduce((a, b) => a.price <= b.price ? a : b);
  return { ...cheapest, available: variants.reduce((sum, v) => sum + v.available, 0) };
}

export function StoreCard({ book, initial, customPreview, failed, onImageError }) {
  const item = saleSummary(book, initial);
  const basic = [book.title, book.author, book.genre, book.description].every((v) => v?.trim());
  const checks = [
    ["Thông tin cơ bản", basic],
    ["Ảnh bìa", book.coverUrl && !failed],
    ["Phiên bản & Giá bán", item?.price > 0],
    ["Đọc thử 5 trang", basic || customPreview],
  ];
  return (
    <section className="store-preview" aria-label="Xem trước trên cửa hàng">
      <h3>Trạng thái hiển thị trên web</h3>
      <ul className="book-checks">
        {checks.map(([name, ready]) => (
          <li key={name} className={ready ? "complete" : ""}>{ready ? "✓" : "○"} {name}</li>
        ))}
      </ul>
      <div className="store-card">
        <BookCover size="preview" book={{ ...book, title: book.title || "Bộ truyện mới" }} onImageError={onImageError} />
        <div className="tile-content">
          <small className="tile-genre">{book.genre || "Truyện tranh"}</small>
          <strong className="tile-title">{book.title || "Bộ truyện mới"}</strong>
          <span className="tile-author">{book.author || "Chưa có tác giả"}</span>
          <BookPrice item={item} />
          <div><SaleStatus item={item} /> {item && <small>· Còn {item.available} cuốn</small>}</div>
        </div>
      </div>
      <small>Đọc thử 5 trang · {customPreview ? "Tùy chỉnh" : "Tự động"}</small>
    </section>
  );
}
