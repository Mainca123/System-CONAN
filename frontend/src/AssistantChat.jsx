import React, { useEffect, useRef, useState } from "react";
import { api, money } from "./api";
import Icon from "./Icon";

const STARTERS = [
  "Xin chào, bạn giúp được gì?",
  "Tìm truyện trinh thám",
  "Chính sách giao hàng",
];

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

export default function AssistantChat({ close, messages, setMessages, onActions, onOpenCart }) {
  const [q, input] = useState("");
  const [busy, wait] = useState(false);
  const transcript = useRef(null);

  useEffect(() => {
    let active = true;
    if (messages.length > 0) return;
    api("assistant/history").then((items) => {
      if (!active || !Array.isArray(items) || !items.length) return;
      setMessages(items.map((item) => (item.role === "user"
        ? { question: item.content }
        : { answer: item.content, sources: item.sources, mode: item.mode, actions: item.actions })));
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  async function clearHistory() {
    if (busy) return;
    try {
      await api("assistant/history", "DELETE");
      setMessages([]);
    } catch {
      // Ignore transient errors
    }
  }

  useEffect(() => {
    const current = transcript.current;
    if (current) current.scrollTop = current.scrollHeight;
  }, [messages, busy]);

  async function submitQuestion(text) {
    const question = text.trim();
    if (!question || busy) return;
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
      setMessages((m) => [...m, r]);
      if (r.actions?.length) onActions?.(r.actions);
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
    <aside className="chat" id="conan-chat" aria-labelledby="chat-title">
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
      <section className="chat-transcript" ref={transcript} aria-live="polite">
        {!messages.length && (
          <div className="answer">
            Xin chào! Mình có thể tìm truyện trên kệ, mở chi tiết bộ truyện, kiểm tra giá/tồn kho và tự thêm tập bạn chọn vào giỏ hàng.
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
            {m.question ?? m.answer}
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
                {m.mode === "excerpt" ? "Trích tài liệu · " : ""}
                {m.sources.join(" • ")}
              </small>
            )}
          </div>
        ))}
        {busy && <p className="chat-pending">Đang tra cứu…</p>}
      </section>
      <form onSubmit={send}>
        <input
          aria-label="Câu hỏi"
          placeholder="Hỏi truyện, tìm kiếm hoặc thêm vào giỏ…"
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
