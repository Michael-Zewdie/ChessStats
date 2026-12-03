import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import s from "./aura.module.css";

interface OrbProps {
  children?: ReactNode;
  className?: string;
  /** Burning glow, for win streaks. */
  fire?: boolean;
  onTap?: () => void;
  onLongPress?: (x: number, y: number) => void;
  label?: string;
}

const LONG_PRESS_MS = 550;

/** A liquid, breathing orb that leans toward the pointer and responds to taps and long presses. */
export function Orb({ children, className = "", fire = false, onTap, onLongPress, label }: OrbProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [pressed, setPressed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longFired = useRef(false);
  const reducedMotion = useReducedMotion();

  // Lean a little toward the cursor or finger, anywhere on the page.
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion) return;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy) || 1;
      const pull = Math.min(14, dist / 18);
      el.style.setProperty("--ox", `${((dx / dist) * pull).toFixed(1)}px`);
      el.style.setProperty("--oy", `${((dy / dist) * pull).toFixed(1)}px`);
    };
    const reset = () => { el.style.setProperty("--ox", "0px"); el.style.setProperty("--oy", "0px"); };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", reset, { passive: true });
    document.addEventListener("pointerleave", reset);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", reset);
      document.removeEventListener("pointerleave", reset);
    };
  }, [reducedMotion]);

  const clear = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    setPressed(false);
  };

  return (
    <div
      ref={ref}
      role={onTap ? "button" : undefined}
      tabIndex={onTap ? 0 : undefined}
      aria-label={label}
      className={`${s.orb} ${fire ? s.orbFire : ""} ${pressed ? s.orbPressed : ""} ${className}`}
      onPointerDown={(e) => {
        setPressed(true);
        longFired.current = false;
        const { clientX, clientY } = e;
        if (onLongPress) {
          timer.current = setTimeout(() => {
            longFired.current = true;
            navigator.vibrate?.(20);
            onLongPress(clientX, clientY);
          }, LONG_PRESS_MS);
        }
      }}
      onPointerUp={() => {
        const wasLong = longFired.current;
        clear();
        if (!wasLong) onTap?.();
      }}
      onPointerLeave={clear}
      onPointerCancel={clear}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") onTap?.(); }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <div className={s.orbGlow} />
      <div className={s.orbBody}>
        <div className={s.orbBlob} />
        <div className={s.orbBlob} />
        <div className={s.orbBlob} />
        <div className={s.orbShine} />
      </div>
      {children && <div className={s.orbContent}>{children}</div>}
    </div>
  );
}
