import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import Icon from "./Icon";

const ToastContext = createContext(null);
export const useToast = () => useContext(ToastContext);

function Toast({ item, remove }) {
  const [paused, setPaused] = useState(false);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (paused && !closing) return;
    const timer = closing
      ? setTimeout(() => remove(item.id), 180)
      : setTimeout(() => setClosing(true), 4200);
    return () => clearTimeout(timer);
  }, [item.id, remove, closing, paused]);

  return (
    <div className={closing ? "toast closing" : "toast"}
      onMouseEnter={() => setPaused(true)} onMouseLeave={(event) => setPaused(event.currentTarget.matches(":focus-within"))}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <Icon name="check" size={19} />
      <span aria-hidden={item.announcedInline || undefined}>{item.message}</span>
      <button className="icon-button" onClick={() => setClosing(true)} aria-label="Đóng thông báo">
        <Icon name="close" size={17} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const nextId = useRef(0);
  const notify = useCallback((message, { announcedInline = false } = {}) => {
    const item = { id: nextId.current++, message, announcedInline };
    setItems((current) => [...current.slice(-2), item]);
  }, []);
  const remove = useCallback((id) => setItems((current) => current.filter((item) => item.id !== id)), []);
  return (
    <ToastContext.Provider value={notify}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-relevant="additions">
        {items.map((item) => <Toast key={item.id} item={item} remove={remove} />)}
      </div>
    </ToastContext.Provider>
  );
}
