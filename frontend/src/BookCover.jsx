import React, { useState } from "react";
import { themeFor } from "./bookThemes";

const mats = ["#e9e5f2", "#f5e5db", "#e3ebe5", "#e3ece7", "#eee8dc", "#f3e4dc", "#e0edf0",
  "#f2e6df", "#e3e5f2", "#eee9db", "#f0e7de", "#e5edee", "#e6eee7", "#f3e7e2", "#e4e9f4"];

function CoverFace({ book, src, illustrated, size, onImageError }) {
  const [failed, setFailed] = useState(false);
  const image = src && !failed;
  const face = image ? "image" : illustrated ? "illustrated" : "type";
  return (
    <div className={`book-cover book-cover--${face}`}>
      {image ? (
        <img src={src} alt="" loading="lazy" decoding="async" onError={() => {
          setFailed(true);
          onImageError?.();
        }} />
      ) : size !== "mini" && (
        <div className="book-cover-copy">
          {book.author && <small>{book.author}</small>}
          <strong>{book.title}</strong>
        </div>
      )}
    </div>
  );
}

export default function BookCover({ book, size = "card", onImageError }) {
  const index = Number(book.id) - 1;
  const src = book.coverUrl?.trim();
  const illustrated = Number.isInteger(index) && index >= 0 && index < mats.length;
  const [dark, mid, light] = themeFor(book).palette;
  const style = illustrated ? {
    "--cover-x": `${(index % 5) * 25}%`,
    "--cover-y": `${Math.floor(index / 5) * 50}%`,
    "--cover-mat": mats[index],
  } : {
    "--cover-dark": dark, "--cover-mid": mid, "--cover-light": light,
    "--cover-mat": `color-mix(in srgb, ${mid} 14%, white)`,
  };

  return (
    <div className={`book-art book-art--${size}`} style={style} aria-hidden="true">
      <CoverFace key={src} src={src} book={book} size={size} illustrated={illustrated} onImageError={onImageError} />
    </div>
  );
}
