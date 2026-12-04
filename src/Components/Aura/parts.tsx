import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import s from "./aura.module.css";

/** A number that rolls from what it showed last to its new value (from 0 the first time). */
export function Rolling({ value, duration = 900 }: { value: number; duration?: number }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const last = useRef(shown);
  useEffect(() => {
    if (reduced) {
      last.current = value;
      setShown(value);
      return;
    }
    const from = last.current;
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const v = Math.round(from + (value - from) * (1 - Math.pow(1 - t, 4)));
      last.current = v;
      setShown(v);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, reduced]);
  return <span style={{ fontVariantNumeric: "tabular-nums" }}>{shown.toLocaleString("en-US")}</span>;
}

/** Segmented control with a glowing thumb that slides to the chosen option. */
export function Segment<T extends string>({ options, value, onChange, small = false, label }: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  small?: boolean;
  label: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className={`${s.segment} ${small ? s.segSmall : ""}`} role="tablist" aria-label={label} style={{ "--n": options.length, "--i": index } as CSSProperties}>
      <span className={s.segThumb} aria-hidden="true" />
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={o.value === value}
          className={`${s.segBtn} ${o.value === value ? s.segOn : ""}`}
          onClick={() => { if (o.value !== value) { navigator.vibrate?.(8); onChange(o.value); } }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Hint({ children }: { children: ReactNode }) {
  return <div className={s.hint} role="note"><i aria-hidden="true" />{children}</div>;
}

/** Bottom sheet on phones, centred dialog on desktop. Closes on backdrop tap, Escape or a swipe down. */
export function Sheet({ open, onClose, children, label }: { open: boolean; onClose: () => void; children: ReactNode; label: string }) {
  const [startY, setStartY] = useState<number | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <>
      <div className={s.backdrop} onClick={onClose} />
      <div
        className={s.sheet}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onPointerDown={(e) => setStartY(e.clientY)}
        onPointerUp={(e) => { if (startY !== null && e.clientY - startY > 70) onClose(); setStartY(null); }}
      >
        <div className={s.grabber} aria-hidden="true" />
        {children}
      </div>
    </>
  );
}

/** The page background: aurora glow over a chessboard floor running to the horizon. */
export function Backdrop() {
  return (
    <>
      <div className={s.floor} aria-hidden="true"><i /></div>
      <div className={s.aurora} aria-hidden="true"><span /><span /><span /></div>
    </>
  );
}

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return <div className={s.toast} role="status">{message}</div>;
}
