import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getBookPreviewPages } from "./bookPreviews";
import Icon from "./Icon";

const TURN_DURATION_MS = 620;

function resolvePageNumber(spreadIndex, isRight, page) {
  if (page?.pageLabel) return page.pageLabel;
  if (typeof page?.pageNumber === "number") {
    return page.pageNumber > 0 ? `Trang ${page.pageNumber}` : "Bìa lót";
  }
  if (typeof page?.pageNumber === "string" && page.pageNumber.trim()) {
    return page.pageNumber;
  }
  if (spreadIndex === 0 && !isRight) return "Bìa lót";
  return `Trang ${spreadIndex * 2 + (isRight ? 1 : 0)}`;
}

function PageContent({ page, pageNumber, isRight, selectedVariant, onBuyNow }) {
  if (!page) return null;

  const heading = page.heading || page.title;
  const quote = page.quote || page.epigraph;
  const metaItems = [
    ...(page.author ? [page.author] : []),
    ...(Array.isArray(page.meta) ? page.meta : page.meta ? [page.meta] : []),
  ].filter((item, idx, arr) => item && arr.indexOf(item) === idx);
  const canBuy = Boolean(selectedVariant?.available > 0);

  return (
    <>
      <div className="book-running-header">{page.runningHeader || ""}</div>

      {page.isTitlePage ? (
        <div className="book-title-page">
          {page.eyebrow && <span className="book-eyebrow">{page.eyebrow}</span>}
          {heading && <h3 className="book-heading">{heading}</h3>}
          {metaItems.length > 0 && (
            <ul className="book-meta">
              {metaItems.map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
          {quote && <blockquote className="book-quote">{quote}</blockquote>}
        </div>
      ) : (
        <div className="book-body">
          {page.eyebrow && <span className="book-eyebrow">{page.eyebrow}</span>}
          {heading && <h3 className="book-heading">{heading}</h3>}
          {Array.isArray(page.paragraphs) &&
            page.paragraphs.map((text, idx) => (
              <p key={idx} className={idx === 0 && page.dropCap ? "drop-cap" : undefined}>
                {text}
              </p>
            ))}
          {quote && <blockquote className="book-quote">{quote}</blockquote>}
          {page.isEnding && (
            <div className="book-preview-cta">
              <hr />
              <p>Bạn vừa đọc hết 5 trang mở đầu.</p>
              {canBuy ? (
                <button
                  type="button"
                  className="primary buy-now"
                  onClick={(event) => {
                    event.stopPropagation();
                    onBuyNow();
                  }}
                >
                  Mua ngay để đọc tiếp <Icon name="arrow" size={16} />
                </button>
              ) : (
                <p className="book-preview-unavailable">Phiên bản này hiện tạm hết hàng.</p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="book-page-num" data-side={isRight ? "right" : "left"}>
        {pageNumber}
      </div>
    </>
  );
}

export default function BookPreviewModal({ book, selectedVariant, onClose, onBuyNow }) {
  const dialogRef = useRef(null);
  const timerRef = useRef(null);
  const [index, setIndex] = useState(0);
  const [turn, setTurn] = useState(null);

  const spreads = useMemo(
    () => getBookPreviewPages(book, selectedVariant),
    [book, selectedVariant],
  );
  const totalSpreads = spreads.length;

  useEffect(() => {
    const el = dialogRef.current;
    if (el && !el.open) el.showModal();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const startTurn = useCallback(
    (dir, from, to) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      setTurn({ dir, from, to });
      timerRef.current = setTimeout(() => {
        setIndex(to);
        setTurn(null);
        timerRef.current = null;
      }, TURN_DURATION_MS);
    },
    [],
  );

  const turnNext = useCallback(() => {
    if (turn || index >= totalSpreads - 1) return;
    startTurn("next", index, index + 1);
  }, [index, totalSpreads, turn, startTurn]);

  const turnPrev = useCallback(() => {
    if (turn || index <= 0) return;
    startTurn("prev", index, index - 1);
  }, [index, turn, startTurn]);

  const jumpTo = useCallback(
    (target) => {
      if (turn || target === index || target < 0 || target >= totalSpreads) return;
      setIndex(target);
    },
    [index, totalSpreads, turn],
  );

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        turnNext();
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        turnPrev();
      } else if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [turnNext, turnPrev, onClose]);

  const canPrev = index > 0 && !turn;
  const canNext = index < totalSpreads - 1 && !turn;
  const activeIndex = turn ? turn.to : index;

  // Determine static left and right pages for idle vs active 3D turn
  const staticLeftIndex = turn ? (turn.dir === "next" ? turn.from : turn.to) : index;
  const staticRightIndex = turn ? (turn.dir === "next" ? turn.to : turn.from) : index;

  const staticLeftPage = spreads[staticLeftIndex]?.left;
  const staticRightPage = spreads[staticRightIndex]?.right;

  // Determine animated leaf front (right-facing at 0deg) and back (left-facing at -180deg)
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
          <span className="book-eyebrow">Đọc thử 5 trang đầu</span>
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
          <div className="book-spread">
            <section
              className={`book-page book-page--left${canPrev ? " book-page--clickable" : ""}`}
              aria-label="Trang trái"
              onClick={canPrev ? turnPrev : undefined}
            >
              <PageContent
                page={staticLeftPage}
                pageNumber={resolvePageNumber(staticLeftIndex, false, staticLeftPage)}
                isRight={false}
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
                page={staticRightPage}
                pageNumber={resolvePageNumber(staticRightIndex, true, staticRightPage)}
                isRight={true}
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
                    page={spreads[leafFrontIndex]?.right}
                    pageNumber={resolvePageNumber(leafFrontIndex, true, spreads[leafFrontIndex]?.right)}
                    isRight={true}
                    selectedVariant={selectedVariant}
                    onBuyNow={onBuyNow}
                  />
                </div>
                <div className="book-leaf-face book-leaf-back">
                  <PageContent
                    page={spreads[leafBackIndex]?.left}
                    pageNumber={resolvePageNumber(leafBackIndex, false, spreads[leafBackIndex]?.left)}
                    isRight={false}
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

        <div className="book-dots" role="tablist" aria-label="Chọn tờ đọc thử">
          {spreads.map((_, idx) => (
            <button
              key={idx}
              type="button"
              role="tab"
              aria-selected={activeIndex === idx}
              aria-label={`Tờ ${idx + 1}`}
              className={`book-dot${activeIndex === idx ? " active" : ""}`}
              disabled={Boolean(turn)}
              onClick={() => jumpTo(idx)}
            />
          ))}
          <span className="book-progress-label">
            Cặp trang {activeIndex + 1} / {totalSpreads}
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
