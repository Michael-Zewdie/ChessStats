import { useMemo, useState } from "react";
import { HudService, type OpponentContact } from "../../lib/services/HudService";
import { blip, buzz, fmt } from "./hudTheme";
import s from "./hud.module.css";

const C = 160;
const SWEEP_SECONDS = 4;

const threat = (c: OpponentContact) =>
  c.score < 0.4 ? { label: "HIGH", color: "#ff4d6d" } : c.score < 0.55 ? { label: "MEDIUM", color: "#ffb547" } : { label: "LOW", color: "#34f5a4" };

/**
 * Your most-played opponents as radar contacts. Distance from the centre is your score against
 * them: the closer a contact, the more they beat you. Tap one to lock on.
 */
export function Radar({ contacts }: { contacts: OpponentContact[] }) {
  const defaultTarget = contacts.find((c) => c.tags.includes("nemesis")) ?? contacts[0];
  const [locked, setLocked] = useState<string | null>(defaultTarget?.name ?? null);

  const blips = useMemo(() => {
    const maxGames = Math.max(1, ...contacts.map((c) => c.games));
    return contacts.map((c) => {
      const angle = HudService.bearing(c.name);
      const dist = 28 + c.score * 116;
      return {
        c,
        x: C + Math.cos(angle) * dist,
        y: C + Math.sin(angle) * dist,
        size: 3.5 + Math.sqrt(c.games / maxGames) * 6,
        // Ping when the sweep (which starts pointing right and turns clockwise) passes over it.
        delay: ((angle / (Math.PI * 2)) * SWEEP_SECONDS) % SWEEP_SECONDS,
      };
    });
  }, [contacts]);

  const target = contacts.find((c) => c.name === locked) ?? null;
  const t = target ? threat(target) : null;
  const lockedBlip = blips.find((b) => b.c.name === locked);

  const lock = (name: string) => {
    blip(1320, 0.08);
    buzz(12);
    setLocked(name);
  };

  return (
    <>
      <div className={s.panelHead}>
        <span className={s.panelTitle}>Threat radar</span>
        <span className={`${s.panelMeta} ${s.mono}`}>{contacts.length} CONTACTS</span>
      </div>
      <svg className={s.radar} viewBox="0 0 320 320" data-lock="RADAR">
        <defs>
          <linearGradient id="hud-sweep" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#22e1ff" stopOpacity="0" />
            <stop offset="100%" stopColor="#22e1ff" stopOpacity="0.45" />
          </linearGradient>
        </defs>
        {[40, 80, 120, 150].map((r) => (
          <circle key={r} cx={C} cy={C} r={r} fill="none" stroke="#22e1ff" strokeOpacity={r === 150 ? 0.45 : 0.16} strokeDasharray={r === 150 ? undefined : "2 4"} />
        ))}
        <line x1={C - 150} x2={C + 150} y1={C} y2={C} stroke="#22e1ff" strokeOpacity={0.15} />
        <line y1={C - 150} y2={C + 150} x1={C} x2={C} stroke="#22e1ff" strokeOpacity={0.15} />
        {Array.from({ length: 36 }, (_, i) => {
          const a = (i / 36) * Math.PI * 2;
          return <line key={i} x1={C + Math.cos(a) * 146} y1={C + Math.sin(a) * 146} x2={C + Math.cos(a) * 154} y2={C + Math.sin(a) * 154} stroke="#22e1ff" strokeOpacity={0.4} />;
        })}
        <text x={C + 4} y={C - 42} fontSize={8} fill="#33586a" className={s.mono}>THEY WIN</text>
        <text x={C + 4} y={C - 152} fontSize={8} fill="#33586a" className={s.mono}>YOU WIN</text>

        <g className={s.sweep}>
          <path d={`M ${C} ${C} L ${C + 150} ${C} A 150 150 0 0 0 ${C + 150 * Math.cos(-Math.PI / 4)} ${C + 150 * Math.sin(-Math.PI / 4)} Z`} fill="url(#hud-sweep)" />
          <line x1={C} y1={C} x2={C + 150} y2={C} stroke="#22e1ff" strokeWidth={1.5} />
        </g>

        {blips.map(({ c, x, y, size, delay }) => {
          const col = threat(c).color;
          return (
            <g key={c.name} className={s.blip} onClick={() => lock(c.name)} data-lock={`CONTACT ${c.name.toUpperCase()}`}>
              <circle cx={x} cy={y} r={18} fill="transparent" />
              <circle className={s.blipPing} cx={x} cy={y} r={size} fill="none" stroke={col} style={{ animationDelay: `${delay}s` }} />
              <circle cx={x} cy={y} r={size} fill={col} fillOpacity={0.85} />
              {c.tags.length > 0 && (
                <text x={x + size + 4} y={y + 3} fontSize={8} fill={col} letterSpacing="1" className={s.mono}>
                  {c.tags[0].toUpperCase()}
                </text>
              )}
            </g>
          );
        })}

        {lockedBlip && (
          <g pointerEvents="none" stroke="#fff" strokeWidth={1.5} fill="none">
            <path d={`M ${lockedBlip.x - 14} ${lockedBlip.y - 8} v -6 h 6 M ${lockedBlip.x + 8} ${lockedBlip.y - 14} h 6 v 6 M ${lockedBlip.x + 14} ${lockedBlip.y + 8} v 6 h -6 M ${lockedBlip.x - 8} ${lockedBlip.y + 14} h -6 v -6`} />
          </g>
        )}
        <circle cx={C} cy={C} r={4} fill="#22e1ff" />
      </svg>

      {target && t && (
        <div className={`${s.target} ${s.mono}`} aria-live="polite">
          <div>
            <div className={s.targetName}>{target.name}</div>
            <div style={{ marginTop: 4 }}>
              {target.tags.map((tag) => <span key={tag} className={s.tag} style={{ color: t.color }}>{tag}</span>)}
            </div>
          </div>
          <div className={s.threat} style={{ color: t.color }}>THREAT {t.label}</div>
          <div className={s.record}>
            ENGAGEMENTS <b>{fmt(target.games)}</b> · W <b>{target.wins}</b> · D <b>{target.draws}</b> · L <b>{target.losses}</b> · SCORE <b>{Math.round(target.score * 100)}%</b>
          </div>
          <div className={s.record}>
            LAST CONTACT <b>{target.lastPlayed.slice(0, 10)}</b> ·{" "}
            <a href={`https://www.chess.com/member/${encodeURIComponent(target.name)}`} target="_blank" rel="noopener noreferrer">PROFILE ↗</a>
          </div>
        </div>
      )}
    </>
  );
}
