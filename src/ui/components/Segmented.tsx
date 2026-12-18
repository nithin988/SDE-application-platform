import { useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";

/** Moves a sliding thumb under whichever child is selected (aria-pressed or aria-current). */
export function useThumb<T extends HTMLElement>(dep: unknown) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const seg = ref.current; if (!seg) return;
    const place = () => {
      let th = seg.querySelector<HTMLElement>(":scope > .thumb");
      if (!th) { th = document.createElement("span"); th.className = "thumb"; seg.prepend(th); }
      const on = seg.querySelector<HTMLElement>('[aria-pressed="true"],[aria-current="page"]');
      if (!on) { th.style.width = "0"; return; }
      th.style.width = `${on.offsetWidth}px`; th.style.transform = `translateX(${on.offsetLeft}px)`;
    };
    place();
    const ro = new ResizeObserver(place); ro.observe(seg);
    return () => ro.disconnect();
  }, [dep]);
  return ref;
}

export interface SegmentedProps<V extends string> {
  value: V; onChange: (v: V) => void; options: { value: V; label: ReactNode }[]; label: string;
}
export function Segmented<V extends string>({ value, onChange, options, label }: SegmentedProps<V>) {
  const ref = useThumb<HTMLDivElement>(value);
  return (
    <div className="seg" role="group" aria-label={label} ref={ref}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>{o.label}</button>
      ))}
    </div>
  );
}
