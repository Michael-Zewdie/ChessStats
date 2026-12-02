import { useEffect, useState } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { fmt } from "./theme";

/** Counts up from 0 to `value` when mounted (ease-out). Hovering replays it. */
export function CountUp({ value, duration = 1400, delay = 0 }: { value: number; duration?: number; delay?: number }) {
  const reducedMotion = useReducedMotion();
  const [shown, setShown] = useState(reducedMotion ? value : 0);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (reducedMotion) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now() + delay;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      setShown(Math.round(value * (1 - Math.pow(1 - t, 4))));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, delay, reducedMotion, run]);

  return (
    <span onPointerEnter={(e) => e.pointerType !== "touch" && setRun((r) => r + 1)} style={{ fontVariantNumeric: "tabular-nums" }}>
      {fmt(shown)}
    </span>
  );
}
