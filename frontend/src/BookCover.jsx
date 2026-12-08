import React from "react";

const mats = ["#e9e5f2", "#f5e5db", "#e3ebe5", "#e3ece7", "#eee8dc", "#f3e4dc", "#e0edf0",
  "#f2e6df", "#e3e5f2", "#eee9db", "#f0e7de", "#e5edee", "#e6eee7", "#f3e7e2", "#e4e9f4"];

export default function BookCover({ book, size = "card" }) {
  const index = Number(book.id) - 1;
  const illustrated = Number.isInteger(index) && index >= 0 && index < mats.length;
  const style = illustrated ? {
    "--cover-x": `${(index % 5) * 25}%`,
    "--cover-y": `${Math.floor(index / 5) * 50}%`,
    "--cover-mat": mats[index],
  } : undefined;

  return (
    <div className={`book-art book-art--${size}`} style={style} aria-hidden="true">
      <div className={`book-cover${illustrated ? " book-cover--illustrated" : ""}`}>
        {size !== "mini" && <div className="book-cover-copy">
          {book.author && <small>{book.author}</small>}
          <strong>{book.title}</strong>
        </div>}
      </div>
    </div>
  );
}
