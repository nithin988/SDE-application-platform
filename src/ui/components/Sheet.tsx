import { useCallback, useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { prefersReducedMotion } from "./primitives";

const EASE = "cubic-bezier(.32,.72,0,1)";
const SPRING = "cubic-bezier(.34,1.45,.5,1)";
const isDesktop = () => matchMedia("(min-width: 900px)").matches;

interface SheetProps {
  title: string;
  /** Called after the exit animation finishes; the owner should unmount or navigate away. */
  onDismiss: () => void;
  small?: boolean;
  children: ReactNode;
}

/**
 * Bottom sheet on phones (drag the header down to dismiss, with velocity), form sheet on desktop.
 * Animated with the Web Animations API using iOS-style easing; honours prefers-reduced-motion.
 */
export function Sheet({ title, onDismiss, small, children }: SheetProps) {
  const sheet = useRef<HTMLElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const hd = useRef<HTMLDivElement>(null);
  const bd = useRef<HTMLDivElement>(null);
  const closing = useRef(false);
  // Keep the latest callback without re-running the open animation when the parent re-renders.
  const onDismissRef = useRef(onDismiss);
  useEffect(() => { onDismissRef.current = onDismiss; });

  const dismiss = useCallback(() => {
    if (closing.current) return; closing.current = true;
    const s = sheet.current, sc = scrim.current;
    if (!s || !sc || prefersReducedMotion()) { onDismissRef.current(); return; }
    const desk = isDesktop();
    s.animate(desk ? [{ opacity: 1 }, { opacity: 0, transform: "translateY(18px) scale(.98)" }] : [{ transform: s.style.transform || "none" }, { transform: "translateY(105%)" }], { duration: 340, easing: EASE, fill: "forwards" });
    sc.animate([{ opacity: Number(sc.style.opacity || 1) }, { opacity: 0 }], { duration: 300, fill: "forwards" }).onfinish = () => onDismissRef.current();
  }, []);

  useEffect(() => {
    document.body.classList.add("lock");
    const s = sheet.current, sc = scrim.current; if (!s || !sc) return;
    if (!prefersReducedMotion()) {
      s.animate(isDesktop() ? [{ opacity: 0, transform: "translateY(26px) scale(.97)" }, { opacity: 1, transform: "none" }] : [{ transform: "translateY(100%)" }, { transform: "none" }], { duration: 520, easing: EASE });
      sc.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: "ease-out" });
    }
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") dismiss(); };
    addEventListener("keydown", key);
    const t = setTimeout(() => s.querySelector<HTMLElement>(".close")?.focus({ preventScroll: true }), 60);
    return () => { document.body.classList.remove("lock"); removeEventListener("keydown", key); clearTimeout(t); };
  }, [dismiss]);

  // header shadow once the body scrolls
  useEffect(() => {
    const b = bd.current, h = hd.current; if (!b || !h) return;
    const on = () => h.classList.toggle("scrolled", b.scrollTop > 6);
    b.addEventListener("scroll", on, { passive: true }); return () => b.removeEventListener("scroll", on);
  }, []);

  // drag to dismiss (phones only)
  useEffect(() => {
    const h = hd.current, s = sheet.current, sc = scrim.current; if (!h || !s || !sc || isDesktop()) return;
    let y0 = 0, dy = 0, t0 = 0, dragging = false;
    const down = (e: PointerEvent) => { if ((e.target as HTMLElement).closest(".close")) return; dragging = true; y0 = e.clientY; t0 = e.timeStamp; dy = 0; h.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => { if (!dragging) return; dy = Math.max(0, e.clientY - y0); s.style.transform = `translateY(${dy}px)`; sc.style.opacity = String(Math.max(0.2, 1 - dy / 420)); };
    const up = (e: PointerEvent) => {
      if (!dragging) return; dragging = false;
      const v = dy / Math.max(1, e.timeStamp - t0);
      if (dy > 120 || v > 0.6) dismiss();
      else { s.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 480, easing: SPRING }); s.style.transform = ""; sc.style.opacity = ""; }
    };
    h.addEventListener("pointerdown", down); h.addEventListener("pointermove", move); h.addEventListener("pointerup", up); h.addEventListener("pointercancel", up);
    return () => { h.removeEventListener("pointerdown", down); h.removeEventListener("pointermove", move); h.removeEventListener("pointerup", up); h.removeEventListener("pointercancel", up); };
  }, [dismiss]);

  return createPortal(
    <>
      <div className="scrim" ref={scrim} onClick={dismiss} />
      <section className={`sheet${small ? " sm" : ""}`} ref={sheet} role="dialog" aria-modal="true" aria-label={title}>
        <div className="hd" ref={hd}>
          <i className="grab" />
          <h2>{title}</h2>
          <button type="button" className="close" aria-label="Close" onClick={dismiss}>&times;</button>
        </div>
        <div className="bd" ref={bd}>{children}</div>
      </section>
    </>,
    document.body,
  );
}
