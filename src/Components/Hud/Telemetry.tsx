import { useMemo, useState, type PointerEvent } from "react";
import type { ClassReadout } from "../../lib/services/HudService";
import { CLASS_COLOR, blip, fmt } from "./hudTheme";
import s from "./hud.module.css";

const SIZES = {
  wide: { W: 600, H: 230, PAD: { l: 44, r: 12, t: 14, b: 26 }, maxTicks: 13 },
  compact: { W: 340, H: 210, PAD: { l: 36, r: 8, t: 12, b: 24 }, maxTicks: 6 },
};
const DAY = 86_400_000;
const RANGES = [
  { key: "90D", days: 90 },
  { key: "1Y", days: 365 },
  { key: "ALL", days: Infinity },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];

const dayLabel = (t: number) => new Date(t).toISOString().slice(0, 10);

/** Rating over time for one time control, with a crosshair you can drag along the line. */
export function Telemetry({ readout, compact = false }: { readout: ClassReadout; compact?: boolean }) {
  const { W, H, PAD, maxTicks } = SIZES[compact ? "compact" : "wide"];
  const [range, setRange] = useState<RangeKey>("ALL");
  const [hover, setHover] = useState<number | null>(null);
  const color = CLASS_COLOR[readout.key];

  const view = useMemo(() => {
    const all = readout.series;
    const last = all[all.length - 1]?.t ?? Date.now();
    const days = RANGES.find((r) => r.key === range)!.days;
    let pts = all.filter((p) => p.t >= last - days * DAY);
    if (pts.length < 2) pts = all.slice(-2);
    const t0 = pts[0].t;
    const t1 = Math.max(pts[pts.length - 1].t, t0 + DAY);
    const ratings = pts.map((p) => p.rating);
    const lo = Math.min(...ratings);
    const hi = Math.max(...ratings);
    // Round gridlines: the smallest "nice" step giving at most 5 lines.
    const span = Math.max(40, (hi - lo) * 1.2);
    const step = [10, 25, 50, 100, 200, 250, 500, 1000].find((st) => span / st <= 4) ?? 1000;
    const min = Math.floor((lo - (span - (hi - lo)) / 2) / step) * step;
    const max = Math.ceil((hi + (span - (hi - lo)) / 2) / step) * step;
    const x = (t: number) => PAD.l + ((t - t0) / (t1 - t0)) * (W - PAD.l - PAD.r);
    const y = (r: number) => PAD.t + (1 - (r - min) / (max - min)) * (H - PAD.t - PAD.b);
    const xy = pts.map((p) => ({ ...p, x: x(p.t), y: y(p.rating) }));
    const line = xy.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const area = `${line} L${xy[xy.length - 1].x.toFixed(1)},${H - PAD.b} L${xy[0].x.toFixed(1)},${H - PAD.b} Z`;
    const yTicks = Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step);
    const spanDays = (t1 - t0) / DAY;
    const xTicks: { t: number; label: string }[] = [];
    const d = new Date(t0);
    let cursor = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
    const months = spanDays / 30.4;
    const stepMonths = months / maxTicks > 6 ? 12 : months / maxTicks > 2 ? 3 : months / maxTicks > 1 ? 2 : 1;
    while (cursor <= t1) {
      const c = new Date(cursor);
      if (c.getUTCMonth() % stepMonths === 0) {
        xTicks.push({ t: cursor, label: stepMonths === 12 ? String(c.getUTCFullYear()) : c.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase() });
      }
      cursor = Date.UTC(c.getUTCFullYear(), c.getUTCMonth() + stepMonths, 1);
    }
    return { xy, line, area, yTicks, xTicks: xTicks.slice(0, maxTicks + 1), x, y };
  }, [readout, range, W, H, PAD, maxTicks]);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    let best = 0;
    for (let i = 1; i < view.xy.length; i++) if (Math.abs(view.xy[i].x - px) < Math.abs(view.xy[best].x - px)) best = i;
    if (best !== hover) setHover(best);
  };

  const point = view.xy[hover ?? view.xy.length - 1];
  const first = view.xy[0];
  const change = point.rating - first.rating;

  return (
    <>
      <div className={s.panelHead}>
        <span className={s.panelTitle}>Rating telemetry</span>
        <div className={s.ranges}>
          {RANGES.map((r) => (
            <button
              key={r.key}
              className={`${s.chipBtn} ${range === r.key ? s.chipOn : ""}`}
              onClick={() => { blip(760); setRange(r.key); setHover(null); }}
              data-lock={`RANGE ${r.key}`}
            >
              {r.key}
            </button>
          ))}
        </div>
      </div>
      <div className={s.chart} data-lock="TELEMETRY">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setHover(null)}
          role="img"
          aria-label={`${readout.key} rating from ${first.rating} to ${view.xy[view.xy.length - 1].rating}`}
        >
          <defs>
            <linearGradient id={`hud-area-${readout.key}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
            <filter id="hud-line-glow" x="-5%" y="-20%" width="110%" height="140%">
              <feGaussianBlur stdDeviation="3" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          {view.yTicks.map((v) => (
            <g key={v}>
              <line x1={PAD.l} x2={W - PAD.r} y1={view.y(v)} y2={view.y(v)} stroke="#22e1ff" strokeOpacity={0.1} />
              <text x={PAD.l - 8} y={view.y(v) + 4} textAnchor="end" fontSize={10} fill="#6c9fb2" className={s.mono}>{Math.round(v)}</text>
            </g>
          ))}
          {view.xTicks.map((tick) => (
            <g key={tick.t}>
              <line x1={view.x(tick.t)} x2={view.x(tick.t)} y1={PAD.t} y2={H - PAD.b} stroke="#22e1ff" strokeOpacity={0.06} />
              <text x={view.x(tick.t)} y={H - 8} textAnchor="middle" fontSize={9} fill="#5b8ea3" className={s.mono}>{tick.label}</text>
            </g>
          ))}
          <g key={`${readout.key}-${range}`}>
            <path className={s.chartArea} d={view.area} fill={`url(#hud-area-${readout.key})`} />
            <path className={s.chartLine} d={view.line} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" filter="url(#hud-line-glow)" />
          </g>
          <circle cx={point.x} cy={point.y} r={5} fill="#020910" stroke={color} strokeWidth={2} />
          {hover !== null && (
            <g pointerEvents="none">
              <line x1={point.x} x2={point.x} y1={PAD.t} y2={H - PAD.b} stroke={color} strokeOpacity={0.6} strokeDasharray="3 3" />
              <line x1={PAD.l} x2={W - PAD.r} y1={point.y} y2={point.y} stroke={color} strokeOpacity={0.3} strokeDasharray="3 3" />
              <circle cx={point.x} cy={point.y} r={12} fill="none" stroke={color} strokeOpacity={0.5} />
            </g>
          )}
        </svg>
        <div className={`${s.readout} ${s.mono}`}>
          <span><b className={s.readoutBig}>{fmt(point.rating)}</b></span>
          <span>DATE <b>{dayLabel(point.t)}</b></span>
          <span>Δ RANGE <b style={{ color: change >= 0 ? "#34f5a4" : "#ff4d6d" }}>{change >= 0 ? "+" : ""}{fmt(change)}</b></span>
          <span>GAMES <b>{fmt(readout.games)}</b></span>
        </div>
      </div>
    </>
  );
}
