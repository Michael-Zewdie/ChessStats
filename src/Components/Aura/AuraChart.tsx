import { useMemo, useState, type PointerEvent } from "react";
import { Hint, Segment } from "./parts";
import { useOnce } from "./auraUtils";
import s from "./aura.module.css";

const W = 340;
const H = 150;
const DAY = 86_400_000;
type Range = "3M" | "1Y" | "ALL";
const RANGE_DAYS: Record<Range, number> = { "3M": 92, "1Y": 365, ALL: Infinity };

const month = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const day = (t: number) => new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

const MAX_POINTS = 80;

/** Keeps the last rating of each equal slice of time, so a long history reads as a trend, not noise. */
function thin(pts: { t: number; rating: number }[]) {
  if (pts.length <= MAX_POINTS) return pts;
  const t0 = pts[0].t;
  const size = (pts[pts.length - 1].t - t0) / MAX_POINTS;
  const out: typeof pts = [];
  for (const p of pts) {
    const slot = Math.floor((p.t - t0) / size);
    if (out.length && Math.floor((out[out.length - 1].t - t0) / size) === slot) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}

/** Rating over time. Drag along it to read any day; the bubble follows your finger. */
export function AuraChart({ series, accent }: { series: { t: number; rating: number }[]; accent: string }) {
  const [range, setRange] = useState<Range>("1Y");
  const [hover, setHover] = useState<number | null>(null);
  const [showHint, hintDone] = useOnce("chart-drag");

  const view = useMemo(() => {
    const last = series[series.length - 1].t;
    let pts = series.filter((p) => p.t >= last - RANGE_DAYS[range] * DAY);
    if (pts.length < 2) pts = series.slice(-2);
    pts = thin(pts);
    const t0 = pts[0].t;
    const t1 = Math.max(pts[pts.length - 1].t, t0 + DAY);
    const lo = Math.min(...pts.map((p) => p.rating));
    const hi = Math.max(...pts.map((p) => p.rating));
    const pad = Math.max(15, (hi - lo) * 0.15);
    const x = (t: number) => ((t - t0) / (t1 - t0)) * W;
    const y = (r: number) => 10 + (1 - (r - (lo - pad)) / (hi - lo + 2 * pad)) * (H - 20);
    const xy = pts.map((p) => ({ ...p, x: x(p.t), y: y(p.rating) }));
    const line = xy.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const area = `${line} L${W},${H} L0,${H} Z`;
    return { xy, line, area, t0, t1 };
  }, [series, range]);

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0;
    for (let i = 1; i < view.xy.length; i++) if (Math.abs(view.xy[i].x - px) < Math.abs(view.xy[best].x - px)) best = i;
    setHover(best);
    if (showHint) hintDone();
  };

  const p = hover !== null ? view.xy[hover] : null;
  const first = view.xy[0];
  const last = view.xy[view.xy.length - 1];
  const change = last.rating - first.rating;

  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <div>
          <div className={s.cardTitle}>Rating over time</div>
          <div className={s.cardNote}>
            <span className={change >= 0 ? s.up : s.down}>{change >= 0 ? "▲" : "▼"} {Math.abs(change).toLocaleString("en-US")}</span> in this view
          </div>
        </div>
        <Segment small label="Time range" value={range} onChange={(v) => { setRange(v); setHover(null); }}
          options={[{ value: "3M", label: "3M" }, { value: "1Y", label: "1Y" }, { value: "ALL", label: "All" }]} />
      </div>
      <div className={s.chart}>
        {p && (
          <div className={s.chartTip} style={{ left: `${Math.min(88, Math.max(12, (p.x / W) * 100))}%`, top: `${(p.y / H) * 100}%` }}>
            <b className={s.num}>{p.rating.toLocaleString("en-US")}</b>
            <span>{day(p.t)}</span>
          </div>
        )}
        <svg viewBox={`0 0 ${W} ${H}`} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}
          role="img" aria-label={`Rating from ${first.rating} to ${last.rating}`}>
          <defs>
            <linearGradient id="aura-area" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </linearGradient>
          </defs>
          <g key={range}>
            <path d={view.area} fill="url(#aura-area)" />
            <path className={s.chartLine} d={view.line} fill="none" stroke={accent} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" />
          </g>
          {p ? (
            <g pointerEvents="none">
              <line x1={p.x} x2={p.x} y1={0} y2={H} stroke="rgba(255,255,255,0.25)" />
              <circle cx={p.x} cy={p.y} r={6} fill="#050507" stroke="#fff" strokeWidth={2.5} />
            </g>
          ) : (
            <circle cx={last.x} cy={last.y} r={4.5} fill={accent} />
          )}
        </svg>
        <div className={s.axis}>
          <span>{month(view.t0)}</span>
          <span>{month((view.t0 + view.t1) / 2)}</span>
          <span>{month(view.t1)}</span>
        </div>
      </div>
      {showHint && <div style={{ marginTop: 12 }}><Hint>Drag across the line</Hint></div>}
    </section>
  );
}
