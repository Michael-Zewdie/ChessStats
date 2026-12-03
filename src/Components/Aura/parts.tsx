import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import s from "./aura.module.css";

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

export function Toast({ message }: { message: string | null }) {
  if (!message) return null;
  return <div className={s.toast} role="status">{message}</div>;
}
