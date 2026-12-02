// Charts for the Wrapped card. Sized in card pixels (the card is 1080 px wide and scaled for preview).
// With `interactive`, hovering reveals details; without it they render as a still image for export.

import { useState } from "react";
import type { HeadToHead } from "../../lib/services/WrappedService";
import type { WinChain } from "../../lib/services/WinChainService";
import { GM_GOLD, MONTHS, fmt, shortDate } from "./theme";
import styles from "./Wrapped.module.css";

const FULL_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WIN = "#34d399";
const DRAW = "#71717a";
const LOSS = "#f87171";

/** Wins, draws and losses as a ring with the win rate in the middle. */
export function RecordRing({ wins, draws, losses, interactive, size = 220, thickness = 26 }: {
  wins: number; draws: number; losses: number; interactive?: boolean; size?: number; thickness?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const total = Math.max(1, wins + draws + losses);
  const segments = [
    { value: wins, color: WIN, label: "wins" },
    { value: draws, color: DRAW, label: "draws" },
    { value: losses, color: LOSS, label: "losses" },
  ];
  const c = size / 2;
  const r = c - thickness / 2 - 8;
  let offset = 0;

  return (
    <div className={styles.ring} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size}>
        <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth={thickness} />
        {segments.map((seg, i) => {
          const pct = (seg.value / total) * 100;
          const gap = pct > 1.5 ? 0.9 : 0;
          const dash = Math.max(0, pct - gap);
          const el = (
            <circle
              key={seg.label}
              cx={c}
              cy={c}
              r={r}
              fill="none"
              stroke={seg.color}
              strokeWidth={active === i ? thickness + 10 : thickness}
              pathLength={100}
              strokeDasharray={`${dash} ${100 - dash}`}
              strokeDashoffset={-(offset + gap / 2)}
              transform={`rotate(-90 ${c} ${c})`}
              style={{ transition: "stroke-width 0.2s ease", opacity: active === null || active === i ? 1 : 0.35, cursor: interactive ? "pointer" : undefined }}
              onPointerEnter={interactive ? () => setActive(i) : undefined}
              onPointerLeave={interactive ? () => setActive(null) : undefined}
            />
          );
          offset += pct;
          return el;
        })}
      </svg>
      <div className={styles.ringCenter}>
        <div className={styles.ringBig}>{active === null ? `${Math.round((wins / total) * 100)}%` : fmt(segments[active].value)}</div>
        <div className={styles.ringSmall}>{active === null ? "win rate" : segments[active].label}</div>
      </div>
    </div>
  );
}

