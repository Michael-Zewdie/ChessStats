import { useCallback, useEffect, useState } from "react";
import s from "./aura.module.css";

/** A hint shown until the visitor has done the thing once, then never again. */
export function useOnce(key: string): [boolean, () => void] {
  const storageKey = `chessstats:hint:${key}`;
  const [show, setShow] = useState(() => {
    try {
      return localStorage.getItem(storageKey) !== "1";
    } catch {
      return true;
    }
  });
  const done = useCallback(() => {
    setShow(false);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // ignore
    }
  }, [storageKey]);
  return [show, done];
}

const PIECES = ["♔", "♕", "♖", "♗", "♘", "♙"];

/** A little burst of chess pieces from a point on screen. */
export function burstPieces(x: number, y: number, count = 14): void {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  // Inside the page root, so the pieces take the current accent color.
  const host = document.querySelector(`.${s.aura}`) ?? document.body;
  for (let i = 0; i < count; i++) {
    const el = document.createElement("span");
    el.className = s.piece;
    el.textContent = PIECES[i % PIECES.length];
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 90 + Math.random() * 110;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    el.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    el.style.setProperty("--dy", `${Math.sin(angle) * dist}px`);
    el.style.setProperty("--rot", `${(Math.random() - 0.5) * 540}deg`);
    host.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
}

const KONAMI = ["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"];

/** Calls `onCode` when someone types ↑ ↑ ↓ ↓ ← → ← → B A. */
export function useKonami(onCode: () => void) {
  useEffect(() => {
    let pos = 0;
    const onKey = (e: KeyboardEvent) => {
      pos = e.key.toLowerCase() === KONAMI[pos].toLowerCase() ? pos + 1 : e.key === KONAMI[0] ? 1 : 0;
      if (pos === KONAMI.length) {
        pos = 0;
        onCode();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCode]);
}
