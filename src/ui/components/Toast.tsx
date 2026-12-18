import { useEffect, useState, useSyncExternalStore } from "react";

interface ToastState { id: number; message: string }
let state: ToastState = { id: 0, message: "" };
const listeners = new Set<() => void>();
const sub = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };

/** Imperative API so services and event handlers can surface a message without prop drilling. */
export function toast(message: string) {
  state = { id: state.id + 1, message };
  listeners.forEach((l) => l());
}

export function ToastHost() {
  const t = useSyncExternalStore(sub, () => state, () => state);
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!t.message) return;
    const show = requestAnimationFrame(() => setOn(true));
    const hide = setTimeout(() => setOn(false), 3400);
    return () => { cancelAnimationFrame(show); clearTimeout(hide); };
  }, [t.id, t.message]);
  return <div className={`toast${on ? " on" : ""}`} role="status" aria-live="polite">{t.message}</div>;
}
