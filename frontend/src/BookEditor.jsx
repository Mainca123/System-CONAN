import React, { useRef, useState } from "react";
import { StatusBadge } from "./PortalCommon";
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
      if (url.length <= maxChars) return url;
      if (canvas.width <= 64 && canvas.height <= 64) throw new Error("Ảnh quá lớn. Vui lòng chọn tệp khác.");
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

export function CoverPicker({ value, onChange, onUpload, failed, original }) {
  const input = useRef(null);
  const uploaded = value?.startsWith("data:image/");
  const legacy = value && value === original && !uploaded && !/^https:\/\//i.test(value);
  return (
    <div className="cover-picker">
      {legacy && <p className="notice">Đang giữ đường dẫn bìa cũ. Dùng liên kết HTTPS hoặc tải ảnh từ máy để thay thế.</p>}
      <label>
        Ảnh bìa (URL HTTPS)
        <input type="url" maxLength={200000} pattern="[Hh][Tt][Tt][Pp][Ss]://.+" placeholder={uploaded ? "Đã tải ảnh từ máy" : "https://…"}
          title="Nhập liên kết ảnh bắt đầu bằng https://" value={uploaded || legacy ? "" : value || ""}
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

export function PreviewEditor({ value, onChange, onError, uploading, setUploading }) {
  const multiInput = useRef(null);
  const slotInputs = useRef([]);
  const [previous, setPrevious] = useState(null);
  const pages = Array.from({ length: 5 }, (_, i) => value.pages[i] || {});
  const uploadedCount = pages.filter((p) => p.imageUrl).length;

  function commit(next) {
    setPrevious(value);
    onChange({ ...value, pages: next });
  }

  async function upload(files, slot) {
    const targets = slot == null ? pages.flatMap((p, i) => p.imageUrl ? [] : [i]) : [slot];
    if (files.length > targets.length) {
      onError("Chỉ còn " + targets.length + " trang trống. Chọn ít ảnh hơn hoặc đổi từng trang.");
      return;
    }
    setUploading(true);
    onError("");
    try {
      const next = [...pages];
      for (const [i, file] of files.entries()) {
        const index = targets[i];
        next[index] = { ...pages[index], imageUrl: await compressPreviewPage(file) };
      }
      commit(next);
    } catch (err) {
      onError(err.message);
    } finally {
      setUploading(false);
    }
  }

  function clearSlot(index) {
    commit(pages.map((p, i) => index == null || i === index ? { ...p, imageUrl: undefined } : p));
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
          if (files.length) upload(files);
        }}
      />
      <div className="preview-upload-bar">
        <button type="button" disabled={uploading} onClick={() => multiInput.current?.click()}>
          {uploading ? "Đang nén ảnh…" : "Tải nhiều ảnh (tối đa 5)"}
        </button>
        {previous && (
          <button type="button" disabled={uploading} onClick={() => {
            onChange(previous);
            setPrevious(null);
          }}>Hoàn tác</button>
        )}
        {uploadedCount > 0 && (
          <button type="button" disabled={uploading} onClick={() => clearSlot()}>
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
                if (file) upload([file], i);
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
  if (item?.price == null) return <span>—</span>;
  const discount = item.savingsPercent || item.salePercent || Math.round(100 * (1 - item.price / item.listPrice));
  return (
    <span className="price-group">
      <strong>{money(item.price)}</strong>
      {item.listPrice > item.price && <>
        <del className="price-original">{money(item.listPrice)}</del>
        {!!discount && <span className="promo-badge">-{discount}%</span>}
      </>}
    </span>
  );
}

export function saleStatus(item) {
  return item?.price == null ? "Chưa có phiên bản" : item.available > 0 ? "Đang bán" : "Hết hàng";
}

export function SaleStatus({ item }) {
  return <StatusBadge tone={item?.price == null ? "neutral" : item.available > 0 ? "success" : "danger"}>
    {saleStatus(item)}
  </StatusBadge>;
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

export function StoreCard({ book, initial, previewCount = 0, onImageError }) {
  const item = saleSummary(book, initial);
  return (
    <section className="store-preview" aria-label="Xem trước thẻ sách">
      <h2>Xem trước thẻ sách</h2>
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
        Đã tải {previewCount}/5 ảnh · {5 - previewCount} trang dùng minh họa tự động
      </small>
    </section>
  );
}
