import React, { useEffect, useRef, useState } from "react";
import { api, money, sessionVersion } from "./api";
import Icon from "./Icon";

const STARTERS = [
  "Gợi ý truyện dưới 100.000 đ",
  "So sánh hai bộ truyện trinh thám",
  "Truyện nào đang khuyến mãi và còn hàng?",
  "Chính sách giao hàng và đổi trả",
];

const modes = {
  "rag-llm": "RAG + LLM",
  "rag-chroma": "ChromaDB RAG",
  "rag-mock": "RAG Grounded",
  excerpt: "Trích tài liệu",
  live: "Dữ liệu trực tiếp",
};

function AnswerText({ text }) {
  const blocks = [];
  let list;
  for (const line of (text ?? "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (/^(?:•\s*|[-*]\s+)/.test(trimmed)) {
      if (!list) {
        list = [];
        blocks.push(list);
      }
      list.push(trimmed.slice(1).trim());
    } else {
      list = null;
      if (trimmed) blocks.push(trimmed);
    }
  }
  return blocks.map((block, i) => Array.isArray(block)
    ? <ul key={i}>{block.map((item, j) => <li key={j}>{item}</li>)}</ul>
    : <p key={i}>{block}</p>);
}

function Recommendation({ product, onActions }) {
  const { bookId, variantId, volume, edition, price, listPrice, promoted } = product;
  const bookTitle = product.bookTitle || product.title;
  const available = typeof product.available === "boolean"
    ? (product.available ? product.availableStock ?? 1 : 0)
    : product.available ?? product.availableStock ?? 0;
  const canAdd = Boolean(variantId && available > 0);
  const discounted = price != null && listPrice > price;
  const version = [volume != null && `Tập ${volume}`, edition || product.format].filter(Boolean).join(" · ");

  return (
    <article className="chat-product" aria-label={bookTitle}>
      <h4>{bookTitle}</h4>
      <div className="chat-product-meta">
        {version && <span className="edition-badge">{version}</span>}
        <span className={`availability${available > 0 ? "" : " unavailable"}`}>
          <span aria-hidden="true" />{available > 0 ? `Còn ${available} cuốn` : "Hết hàng"}
        </span>
      </div>
      <div className="price-group">
        <strong>{price != null ? money(price) : "Chưa mở bán"}</strong>
        {discounted && <del className="price-original">{money(listPrice)}</del>}
        {(discounted || promoted) && <span className="promo-badge">
          {discounted ? `-${Math.round(100 * (listPrice - price) / listPrice)}%` : "Khuyến mãi"}
        </span>}
      </div>
      <div className="chat-product-actions">
        <button type="button" onClick={() => onActions([{ type: "OPEN_BOOK", bookId, bookTitle }])}>Xem chi tiết</button>
        <button type="button" className="primary" disabled={!canAdd} onClick={() => onActions([{
          type: "ADD_TO_CART", bookId, variantId, bookTitle, volume, edition, price, available, quantity: 1,
        }])}>Thêm vào giỏ</button>
      </div>
    </article>
  );
}

function Answer({ message, onActions }) {
  const { mode, confidenceScore, answer, recommendedProducts } = message;
  const percent = confidenceScore <= 1 ? confidenceScore * 100 : confidenceScore;
  return (
    <>
      {modes[mode] && <span className="rag-status">
        <Icon name="spark" size={14} /> {modes[mode]}
        {confidenceScore > 0 && ` · ${Math.min(100, Math.round(percent))}%`}
      </span>}
      <AnswerText text={answer} />
      {recommendedProducts?.length > 0 && <div className="chat-products">
        {recommendedProducts.map((product, i) => (
          <Recommendation key={product.variantId ?? i} product={product} onActions={onActions} />
        ))}
      </div>}
    </>
  );
}

function actionLabel(action) {
  if (action.type === "SEARCH") {
    const parts = [action.query && `"${action.query}"`, action.genre && `thể loại ${action.genre}`].filter(Boolean);
    return `Đã tìm trên kệ: ${parts.join(" · ")}`;
  }
  if (action.type === "OPEN_BOOK") return `Đã mở: ${action.bookTitle}`;
  if (action.type === "ADD_TO_CART") {
    return `Đã thêm ${action.quantity ?? 1}× ${action.bookTitle} (Tập ${action.volume} · ${action.edition} · ${money(action.price)})`;
  }
  if (action.type === "OPEN_CART") return "Đã mở giỏ hàng";
  return null;
}

