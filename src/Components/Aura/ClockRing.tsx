import { useState, type PointerEvent } from "react";
import { hourLabel } from "./chess";
import s from "./aura.module.css";

interface Hour { hour: number; games: number; winRate: number }

const R = 118;
const W = 26;
const C = 150;

/** Colour for a win rate: red below 45%, amber around 50%, green above 55%. */
function heat(winRate: number): string {
  const t = Math.max(0, Math.min(1, (winRate - 35) / 30));
  const hue = 0 + t * 140;
  return `hsl(${hue} 85% 58%)`;
}

function arc(i: number): string {
  const gap = 0.025;
  const a0 = ((i / 24) * Math.PI * 2) - Math.PI / 2 + gap;
  const a1 = (((i + 1) / 24) * Math.PI * 2) - Math.PI / 2 - gap;
  const p = (a: number, r: number) => `${(C + Math.cos(a) * r).toFixed(1)},${(C + Math.sin(a) * r).toFixed(1)}`;
  return `M${p(a0, R)} A${R},${R} 0 0 1 ${p(a1, R)}`;
}

/**
 * A 24-hour clock face. Each hour is coloured by your win rate (faint when you rarely play then).
 * Tap or drag round it to read any hour; it starts on your best one.
 */
export function ClockRing({ hours, best, min }: { hours: Hour[]; best: number; min: number }) {
  const [sel, setSel] = useState(best);
  const most = Math.max(...hours.map((h) => h.games));

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - (r.left + r.width / 2);
    const y = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(x, y) < r.width * 0.2) return;
    const angle = (Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2);
    const h = Math.floor((angle / (Math.PI * 2)) * 24) % 24;
    if (h !== sel) navigator.vibrate?.(5);
    setSel(h);
  };

  const cur = hours[sel];
  const enough = cur.games >= min;
  // A dot on the rim marks the chosen hour.
  const hand = ((sel + 0.5) / 24) * Math.PI * 2 - Math.PI / 2;

  return (
    <div style={{ position: "relative" }}>
      <svg className={s.clock} viewBox={`0 0 ${C * 2} ${C * 2}`} onPointerDown={pick} onPointerMove={(e) => e.buttons && pick(e)}
        role="img" aria-label={`Win rate by hour. Best ${hourLabel(best)}.`}>
        <circle cx={C} cy={C} r={R + W / 2 + 8} fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.08)" />
        {hours.map((h) => (
          <path key={h.hour} className={s.clockSeg} d={arc(h.hour)} fill="none" strokeLinecap="butt"
            stroke={h.games ? heat(h.winRate) : "rgba(255,255,255,0.06)"}
            strokeWidth={h.hour === sel ? W + 8 : W}
            opacity={!h.games ? 1 : h.games < min ? 0.22 : 0.35 + 0.65 * (h.games / most)} />
        ))}
        {[0, 6, 12, 18].map((h) => {
          const a = (h / 24) * Math.PI * 2 - Math.PI / 2;
          return <text key={h} x={C + Math.cos(a) * (R - 32)} y={C + Math.sin(a) * (R - 32) + 4} textAnchor="middle" fontSize="11" fill="#5d5d68">{hourLabel(h).replace(" ", "")}</text>;
        })}
        <circle cx={C + Math.cos(hand) * (R + W / 2 + 8)} cy={C + Math.sin(hand) * (R + W / 2 + 8)} r="5" fill="var(--accent)" style={{ filter: "drop-shadow(0 0 6px var(--accent))" }} />
      </svg>
      <div className={s.clockCenter}>
        <div className={s.clockBig}>{hourLabel(sel)}</div>
        <div className={s.clockSmall}>{enough ? `${cur.winRate}% won · ${cur.games} games` : cur.games ? `only ${cur.games} games` : "never played"}</div>
      </div>
    </div>
  );
}
