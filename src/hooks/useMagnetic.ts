import { useEffect, type RefObject } from "react";

/**
 * Pulls an element slightly toward a nearby mouse cursor and lets it spring back.
 * Reads `ref.current` on every move, so it keeps working if the element is re-created.
 */
export function useMagnetic(ref: RefObject<HTMLElement | null>, strength = 0.3, reach = 60) {
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    let moved: HTMLElement | null = null;
    const onMove = (e: PointerEvent) => {
      const el = ref.current;
      if (!el || e.pointerType === "touch") return;
      moved = el;
      const rect = el.getBoundingClientRect();
      const near =
        e.clientX > rect.left - reach && e.clientX < rect.right + reach &&
        e.clientY > rect.top - reach && e.clientY < rect.bottom + reach;
      // Measure from the resting position, not the already-shifted one.
      const shift = el.dataset.shift ? el.dataset.shift.split(",").map(Number) : [0, 0];
      const cx = rect.left - shift[0] + rect.width / 2;
      const cy = rect.top - shift[1] + rect.height / 2;
      const dx = near ? (e.clientX - cx) * strength : 0;
      const dy = near ? (e.clientY - cy) * strength : 0;
      el.dataset.shift = `${dx},${dy}`;
      el.style.transform = near ? `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)` : "";
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (moved) moved.style.transform = "";
    };
  }, [ref, strength, reach]);
}
