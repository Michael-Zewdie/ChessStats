import { useEffect, useRef } from "react";
import { useReducedMotion } from "../../hooks/useReducedMotion";

interface BoardBackgroundProps {
  accent: string;
}

const KNIGHT_MOVES = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
const IDLE_MS = 2500;
const KNIGHT_HOP_MS = 520;

function hexToRgb(hex: string): [number, number, number] {
  const v = parseInt(hex.replace("#", ""), 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

/**
 * Full-screen chessboard that reacts to the pointer: squares near the cursor light up
 * and fade into a trail, a click sends a ripple across the board, and when the cursor
 * rests a ghost knight hops around in L-shapes.
 */
export function BoardBackground({ accent }: BoardBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const [r, g, b] = hexToRgb(accent);
    let size = 56;
    let cols = 0;
    let rows = 0;
    let energy = new Float32Array(0);
    let frame = 0;
    let lastMove = performance.now();
    let lastHop = 0;
    const knight = { c: 3, r: 3 };
    const ripples: { c: number; r: number; start: number }[] = [];

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      size = window.innerWidth < 640 ? 44 : 56;
      cols = Math.ceil(window.innerWidth / size) + 1;
      rows = Math.ceil(window.innerHeight / size) + 1;
      energy = new Float32Array(cols * rows);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      knight.c = Math.floor(cols / 2);
      knight.r = Math.floor(rows / 2);
    };

    const light = (c: number, row: number, amount: number) => {
      if (c < 0 || row < 0 || c >= cols || row >= rows) return;
      const i = row * cols + c;
      energy[i] = Math.min(1, Math.max(energy[i], amount));
    };

    const draw = (now: number) => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let row = 0; row < rows; row++) {
        for (let c = 0; c < cols; c++) {
          const x = c * size;
          const y = row * size;
          ctx.fillStyle = (c + row) % 2 === 0 ? "#0e1013" : "#0a0b0d";
          ctx.fillRect(x, y, size, size);
          const e = energy[row * cols + c];
          if (e > 0.01) {
            ctx.fillStyle = `rgba(${r},${g},${b},${e * 0.5})`;
            ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
          }
        }
      }
      if (now - lastMove > IDLE_MS) {
        ctx.font = `${Math.round(size * 0.62)}px system-ui, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = `rgba(${r},${g},${b},0.55)`;
        ctx.fillText("♞", knight.c * size + size / 2, knight.r * size + size / 2 + 2);
      }
    };

    const tick = (now: number) => {
      for (let i = 0; i < energy.length; i++) energy[i] *= 0.955;

      for (let k = ripples.length - 1; k >= 0; k--) {
        const ripple = ripples[k];
        const radius = (now - ripple.start) / 70;
        if (radius > Math.max(cols, rows)) { ripples.splice(k, 1); continue; }
        const fade = Math.max(0, 1 - radius / 14);
        for (let row = 0; row < rows; row++) {
          for (let c = 0; c < cols; c++) {
            const d = Math.hypot(c - ripple.c, row - ripple.r);
            if (Math.abs(d - radius) < 0.6) light(c, row, 0.8 * fade);
          }
        }
      }

      if (now - lastMove > IDLE_MS && now - lastHop > KNIGHT_HOP_MS) {
        lastHop = now;
        const options = KNIGHT_MOVES
          .map(([dc, dr]) => ({ c: knight.c + dc, r: knight.r + dr }))
          .filter((p) => p.c >= 1 && p.r >= 1 && p.c < cols - 1 && p.r < rows - 1);
        const next = options[Math.floor(Math.random() * options.length)];
        if (next) {
          knight.c = next.c;
          knight.r = next.r;
          light(knight.c, knight.r, 0.9);
        }
      }

      draw(now);
      frame = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      lastMove = performance.now();
      const pc = e.clientX / size;
      const pr = e.clientY / size;
      const reach = 2.4;
      for (let row = Math.floor(pr - reach); row <= pr + reach; row++) {
        for (let c = Math.floor(pc - reach); c <= pc + reach; c++) {
          const d = Math.hypot(c + 0.5 - pc, row + 0.5 - pr);
          if (d < reach) light(c, row, (1 - d / reach) * 0.9);
        }
      }
      knight.c = Math.min(cols - 2, Math.max(1, Math.floor(pc)));
      knight.r = Math.min(rows - 2, Math.max(1, Math.floor(pr)));
    };

    const onDown = (e: PointerEvent) => {
      ripples.push({ c: Math.floor(e.clientX / size), r: Math.floor(e.clientY / size), start: performance.now() });
    };

    resize();
    window.addEventListener("resize", resize);
    if (reducedMotion) {
      draw(0);
      return () => window.removeEventListener("resize", resize);
    }

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [accent, reducedMotion]);

  return <canvas ref={canvasRef} aria-hidden="true" style={{ position: "fixed", inset: 0, zIndex: 0, pointerEvents: "none" }} />;
}
