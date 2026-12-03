import { useEffect, useRef } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { blip, buzz, pad } from "./hudTheme";
import s from "./hud.module.css";

/**
 * Desktop: a targeting reticle replaces the cursor and locks brackets around anything marked
 * with data-lock. Touch screens: every tap sends out a ping (and a tiny vibration on Android).
 */
export function HudCursor() {
  const reticle = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const coords = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const fine = window.matchMedia?.("(hover: hover) and (pointer: fine)").matches;
    const root = document.documentElement;
    let frame = 0;
    const pos = { x: -100, y: -100 };
    const ringPos = { x: -100, y: -100 };
    let lockedEl: Element | null = null;

    const placeBox = () => {
      if (!box.current) return;
      if (!lockedEl || !document.contains(lockedEl)) {
        lockedEl = null;
        box.current.classList.remove(s.lockOn);
        return;
      }
      const r = lockedEl.getBoundingClientRect();
      box.current.style.transform = `translate(${r.left}px, ${r.top}px)`;
      box.current.style.width = `${r.width}px`;
      box.current.style.height = `${r.height}px`;
      box.current.classList.add(s.lockOn);
    };

    const tick = () => {
      ringPos.x += (pos.x - ringPos.x) * (reducedMotion ? 1 : 0.22);
      ringPos.y += (pos.y - ringPos.y) * (reducedMotion ? 1 : 0.22);
      if (reticle.current) reticle.current.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
      if (ring.current) ring.current.style.transform = `translate(${ringPos.x - pos.x}px, ${ringPos.y - pos.y}px)`;
      placeBox();
      frame = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pos.x = e.clientX;
      pos.y = e.clientY;
      if (coords.current) coords.current.textContent = `X ${pad(e.clientX)}  Y ${pad(e.clientY)}`;
      const target = (e.target as Element | null)?.closest?.("[data-lock]") ?? null;
      if (target !== lockedEl) {
        lockedEl = target;
        if (target) {
          blip(1500, 0.03);
          if (label.current) label.current.textContent = `LOCK // ${target.getAttribute("data-lock")}`;
        }
      }
      if (ring.current) ring.current.style.opacity = lockedEl ? "0" : "0.75";
    };

    const onDown = (e: PointerEvent) => {
      if (e.pointerType === "mouse") return;
      const ping = document.createElement("div");
      ping.className = s.touchPing;
      ping.style.left = `${e.clientX}px`;
      ping.style.top = `${e.clientY}px`;
      document.body.appendChild(ping);
      setTimeout(() => ping.remove(), 750);
      buzz(6);
    };

    window.addEventListener("pointerdown", onDown, { passive: true });
    if (fine) {
      root.classList.add(s.fineCursor);
      window.addEventListener("pointermove", onMove, { passive: true });
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      root.classList.remove(s.fineCursor);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [reducedMotion]);

  return (
    <>
      <div ref={box} className={s.lockBox} aria-hidden="true">
        <i /><i /><i /><i />
        <span ref={label} className={`${s.lockLabel} ${s.mono}`} />
      </div>
      <div ref={reticle} className={s.reticle} aria-hidden="true">
        <div ref={ring} className={s.reticleRing} />
        <div className={s.reticleDot} />
        <div ref={coords} className={`${s.reticleCoords} ${s.mono}`} />
      </div>
    </>
  );
}
