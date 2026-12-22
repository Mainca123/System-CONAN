import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { money } from "./api";
import BookCover from "./BookCover";
import Icon from "./Icon";

function normalizeVi(value = "") {
  return String(value)
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("đ", "d");
}

export default function HeaderSearch({
  books = [],
  value = "",
  onChange,
  onSubmit,
  onSelectBook,
}) {
  const [draft, setDraft] = useState(value);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const listId = useId();

  useEffect(() => {
    setDraft(value);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event) {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) {
        setOpen(false);
        setActiveIdx(-1);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("focusin", handleOutside);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("focusin", handleOutside);
    };
  }, [open]);

  const trimmed = draft.trim();
  const matches = useMemo(() => {
    if (!trimmed) return [];
    const needle = normalizeVi(trimmed);
    return books
      .filter((b) =>
        normalizeVi(`${b.title ?? ""} ${b.author ?? ""} ${b.genre ?? ""}`).includes(needle),
      )
      .slice(0, 6);
  }, [books, trimmed]);

  const showDropdown = open && trimmed.length > 0;

  useEffect(() => {
    if (showDropdown && activeIdx >= 0) {
      document.getElementById(`${listId}-opt-${activeIdx}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [showDropdown, listId, activeIdx]);

  function handleSelect(bookId) {
    setOpen(false);
    setActiveIdx(-1);
    onSelectBook?.(bookId);
  }

  function handleSubmit(event) {
    event.preventDefault();
    setOpen(false);
    setActiveIdx(-1);
    onSubmit?.(trimmed);
  }

  function handleClear() {
    setDraft("");
    setOpen(false);
    setActiveIdx(-1);
    onChange?.("");
    inputRef.current?.focus();
  }

  function handleKeyDown(event) {
    if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        setOpen(false);
        setActiveIdx(-1);
      }
      return;
    }

    if (event.key === "ArrowDown") {
      if (!trimmed) return;
      event.preventDefault();
      if (!open) {
        setOpen(true);
        setActiveIdx(matches.length ? 0 : -1);
      } else if (matches.length) {
        setActiveIdx((idx) => (idx + 1) % matches.length);
      }
      return;
    }

    if (event.key === "ArrowUp") {
      if (!showDropdown || !matches.length) return;
      event.preventDefault();
      setActiveIdx((idx) => (idx <= 0 ? matches.length - 1 : idx - 1));
      return;
    }

    if (event.key === "Enter" && showDropdown && activeIdx >= 0 && matches[activeIdx]) {
      event.preventDefault();
      handleSelect(matches[activeIdx].id);
    }
  }

  return (
    <div className="header-search-wrap" ref={wrapRef}>
      <form className="header-search-form" role="search" onSubmit={handleSubmit}>
        <Icon name="search" size={17} />
        <input
          ref={inputRef}
          type="search"
          role="combobox"
          placeholder="Tìm truyện, tác giả…"
          aria-label="Tìm truyện"
          aria-autocomplete="list"
          aria-expanded={showDropdown && matches.length > 0}
          aria-controls={showDropdown && matches.length ? listId : undefined}
          aria-activedescendant={
            showDropdown && activeIdx >= 0 && matches[activeIdx]
              ? `${listId}-opt-${activeIdx}`
              : undefined
          }
          value={draft}
          onFocus={() => {
            if (draft.trim()) setOpen(true);
          }}
          onChange={(event) => {
            const next = event.target.value;
            setDraft(next);
            setOpen(next.trim().length > 0);
            setActiveIdx(-1);
            if (!next && value) onChange?.("");
          }}
          onKeyDown={handleKeyDown}
        />
        {draft && (
          <button
            type="button"
            className="header-search-clear"
            aria-label="Xóa từ khóa tìm kiếm"
            onClick={handleClear}
          >
            ×
          </button>
        )}
        <button type="submit" className="header-search-btn">
          Tìm
        </button>
      </form>

      {showDropdown && (
        <div className="search-suggestions">
          {matches.length > 0 ? (
            <>
              <div id={listId} role="listbox" aria-label="Gợi ý truyện">
                {matches.map((b, idx) => (
                  <button
                    key={b.id}
                    id={`${listId}-opt-${idx}`}
                    type="button"
                    role="option"
                    tabIndex={-1}
                    aria-selected={idx === activeIdx}
                    className={`search-suggestion-item${idx === activeIdx ? " active" : ""}`}
                    onMouseEnter={() => setActiveIdx(idx)}
                    onClick={() => handleSelect(b.id)}
                  >
                    <BookCover book={b} size="mini" />
                    <span className="search-suggestion-info">
                      <strong className="search-suggestion-title">{b.title}</strong>
                      <small className="search-suggestion-meta">
                        {[b.author, b.genre].filter(Boolean).join(" · ")}
                      </small>
                    </span>
                    <span className="search-suggestion-price">
                      {b.price == null ? "Chưa mở bán" : money(b.price)}
                    </span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="search-suggestion-all"
                onClick={() => {
                  setOpen(false);
                  setActiveIdx(-1);
                  onSubmit?.(trimmed);
                }}
              >
                Xem tất cả kết quả cho &ldquo;{trimmed}&rdquo;
              </button>
            </>
          ) : (
            <div className="search-suggestion-empty" role="status">
              Không có truyện khớp &ldquo;{trimmed}&rdquo;
            </div>
          )}
        </div>
      )}
    </div>
  );
}
