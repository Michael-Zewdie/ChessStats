import { useEffect, useRef, type ReactNode } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import styles from "./Story.module.css";

/**
 * Tilts its content toward the cursor like a trading card, with a glare and a
 * holographic sheen that follow the pointer. Mouse and pen only; touch stays flat.
 */
export function TiltCard({ children, maxTilt = 12 }: { children: ReactNode; maxTilt?: number }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = outer.current;
    const card = inner.current;
    if (!el || !card || reducedMotion) return;

    const target = { x: 0, y: 0, glare: 0 };
    const current = { x: 0, y: 0, glare: 0 };
    let frame = 0;

    const render = () => {
      current.x += (target.x - current.x) * 0.12;
      current.y += (target.y - current.y) * 0.12;
      current.glare += (target.glare - current.glare) * 0.12;
      card.style.transform = `rotateX(${(-current.y * maxTilt).toFixed(2)}deg) rotateY(${(current.x * maxTilt).toFixed(2)}deg)`;
      card.style.setProperty("--gx", `${(50 + current.x * 50).toFixed(1)}%`);
      card.style.setProperty("--gy", `${(50 + current.y * 50).toFixed(1)}%`);
      card.style.setProperty("--glare", current.glare.toFixed(3));
      const settled = Math.abs(target.x - current.x) + Math.abs(target.y - current.y) + Math.abs(target.glare - current.glare) < 0.001;
      frame = settled ? 0 : requestAnimationFrame(render);
    };
    const kick = () => { if (!frame) frame = requestAnimationFrame(render); };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = el.getBoundingClientRect();
      target.x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
      target.y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      target.glare = 1;
      kick();
    };
    const onLeave = () => {
      target.x = 0;
      target.y = 0;
      target.glare = 0;
      kick();
    };

    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [maxTilt, reducedMotion]);

  return (
    <div ref={outer} className={styles.tiltOuter}>
      <div ref={inner} className={styles.tiltInner}>
        {children}
        <div className={styles.holo} aria-hidden="true" />
        <div className={styles.glare} aria-hidden="true" />
      </div>
    </div>
  );
}
