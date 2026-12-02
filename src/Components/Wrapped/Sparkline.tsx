import { useId, useMemo, useState, type PointerEvent } from "react";
import { fmt, shortDate } from "./theme";

interface SparklineProps {
  series: { date: string; rating: number }[];
  year: number;
  accent: string;
  width: number;
  height: number;
  /** Draw the line in, and let the cursor scrub along it. */
  interactive?: boolean;
  strokeWidth?: number;
  className?: string;
  /** Tooltip class; defaults to the story's global "spark-tip". */
  tipClassName?: string;
  /** Draw a "Peak 1,970" label into the SVG at this font size (so it survives image export). */
  peakLabelSize?: number;
}

/** Rating over the year, positioned by date so quiet months show as flat stretches. */
export function Sparkline({
  series, year, accent, width, height, interactive = false, strokeWidth = 3, className, tipClassName = "spark-tip", peakLabelSize,
}: SparklineProps) {
  const gradientId = useId();
  const [hover, setHover] = useState<number | null>(null);

  const geometry = useMemo(() => {
    if (series.length === 0) return null;
    const start = Date.UTC(year, 0, 1);
    const span = Date.UTC(year + 1, 0, 1) - start;
    const ratings = series.map((p) => p.rating);
    const min = Math.min(...ratings);
    const max = Math.max(...ratings);
    const pad = Math.max(10, (max - min) * 0.12);
    const pady = strokeWidth * 2 + 6;
    const points = series.map((p) => ({
      x: ((Date.parse(`${p.date}T12:00:00Z`) - start) / span) * width,
      y: pady + (1 - (p.rating - (min - pad)) / (max - min + 2 * pad)) * (height - 2 * pady),
      ...p,
    }));
    const line = points.map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ");
    const area = `${line} L${points[points.length - 1].x.toFixed(1)},${height} L${points[0].x.toFixed(1)},${height} Z`;
    const peak = points.reduce((best, p) => (p.rating > best.rating ? p : best), points[0]);
    return { points, line, area, peak };
  }, [series, year, width, height, strokeWidth]);

  if (!geometry) return null;
  const { points, line, area, peak } = geometry;

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * width;
    let nearest = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].x - x) < Math.abs(points[nearest].x - x)) nearest = i;
    }
    setHover(nearest);
  };

  const active = hover !== null ? points[hover] : null;

  return (
    <div className={className} style={{ position: "relative", width: "100%" }}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        style={{ display: "block", overflow: "visible", touchAction: interactive ? "pan-y" : undefined }}
        onPointerMove={interactive ? onMove : undefined}
        onPointerDown={interactive ? onMove : undefined}
        onPointerLeave={interactive ? () => setHover(null) : undefined}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill={`url(#${gradientId})`} className={interactive ? "spark-area-in" : undefined} />
        <path
          d={line}
          fill="none"
          stroke={accent}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
          pathLength={1}
          className={interactive ? "spark-draw" : undefined}
        />
        <circle cx={peak.x} cy={peak.y} r={strokeWidth * 1.8} fill={accent} />
        {interactive && <circle cx={peak.x} cy={peak.y} r={strokeWidth * 1.8} fill="none" stroke={accent} className="spark-pulse" />}
        {peakLabelSize && !active && (
          <text
            x={peak.x}
            y={peak.y - strokeWidth * 1.8 - peakLabelSize * 0.6}
            textAnchor={peak.x > width - peakLabelSize * 4 ? "end" : peak.x < peakLabelSize * 4 ? "start" : "middle"}
            fontSize={peakLabelSize}
            fontWeight={700}
            fill="#f4f4f5"
          >
            Peak {fmt(peak.rating)}
          </text>
        )}
        {active && (
          <g pointerEvents="none">
            <line x1={active.x} x2={active.x} y1={0} y2={height} stroke="rgba(255,255,255,0.35)" strokeDasharray="4 4" />
            <circle cx={active.x} cy={active.y} r={strokeWidth * 2.2} fill="#0a0a0a" stroke="#fff" strokeWidth={2} />
          </g>
        )}
      </svg>
      {interactive && (active || !peakLabelSize) && (
        <div
          className={tipClassName}
          style={{
            left: `${((active ?? peak).x / width) * 100}%`,
            top: `${((active ?? peak).y / height) * 100}%`,
          }}
        >
          <strong>{fmt((active ?? peak).rating)}</strong> {active ? shortDate(active.date) : "peak"}
        </div>
      )}
    </div>
  );
}
