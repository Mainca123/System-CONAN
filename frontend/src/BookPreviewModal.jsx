import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getBookPreviewPages } from "./bookPreviews";
import BookCover from "./BookCover";
import Icon from "./Icon";

const TURN_DURATION_MS = 860;

function MangaBackdrop({ scene, palette = ["#241f4b", "#54489c", "#f3cf8a"] }) {
  const [dark, mid, light] = palette;
  const shapes = {
    train: (
      <>
        <rect width="300" height="160" fill={dark} />
        <path d="M0 105 Q150 82 300 98 L300 160 L0 160 Z" fill={mid} opacity=".55" />
        <line x1="0" y1="128" x2="300" y2="128" stroke={light} strokeWidth="2.5" opacity=".7" />
        <rect x="42" y="54" width="216" height="62" rx="8" fill="#fdfaf2" opacity=".16" stroke={light} strokeWidth="1.5" />
        <rect x="62" y="66" width="44" height="28" rx="4" fill={light} opacity=".45" />
        <rect x="122" y="66" width="44" height="28" rx="4" fill={light} opacity=".45" />
        <rect x="182" y="66" width="44" height="28" rx="4" fill={light} opacity=".45" />
      </>
    ),
    sea: (
      <>
        <rect width="300" height="160" fill={mid} />
        <circle cx="235" cy="42" r="24" fill={light} opacity=".82" />
        <path d="M0 98 Q75 84 150 96 T300 92 L300 160 L0 160 Z" fill={dark} opacity=".8" />
        <path d="M18 118 Q60 112 102 118 M160 128 Q210 122 260 128" stroke={light} strokeWidth="2" opacity=".45" fill="none" />
      </>
    ),
    bike: (
      <>
        <rect width="300" height="160" fill={dark} />
        <path d="M0 130 L300 96 L300 160 L0 160 Z" fill={mid} opacity=".6" />
        <g stroke={light} strokeWidth="1.8" opacity=".45">
          <line x1="0" y1="22" x2="290" y2="14" />
          <line x1="20" y1="48" x2="300" y2="38" />
          <line x1="10" y1="74" x2="280" y2="66" />
        </g>
        <circle cx="110" cy="112" r="22" fill="none" stroke={light} strokeWidth="3" opacity=".8" />
        <circle cx="192" cy="102" r="22" fill="none" stroke={light} strokeWidth="3" opacity=".8" />
        <path d="M110 112 L148 76 L192 102 M148 76 L176 74" stroke={light} strokeWidth="3" fill="none" opacity=".85" />
      </>
    ),
    rooftop: (
      <>
        <rect width="300" height="160" fill={dark} />
        <circle cx="58" cy="36" r="18" fill={light} opacity=".75" />
        <path d="M0 110 L58 76 L124 110 L184 72 L252 108 L300 84 L300 160 L0 160 Z" fill={mid} opacity=".75" />
        <path d="M148 92 L158 82 L168 92 L158 102 Z" fill="none" stroke={light} strokeWidth="2.2" />
      </>
    ),
    library: (
      <>
        <rect width="300" height="160" fill={dark} />
        {[24, 52, 82, 118, 152, 184, 214, 248].map((x, idx) => (
          <rect key={x} x={x} y={30 + (idx % 3) * 14} width="20" height="110" rx="2" fill={mid} opacity=".65" stroke={light} strokeWidth="1" />
        ))}
        <circle cx="150" cy="48" r="28" fill={light} opacity=".22" />
      </>
    ),
    letters: (
      <>
        <rect width="300" height="160" fill={mid} />
        <g transform="rotate(-8 150 80)">
          <rect x="82" y="42" width="136" height="84" rx="5" fill="#fdfaf2" opacity=".9" stroke={dark} strokeWidth="2" />
          <path d="M82 44 L150 92 L218 44" fill="none" stroke={dark} strokeWidth="2" opacity=".7" />
          <circle cx="150" cy="86" r="9" fill="#b43c3c" />
        </g>
      </>
    ),
    sky: (
      <>
        <rect width="300" height="160" fill={mid} />
        <circle cx="220" cy="42" r="22" fill={light} opacity=".8" />
        <ellipse cx="90" cy="116" rx="68" ry="24" fill="#fdfaf2" opacity=".82" />
        <ellipse cx="190" cy="128" rx="82" ry="26" fill="#fdfaf2" opacity=".72" />
      </>
    ),
    garden: (
      <>
        <rect width="300" height="160" fill={dark} />
        <ellipse cx="150" cy="134" rx="110" ry="30" fill={mid} opacity=".75" />
        <circle cx="150" cy="64" r="18" fill={light} opacity=".8" />
        <circle cx="116" cy="84" r="8" fill={light} opacity=".6" />
        <circle cx="192" cy="78" r="10" fill={light} opacity=".65" />
      </>
    ),
  };

  const fallback = (
    <>
      <rect width="300" height="160" fill={dark} />
      <circle cx="230" cy="42" r="34" fill={light} opacity=".22" />
      <path d="M0 116 Q110 86 210 112 T300 100 L300 160 L0 160 Z" fill={mid} opacity=".65" />
    </>
  );

  return (
    <svg className="manga-art" viewBox="0 0 300 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {shapes[scene] || fallback}
    </svg>
  );
}

