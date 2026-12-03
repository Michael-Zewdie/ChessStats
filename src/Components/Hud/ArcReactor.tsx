import type { CSSProperties } from "react";
import type { ClassReadout, TimeClass } from "../../lib/services/HudService";
import { CLASS_COLOR, RATING_SCALE, blip, buzz, fmt } from "./hudTheme";
import s from "./hud.module.css";

interface ArcReactorProps {
  classes: ClassReadout[];
  active: ClassReadout;
  onSelect: (key: TimeClass) => void;
}

const C = 200;
const RADII = [158, 132, 106, 80];
/** Concentric rings, one per time control, filled to the current rating with a tick at the peak. */
export function ArcReactor({ classes, active, onSelect }: ArcReactorProps) {
  // Full ring = 3000, or the player's best rounded up to the next 500 for players above that.
  const scale = Math.max(RATING_SCALE, Math.ceil(Math.max(...classes.map((c) => c.best)) / 500) * 500);
  const share = (rating: number) => Math.max(0.02, Math.min(1, rating / scale));
  const select = (key: TimeClass) => {
    if (key === active.key) return;
    blip(1040);
    buzz(10);
    onSelect(key);
  };
  const delta = active.current - active.best;
  const color = CLASS_COLOR[active.key];

  return (
    <div className={s.reactorWrap} data-lock="REACTOR">
      <svg className={s.reactor} viewBox="0 0 400 400" role="img" aria-label={`Ratings. ${active.key} ${active.current}`}>
        <defs>
          <radialGradient id="hud-core">
            <stop offset="0%" stopColor={color} stopOpacity="0.55" />
            <stop offset="60%" stopColor={color} stopOpacity="0.12" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </radialGradient>
          <filter id="hud-glow" x="-30%" y="-30%" width="160%" height="160%">
            <feGaussianBlur stdDeviation="4" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        {/* Decorative outer rings */}
        <g className={s.spinSlow} opacity={0.6}>
          {Array.from({ length: 72 }, (_, i) => {
            const a = (i / 72) * Math.PI * 2;
            const long = i % 6 === 0;
            const r1 = long ? 182 : 186;
            return (
              <line key={i} x1={C + Math.cos(a) * r1} y1={C + Math.sin(a) * r1} x2={C + Math.cos(a) * 192} y2={C + Math.sin(a) * 192}
                stroke="#22e1ff" strokeWidth={long ? 2 : 1} opacity={long ? 0.9 : 0.4} />
            );
          })}
        </g>
        <circle className={s.spinRev} cx={C} cy={C} r={174} fill="none" stroke="#22e1ff" strokeOpacity={0.35} strokeWidth={1} strokeDasharray="2 6 18 6" />
        <g className={s.spinFast} opacity={0.5}>
          <path d={`M ${C} ${C - 168} A 168 168 0 0 1 ${C + 168} ${C}`} fill="none" stroke="#22e1ff" strokeWidth={1.5} strokeDasharray="1 5" />
        </g>

        {/* One ring per time control */}
        {classes.map((cls, i) => {
          const r = RADII[i] ?? 60;
          const on = cls.key === active.key;
          const col = CLASS_COLOR[cls.key];
          const peakAngle = share(cls.best) * Math.PI * 2 - Math.PI / 2;
          return (
            <g key={cls.key} style={{ "--i": i } as CSSProperties}>
              <circle cx={C} cy={C} r={r} fill="none" stroke={col} strokeOpacity={0.12} strokeWidth={on ? 16 : 12} />
              <circle
                className={s.ringArc}
                cx={C} cy={C} r={r}
                stroke={col}
                strokeWidth={on ? 16 : 10}
                opacity={on ? 1 : 0.55}
                pathLength={100}
                strokeDasharray={`${share(cls.current) * 100} 100`}
                transform={`rotate(-90 ${C} ${C})`}
                filter={on ? "url(#hud-glow)" : undefined}
              />
              <line
                x1={C + Math.cos(peakAngle) * (r - 11)} y1={C + Math.sin(peakAngle) * (r - 11)}
                x2={C + Math.cos(peakAngle) * (r + 11)} y2={C + Math.sin(peakAngle) * (r + 11)}
                stroke="#ffb547" strokeWidth={2.5}
              />
              <circle className={s.ringHit} cx={C} cy={C} r={r} strokeWidth={24} onClick={() => select(cls.key)}>
                <title>{`${cls.key} ${cls.current}`}</title>
              </circle>
            </g>
          );
        })}

        {/* Core */}
        <circle className={s.core} cx={C} cy={C} r={64} fill="url(#hud-core)" />
        <circle cx={C} cy={C} r={58} fill="rgba(2,12,20,0.85)" stroke={color} strokeOpacity={0.6} />
        <text x={C} y={C - 22} textAnchor="middle" fontSize={11} letterSpacing="3" fill={color} className={s.mono}>
          {active.key.toUpperCase()}
        </text>
        <text x={C} y={C + 12} textAnchor="middle" fontSize={34} fontWeight={700} fill="#fff" className={s.mono} filter="url(#hud-glow)">
          {fmt(active.current)}
        </text>
        <text x={C} y={C + 32} textAnchor="middle" fontSize={10} letterSpacing="1.5" fill={delta >= 0 ? "#34f5a4" : "#6c9fb2"} className={s.mono}>
          {delta >= 0 ? "AT PEAK" : `PEAK ${fmt(active.best)}`}
        </text>
      </svg>

      <div className={s.classChips} role="tablist" aria-label="Time control">
        {classes.map((cls) => (
          <button
            key={cls.key}
            role="tab"
            aria-selected={cls.key === active.key}
            className={`${s.classChip} ${cls.key === active.key ? s.classChipOn : ""}`}
            style={{ "--chip": CLASS_COLOR[cls.key] } as CSSProperties}
            onClick={() => select(cls.key)}
            data-lock={cls.key.toUpperCase()}
          >
            {cls.key} <b className={s.mono}>{fmt(cls.current)}</b>
          </button>
        ))}
      </div>
    </div>
  );
}