/** Games per month as bars; hovering a month shows its count in the header. */
export function ActivityBars({ counts, total, interactive }: { counts: number[]; total: number; interactive?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...counts);
  const top = counts.indexOf(max);
  return (
    <div className={styles.activity}>
      <div className={styles.statBig}>{fmt(active === null ? total : counts[active])}</div>
      <div className={styles.statSmall}>{active === null ? "games played" : `games in ${FULL_MONTHS[active]}`}</div>
      <div className={styles.bars} onPointerLeave={interactive ? () => setActive(null) : undefined}>
        {counts.map((count, i) => (
          <div
            key={i}
            className={styles.barCol}
            onPointerEnter={interactive ? () => setActive(i) : undefined}
          >
            <div
              className={`${styles.bar} ${i === top ? styles.barTop : ""} ${active === i ? styles.barActive : ""}`}
              style={{ height: `${Math.max(2, (count / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div className={styles.barMonths}>{MONTHS.map((m, i) => <span key={i}>{m[0]}</span>)}</div>
    </div>
  );
}

/** One of your people: their avatar, role, name and your record against them. */
export function PersonBadge({ role, record, avatar, accent }: { role: string; record: HeadToHead | null; avatar?: string; accent: string }) {
  const total = record ? Math.max(1, record.wins + record.draws + record.losses) : 1;
  return (
    <div className={styles.person}>
      <div className={styles.personAvatar} style={{ borderColor: accent }}>
        {avatar ? <img src={avatar} alt="" crossOrigin="anonymous" /> : <span>{record?.opponent.charAt(0).toUpperCase() ?? "?"}</span>}
      </div>
      <div className={styles.personText}>
        <div className={styles.personRole}>{role}</div>
        <div className={styles.personName}>{record?.opponent ?? "Nobody yet"}</div>
        {record && (
          <>
            <div className={styles.h2h}>
              <span style={{ width: `${(record.wins / total) * 100}%`, background: WIN }} />
              <span style={{ width: `${(record.draws / total) * 100}%`, background: DRAW }} />
              <span style={{ width: `${(record.losses / total) * 100}%`, background: LOSS }} />
            </div>
            <div className={styles.h2hText}>{record.wins}W · {record.draws}D · {record.losses}L</div>
          </>
        )}
      </div>
    </div>
  );
}

type ClimbNode =
  | { kind: "you" | "step" | "gm"; name: string; rating: number; detail?: string }
  | { kind: "gap"; hidden: number; rating: number };

/** The win chain as a climb: dots rise with each opponent's rating, ending at the GM. */
export function ClimbChart({ chain, username, interactive, width = 912, height = 140 }: {
  chain: WinChain; username: string; interactive?: boolean; width?: number; height?: number;
}) {
  const [active, setActive] = useState<number | null>(null);
  const links = chain.links;
  let nodes: ClimbNode[] = [
    { kind: "you", name: username, rating: links[0]?.winnerRating ?? 0 },
    ...links.map((l, i): ClimbNode => ({
      kind: chain.reachedGM && i === links.length - 1 ? "gm" : "step",
      name: l.loser,
      rating: l.loserRating,
      detail: `beaten by ${l.winner} · ${l.timeClass} · ${shortDate(l.date)}`,
    })),
  ];
  if (nodes.length > 7) {
    const tail = nodes.slice(-4);
    nodes = [nodes[0], nodes[1], { kind: "gap", hidden: nodes.length - 6, rating: (nodes[1].rating + tail[0].rating) / 2 }, ...tail];
  }

  const ratings = nodes.map((n) => n.rating);
  const min = Math.min(...ratings);
  const max = Math.max(...ratings);
  const padX = 70;
  const top = 28;
  const bottom = height - 52;
  const pts = nodes.map((n, i) => ({
    x: padX + (i * (width - 2 * padX)) / Math.max(1, nodes.length - 1),
    y: max === min ? (top + bottom) / 2 : bottom - ((n.rating - min) / (max - min)) * (bottom - top),
  }));
  const trim = (s: string) => (s.length > 12 ? `${s.slice(0, 11)}…` : s);
  const hovered = active !== null ? nodes[active] : null;

  return (
    <div className={styles.climb}>
      <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{ overflow: "visible" }}>
        <polyline points={pts.map((p) => `${p.x},${p.y}`).join(" ")} fill="none" stroke="var(--accent)" strokeWidth={4} strokeLinejoin="round" opacity={0.8} />
        {nodes.map((n, i) => {
          const p = pts[i];
          if (n.kind === "gap") {
            return <text key={i} x={p.x} y={p.y + 8} textAnchor="middle" fontSize={26} fill="#a1a1aa">+{n.hidden}</text>;
          }
          const r = n.kind === "gm" ? 18 : n.kind === "you" ? 15 : 11;
          const fill = n.kind === "gm" ? GM_GOLD : n.kind === "you" ? "var(--accent)" : "#e4e4e7";
          return (
            <g
              key={i}
              onPointerEnter={interactive ? () => setActive(i) : undefined}
              onPointerLeave={interactive ? () => setActive(null) : undefined}
              style={{ cursor: interactive ? "pointer" : undefined }}
            >
              <circle cx={p.x} cy={p.y} r={30} fill="transparent" />
              {n.kind === "gm" && <circle cx={p.x} cy={p.y} r={34} fill={GM_GOLD} opacity={0.18} />}
              <circle cx={p.x} cy={p.y} r={active === i ? r + 6 : r} fill={fill} stroke="#09090b" strokeWidth={4} style={{ transition: "r 0.2s ease" }} />
              {(() => {
                const first = i === 0;
                const last = i === nodes.length - 1;
                // Long chains name only you and the GM; the steps between show their rating.
                if (!first && !last && nodes.length > 5) {
                  return <text x={p.x} y={p.y - 24} textAnchor="middle" fontSize={19} fill="#a1a1aa">{fmt(n.rating)}</text>;
                }
                return (
                  <text
                    x={first ? p.x - 30 : last ? p.x + 34 : p.x}
                    y={bottom + 42}
                    textAnchor={first ? "start" : last ? "end" : "middle"}
                    fontSize={21}
                    fontWeight={n.kind === "step" ? 500 : 700}
                    fill={n.kind === "gm" ? GM_GOLD : n.kind === "you" ? "#f4f4f5" : "#a1a1aa"}
                  >
                    {n.kind === "gm" ? `GM ${trim(n.name)}` : trim(n.name)}
                  </text>
                );
              })()}
            </g>
          );
        })}
      </svg>
      {hovered && hovered.kind !== "gap" && active !== null && (
        <div className={styles.climbTip} style={{ left: `${(pts[active].x / width) * 100}%`, top: pts[active].y }}>
          <strong>{hovered.kind === "gm" ? "GM " : ""}{hovered.name}</strong> {fmt(hovered.rating)}
          {hovered.detail && <div>{hovered.detail}</div>}
        </div>
      )}
    </div>
  );
}