function MangaPanel({ panel, palette, index }) {
  return (
    <div className={`manga-panel manga-panel--${index}`}>
      <MangaBackdrop scene={panel.scene} palette={palette} />
      <div className="manga-halftone" aria-hidden="true" />
      {panel.caption && <div className="manga-caption">{panel.caption}</div>}
      {panel.sfx && <span className="manga-sfx">{panel.sfx}</span>}
      {panel.speech && (
        <div className="manga-bubble">
          {panel.speaker && <strong className="manga-speaker">{panel.speaker}</strong>}
          <span>{panel.speech}</span>
        </div>
      )}
    </div>
  );
}

function MangaPage({ page }) {
  const [failed, setFailed] = useState(false);
  if (page.imageUrl && !failed) {
    return (
      <figure className="manga-scan">
        <img src={page.imageUrl} alt={`Trang ${page.pageNumber}`} decoding="async" onError={() => setFailed(true)} />
        {(page.caption || page.dialogue) && (
          <figcaption>
            {page.caption && <p>{page.caption}</p>}
            {page.dialogue && <p>“{page.dialogue}”</p>}
          </figcaption>
        )}
      </figure>
    );
  }
  return (
    <div className={`manga-grid manga-grid--${page.layout}`}>
      {page.panels.map((panel, idx) => (
        <MangaPanel key={idx} panel={panel} palette={page.palette} index={idx} />
      ))}
    </div>
  );
}

function PageContent({ book, page, selectedVariant, onBuyNow }) {
  if (!page) return null;

  if (page.isTitlePage) {
    return (
      <>
        <div className="book-running-header">{page.runningHeader}</div>
        <div className="book-title-page">
          <div className="manga-title-cover">
            <BookCover book={book} size="mini" />
          </div>
          {page.eyebrow && <span className="book-eyebrow">{page.eyebrow}</span>}
          <h3 className="book-heading">{page.heading}</h3>
          {page.author && <p className="book-subtitle">{page.author}</p>}
          {page.chapter && <p className="manga-chapter-tag">{page.chapter}</p>}
          {page.quote && <blockquote className="book-quote">{page.quote}</blockquote>}
          {page.meta?.length > 0 && (
            <ul className="book-meta">
              {page.meta.map((item, idx) => <li key={idx}>{item}</li>)}
            </ul>
          )}
        </div>
        <div className="book-page-num">{page.pageLabel || "BÌA LÓT"}</div>
      </>
    );
  }

  return (
    <>
      <div className="book-running-header">{page.runningHeader}</div>
      <MangaPage key={page.imageUrl || page.pageNumber} page={page} />
      {page.isEnding && (
        <div className="book-preview-cta">
          <p>Bạn vừa đọc hết 5 trang mở đầu.</p>
          {selectedVariant?.available > 0 && (
            <button
              type="button"
              className="buy-now"
              onClick={(event) => {
                event.stopPropagation();
                onBuyNow?.();
              }}
            >
              Mua ngay để đọc tiếp <Icon name="arrow" size={16} />
            </button>
          )}
        </div>
      )}
      <div className="book-page-num">TRANG {page.pageNumber}</div>
    </>
  );
}

