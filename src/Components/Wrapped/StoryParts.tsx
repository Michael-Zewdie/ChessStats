import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { WinChain, WinChainProgress } from "../../lib/services/WinChainService";
import { CARD_HEIGHT, CARD_WIDTH } from "./WrappedCard";
import { GM_GOLD, MONTHS, fmt, plural, shortDate } from "./theme";
import styles from "./Story.module.css";

const vars = (v: Record<string, string | number>) => v as CSSProperties;

/** Twelve bars that grow in one after another; hovering one shows its count. */
export function MonthBars({ counts }: { counts: number[] }) {
  const max = Math.max(1, ...counts);
  const top = counts.indexOf(max);
  return (
    <div className={styles.bars} role="list" aria-label="Games per month">
      {counts.map((count, i) => (
        <div key={i} role="listitem" className={`${styles.bar} ${i === top ? styles.barTop : ""}`} style={vars({ "--i": i, "--h": `${(count / max) * 100}%` })}>
          <div className={styles.barFill} />
          <div className={styles.barTip}>{MONTHS[i]} · {plural(count, "game")}</div>
          <div className={styles.barLabel}>{MONTHS[i][0]}</div>
        </div>
      ))}
    </div>
  );
}

/** Wins, losses and draws as one bar whose segments widen into place. */
export function RecordBar({ wins, losses, draws }: { wins: number; losses: number; draws: number }) {
  const total = Math.max(1, wins + losses + draws);
  const seg = (value: number, cls: string, label: string) => (
    <div className={`${styles.recordSeg} ${cls}`} style={vars({ "--w": `${(value / total) * 100}%` })} title={`${fmt(value)} ${label}`} />
  );
  return (
    <div className={styles.recordBar}>
      {seg(wins, styles.segWin, "wins")}
      {seg(draws, styles.segDraw, "draws")}
      {seg(losses, styles.segLoss, "losses")}
    </div>
  );
}

/** A card that flips over on hover, or on tap for touch screens. */
export function FlipCard({ front, back, index }: { front: ReactNode; back: ReactNode; index: number }) {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      className={`${styles.flip} ${flipped ? styles.flipped : ""} ${styles.rise}`}
      style={vars({ "--d": index + 2 })}
      onClick={() => setFlipped((f) => !f)}
      aria-pressed={flipped}
    >
      <div className={styles.flipInner}>
        <div className={`${styles.face} ${styles.front}`}>{front}</div>
        <div className={`${styles.face} ${styles.back}`}>{back}</div>
      </div>
    </button>
  );
}

/** A tile with a soft light that follows the cursor across it. */
export function SpotlightTile({ children, index }: { children: ReactNode; index: number }) {
  return (
    <div
      className={`${styles.tile} ${styles.rise}`}
      style={vars({ "--d": index + 2 })}
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--sx", `${e.clientX - rect.left}px`);
        e.currentTarget.style.setProperty("--sy", `${e.clientY - rect.top}px`);
      }}
    >
      {children}
    </div>
  );
}

/** The fixed-size card scaled to fit its container. */
export function ScaledPreview({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.4);

  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / CARD_WIDTH);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={outer} className={styles.preview} style={{ height: CARD_HEIGHT * scale }}>
      <div className={styles.previewInner} style={{ transform: `scale(${scale})` }}>{children}</div>
    </div>
  );
}

interface LadderProps {
  username: string;
  chain: WinChain | null;
  status: "idle" | "searching" | "done" | "error";
  progress: WinChainProgress | null;
}

/** The win chain as a ladder climbed from the bottom (you) to the top (the GM). */
export function ChainLadder({ username, chain, status, progress }: LadderProps) {
  const searching = status === "searching";
  const links = searching ? progress?.furthest ?? [] : chain?.links ?? [];
  const reachedGM = !searching && !!chain?.reachedGM;

  return (
    <ol className={styles.ladder}>
      <li className={styles.rung} style={vars({ "--i": 0 })}>
        <span className={`${styles.node} ${styles.nodeYou}`}>{username}</span>
        <span className={styles.rungMeta}>you</span>
      </li>
      {links.map((link, i) => {
        const isGM = reachedGM && i === links.length - 1;
        return (
          <li key={`${link.loser}-${i}`} className={styles.rung} style={vars({ "--i": searching ? 0 : i + 1 })}>
            <a
              className={`${styles.node} ${isGM ? styles.nodeGM : ""}`}
              href={link.gameUrl}
              target="_blank"
              rel="noopener noreferrer"
              style={isGM ? vars({ "--gm": GM_GOLD }) : undefined}
            >
              {isGM && <span aria-hidden="true">♔</span>}
              {isGM ? "GM " : ""}{link.loser} <span className={styles.nodeRating}>{fmt(link.loserRating)}</span>
            </a>
            <span className={styles.rungMeta}>
              beaten by {link.winner} · {link.timeClass} · {shortDate(link.date)}
              {link.gameUrl && <> · <a href={link.gameUrl} target="_blank" rel="noopener noreferrer">game ↗</a></>}
            </span>
            <span className={styles.rungLine} />
          </li>
        );
      })}
      {searching && (
        <li className={styles.rung} style={vars({ "--i": 0 })}>
          <span className={`${styles.node} ${styles.nodeSearching}`}>
            {progress ? `checking ${progress.checking}…` : "loading the GM list…"}
          </span>
          <span className={styles.rungLine} />
        </li>
      )}
    </ol>
  );
}
