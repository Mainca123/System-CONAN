import React, { useRef, useState } from "react";
import { money } from "./api";
import BookCover from "./BookCover";

async function compressImage(file, { maxW, maxH, maxChars, quality }) {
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
    let scale = Math.min(1, maxW / image.width, maxH / image.height);
    while (true) {
      canvas.width = Math.max(1, Math.floor(image.width * scale));
      canvas.height = Math.max(1, Math.floor(image.height * scale));
      context.imageSmoothingQuality = "high";
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      let url = canvas.toDataURL("image/webp", quality);
      if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", quality);
      if (url.length <= maxChars || (canvas.width <= 64 && canvas.height <= 64)) return url;
      scale *= 0.85;
    }
  } finally {
    image.close();
  }
}

export function compressCover(file) {
  return compressImage(file, { maxW: 420, maxH: 600, maxChars: 80000, quality: 0.82 });
}

export function compressPreviewPage(file) {
  return compressImage(file, { maxW: 640, maxH: 920, maxChars: 120000, quality: 0.78 });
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

export function PreviewEditor({ value, onChange, onError }) {
  const multiInput = useRef(null);
  const slotInputs = useRef([]);
  const [uploading, setUploading] = useState(false);
  const pages = Array.from({ length: 5 }, (_, i) => value?.pages?.[i] || {});
  const uploadedCount = pages.filter((p) => Boolean(p?.imageUrl)).length;

  async function uploadSlot(index, file) {
    setUploading(true);
    onError?.("");
    try {
      const url = await compressPreviewPage(file);
      const next = pages.map((p) => (p.imageUrl ? { imageUrl: p.imageUrl } : {}));
      next[index] = { imageUrl: url };
      onChange({ pages: next });
    } catch (err) {
      onError?.(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function uploadMultiple(fileList) {
    const files = Array.from(fileList || []).slice(0, 5);
    if (!files.length) return;
    setUploading(true);
    onError?.("");
    try {
      const emptyIndices = pages.map((p, i) => (p.imageUrl ? -1 : i)).filter((i) => i >= 0);
      const targets = files.length <= emptyIndices.length
        ? emptyIndices.slice(0, files.length)
        : files.map((_, i) => i);
      const next = pages.map((p) => (p.imageUrl ? { imageUrl: p.imageUrl } : {}));
      for (let i = 0; i < files.length; i += 1) {
        const url = await compressPreviewPage(files[i]);
        next[targets[i]] = { imageUrl: url };
      }
      onChange({ pages: next });
    } catch (err) {
      onError?.(err.message);
    } finally {
      setUploading(false);
    }
  }

  function clearSlot(index) {
    const next = pages.map((p) => (p.imageUrl ? { imageUrl: p.imageUrl } : {}));
    next[index] = {};
    onChange({ pages: next });
  }

  return (
    <details className="preview-editor">
      <summary>
        <span>Ảnh đọc thử 5 trang (tùy chọn)</span>
        {uploadedCount > 0 && <span className="preview-count">{uploadedCount}/5 ảnh</span>}
      </summary>
      <small>Chỉ cần tải tối đa 5 ảnh trang đọc thử từ máy (PNG, JPEG, WebP). Trang chưa tải sẽ dùng minh họa tự động.</small>
      <input
        ref={multiInput}
        hidden
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        aria-label="Chọn nhiều ảnh đọc thử"
        onChange={(event) => {
          const files = Array.from(event.target.files || []);
          event.target.value = "";
          if (files.length) uploadMultiple(files);
        }}
      />
      <div className="preview-upload-bar">
        <button type="button" disabled={uploading} onClick={() => multiInput.current?.click()}>
          {uploading ? "Đang nén ảnh…" : "Tải nhiều ảnh (tối đa 5)"}
        </button>
        {uploadedCount > 0 && (
          <button type="button" disabled={uploading} onClick={() => onChange({ pages: [] })}>
            Xóa tất cả
          </button>
        )}
      </div>
      <div className="preview-slot-grid">
        {pages.map((page, i) => (
          <div className={`preview-slot${page.imageUrl ? " preview-slot--filled" : ""}`} key={i}>
            <input
              ref={(el) => { slotInputs.current[i] = el; }}
              hidden
              type="file"
              accept="image/png,image/jpeg,image/webp"
              aria-label={`Tải ảnh Trang ${i + 1}`}
              onChange={(event) => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (file) uploadSlot(i, file);
              }}
            />
            {page.imageUrl ? (
              <>
                <div className="preview-slot-thumb">
                  <img src={page.imageUrl} alt={`Xem trước Trang ${i + 1}`} />
                  <span className="preview-slot-badge">Trang {i + 1}</span>
                </div>
                <div className="preview-slot-actions">
                  <button
                    type="button"
                    disabled={uploading}
                    aria-label={`Đổi ảnh Trang ${i + 1}`}
                    onClick={() => slotInputs.current[i]?.click()}
                  >
                    Đổi
                  </button>
                  <button
                    type="button"
                    disabled={uploading}
                    aria-label={`Xóa ảnh Trang ${i + 1}`}
                    onClick={() => clearSlot(i)}
                  >
                    Xóa
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                className="preview-slot-empty"
                disabled={uploading}
                onClick={() => slotInputs.current[i]?.click()}
              >
                <strong>Trang {i + 1}</strong>
                <span>+ Tải ảnh</span>
              </button>
            )}
          </div>
        ))}
      </div>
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

export function StoreCard({ book, initial, customPreview, previewCount = 0, failed, onImageError }) {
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
      <small>
        Đọc thử 5 trang · {previewCount > 0 ? `Đã tải ${previewCount}/5 ảnh` : customPreview ? "Tùy chỉnh" : "Tự động"}
      </small>
    </section>
  );
}