export default function AssistantChat({ open, close, onActions, onOpenCart }) {
  const [messages, setMessages] = useState([]);
  const [q, input] = useState("");
  const [busy, wait] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const transcript = useRef(null);
  const questionInput = useRef(null);

  useEffect(() => {
    if (!open) return;
    questionInput.current?.focus({ preventScroll: true });
    function onKeyDown(event) {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector("dialog[open]")) close();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, close]);

  useEffect(() => {
    let active = true;
    api("assistant/history").then((items) => {
      if (!active || !Array.isArray(items) || !items.length) return;
      setMessages((current) => current.length ? current : items.map((item) => (item.role === "user"
        ? { question: item.content }
        : { ...item, answer: item.content })));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function clearHistory() {
    if (busy) return;
    setHistoryError("");
    try {
      await api("assistant/history", "DELETE");
      setMessages([]);
      questionInput.current?.focus();
    } catch (error) {
      setHistoryError(error.message);
    }
  }

  useEffect(() => {
    const current = transcript.current;
    if (!open || !current) return;
    const last = current.lastElementChild;
    current.scrollTop = last && last.offsetHeight > current.clientHeight
      ? last.offsetTop - 12 : current.scrollHeight;
  }, [messages, busy, open]);

  async function submitQuestion(text) {
    const question = text.trim();
    if (!question || busy) return;
    const session = sessionVersion();
    questionInput.current?.focus({ preventScroll: true });
    input("");
    wait(true);
    const history = messages
      .slice(-8)
      .map((m) => (m.question
        ? { role: "user", content: m.question }
        : { role: "assistant", content: m.answer }))
      .filter((t) => t.content);

    setMessages((m) => [...m, { question }]);
    try {
      const r = await api("assistant/ask", "POST", { question, history });
      if (session !== sessionVersion()) return;
      setMessages((m) => [...m, r]);
      if (r.actions?.length) onActions(r.actions, { showRecommendations: r.recommendedProducts?.length > 0 });
    } catch (e) {
      setMessages((m) => [...m, { answer: e.message }]);
    } finally {
      wait(false);
    }
  }

  function send(e) {
    e.preventDefault();
    submitQuestion(q);
  }

  return (
    <aside hidden={!open} className="chat" id="conan-chat" aria-labelledby="chat-title">
      <div className="chat-header">
        <div className="chat-heading">
          <span className="surface-icon"><Icon name="spark" size={20} /></span>
          <h3 id="chat-title">Trợ lý Conan</h3>
        </div>
        <div style={{ display: "flex", gap: 4 }}>
          {messages.length > 0 && (
            <button className="icon-button" aria-label="Xóa lịch sử" title="Xóa lịch sử" onClick={clearHistory} disabled={busy}>
              <Icon name="trash" size={18} />
            </button>
          )}
          <button className="icon-button" aria-label="Đóng" onClick={close}>
            <Icon name="close" size={19} />
          </button>
        </div>
      </div>
      <section className="chat-transcript" ref={transcript} role="log" aria-label="Hội thoại" aria-live="polite" tabIndex={0}>
        {historyError && <p className="alert" role="alert">{historyError}</p>}
        {!messages.length && (
          <div className="answer">
            Bạn muốn đọc gì hôm nay? Mình có thể tìm truyện theo ngân sách, so sánh các bộ và kiểm tra giá, tồn kho cho bạn.
            <div className="chat-suggestions">
              {STARTERS.map((text) => (
                <button key={text} type="button" className="chat-chip" onClick={() => submitQuestion(text)}>
                  {text}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.question ? "question" : "answer"}>
            {m.question ?? <Answer message={m} onActions={onActions} />}
            {m.actions?.length > 0 && (
              <div className="chat-actions">
                {m.actions.map((action, idx) => {
                  const label = actionLabel(action);
                  return label ? (
                    <span key={idx} className="chat-action-badge">
                      <Icon name="check" size={14} /> {label}
                    </span>
                  ) : null;
                })}
                {m.actions.some((a) => a.type === "ADD_TO_CART") && onOpenCart && (
                  <button type="button" className="chat-chip" onClick={onOpenCart}>
                    Xem giỏ hàng
                  </button>
                )}
              </div>
            )}
            {m.sources?.length > 0 && (
              <small>
                Nguồn tham khảo · {m.sources.join(" • ")}
              </small>
            )}
          </div>
        ))}
        {busy && <p className="chat-pending">Đang tra cứu<span className="typing-dots" aria-hidden="true"><i /><i /><i /></span></p>}
      </section>
      <form onSubmit={send}>
        <input
          ref={questionInput}
          aria-label="Câu hỏi"
          placeholder="Hỏi về truyện, giá, ưu đãi…"
          maxLength="600"
          value={q}
          onChange={(e) => input(e.target.value)}
        />
        <button className="primary icon-button" aria-label="Gửi" disabled={busy || !q.trim()}>
          <Icon name="send" size={19} />
        </button>
      </form>
    </aside>
  );
}