export default function BookPreviewModal({ book, selectedVariant, onClose, onBuyNow }) {
  const dialogRef = useRef(null);
  const spreadRef = useRef(null);
  const timerRef = useRef(null);
  const spreads = useMemo(() => getBookPreviewPages(book, selectedVariant), [book, selectedVariant]);
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState(null);

  const totalSpreads = spreads.length;
  const activeIndex = turn ? turn.to : index;
  const canPrev = !turn && index > 0;
  const canNext = !turn && index < totalSpreads - 1;

  useEffect(() => {
    // On narrow screens the two pages are stacked in a scrollable spread.
    spreadRef.current.scrollTop = 0;
  }, [index]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setIndex(0);
    setTurn(null);
  }, [book?.id, selectedVariant?.id]);

  const startTurn = useCallback((dir, targetIndex) => {
    if (turn || targetIndex === index || targetIndex < 0 || targetIndex >= totalSpreads) return;
    setTurn({ dir, from: index, to: targetIndex });
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setIndex(targetIndex);
      setTurn(null);
      timerRef.current = null;
    }, TURN_DURATION_MS);
  }, [index, totalSpreads, turn]);

  const turnNext = useCallback(() => {
    if (index < totalSpreads - 1) startTurn("next", index + 1);
  }, [index, startTurn, totalSpreads]);

  const turnPrev = useCallback(() => {
    if (index > 0) startTurn("prev", index - 1);
  }, [index, startTurn]);

  const jumpTo = useCallback((target) => {
    if (turn || target === index) return;
    setIndex(target);
  }, [index, turn]);

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        turnNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        turnPrev();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, turnNext, turnPrev]);

  const staticLeftIndex = turn ? (turn.dir === "next" ? turn.from : turn.to) : index;
  const staticRightIndex = turn ? (turn.dir === "next" ? turn.to : turn.from) : index;
  const leafFrontIndex = turn ? (turn.dir === "next" ? turn.from : turn.to) : null;
  const leafBackIndex = turn ? (turn.dir === "next" ? turn.to : turn.from) : null;

  return (
    <dialog
      ref={dialogRef}
      className="book-preview-dialog"
      aria-labelledby="book-preview-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <header className="book-preview-header">
        <div className="book-preview-title">
          <span className="book-eyebrow">Đọc thử 5 trang truyện tranh</span>
          <h2 id="book-preview-title">{book?.title}</h2>
        </div>
        <button
          type="button"
          className="book-preview-close"
          onClick={onClose}
          aria-label="Đóng"
        >
          <Icon name="close" size={16} />
          <span>Đóng</span>
        </button>
      </header>

      <div className="book-stage">
        <div className="book-hardcover">
          <div className="book-spread" ref={spreadRef}>
            <section
              className={`book-page book-page--left${canPrev ? " book-page--clickable" : ""}`}
              aria-label="Trang trái"
              onClick={canPrev ? turnPrev : undefined}
            >
              <PageContent
                book={book}
                page={spreads[staticLeftIndex]?.left}
                selectedVariant={selectedVariant}
                onBuyNow={onBuyNow}
              />
            </section>

            <section
              className={`book-page book-page--right${canNext ? " book-page--clickable" : ""}`}
              aria-label="Trang phải"
              onClick={canNext ? turnNext : undefined}
            >
              <PageContent
                book={book}
                page={spreads[staticRightIndex]?.right}
                selectedVariant={selectedVariant}
                onBuyNow={onBuyNow}
              />
            </section>

            <div className="book-spine-shadow" aria-hidden="true" />

            {turn && (
              <div
                key={`${turn.dir}-${turn.from}-${turn.to}`}
                className={`book-leaf turning-${turn.dir}`}
                aria-hidden="true"
              >
                <div className="book-leaf-face book-leaf-front">
                  <PageContent
                    book={book}
                    page={spreads[leafFrontIndex]?.right}
                    selectedVariant={selectedVariant}
                    onBuyNow={onBuyNow}
                  />
                </div>
                <div className="book-leaf-face book-leaf-back">
                  <PageContent
                    book={book}
                    page={spreads[leafBackIndex]?.left}
                    selectedVariant={selectedVariant}
                    onBuyNow={onBuyNow}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <footer className="book-preview-controls">
        <button
          type="button"
          className="book-nav-btn"
          disabled={!canPrev}
          onClick={turnPrev}
        >
          <Icon name="back" size={16} /> Trang trước
        </button>

        <div className="book-dots" role="tablist" aria-label="Chọn cặp trang đọc thử">
          {spreads.map((sp, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={activeIndex === idx}
              aria-label={sp.rangeLabel}
              className={`book-dot${activeIndex === idx ? " active" : ""}`}
              disabled={Boolean(turn)}
              onClick={() => jumpTo(idx)}
            />
          ))}
          <span className="book-progress-label">
            {spreads[activeIndex]?.rangeLabel}
          </span>
        </div>

        <button
          type="button"
          className="book-nav-btn"
          disabled={!canNext}
          onClick={turnNext}
        >
          Trang sau <Icon name="arrow" size={16} />
        </button>
      </footer>
    </dialog>
  );
}
