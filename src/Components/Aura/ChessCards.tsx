import { useState, type CSSProperties, type ReactNode } from "react";
import type { Discoveries } from "../../lib/services/DiscoveryService";
import { ClockRing } from "./ClockRing";
import { MiniBoard } from "./MiniBoard";
import { Segment } from "./parts";
import { firstMoveSquares, hourLabel, MARK_COLOR, RANKS, rankFor, type Mark } from "./chess";
import s from "./aura.module.css";

const fmt = (n: number) => n.toLocaleString("en-US");

export function MarkBadge({ mark }: { mark: Mark }) {
  return <span className={s.mark} style={{ "--mark": MARK_COLOR[mark] } as CSSProperties} aria-hidden="true">{mark}</span>;
}

/** A card whose title carries a board coordinate, e.g. "e4" above "Your openings". */
export function ChessCard({ coord, title, note, children }: { coord: string; title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <div>
          <div className={s.coord}>{coord}</div>
          <div className={s.cardTitle}>{title}</div>
        </div>
        {note && <div className={s.cardNote}>{note}</div>}
      </div>
      {children}
    </section>
  );
}

/** White vs Black: the board split in two, the stronger side glowing. */
export function ColorDuel({ colors }: { colors: NonNullable<Discoveries["colors"]> }) {
  const { white, black } = colors;
  const diff = white.winRate - black.winRate;
  const verdict = Math.abs(diff) < 2 ? "Equally strong with both" : diff > 0 ? "You're a White player" : "You're a Black player";
  const side = (c: typeof white, isWhite: boolean) => (
    <div className={`${s.duelSide} ${isWhite ? s.duelWhite : s.duelBlack} ${(isWhite ? diff >= 2 : diff <= -2) ? s.duelWin : ""}`}>
      <span className={s.duelKing} aria-hidden="true">{isWhite ? "♔" : "♚"}</span>
      {(isWhite ? diff >= 2 : diff <= -2) && <span className={s.duelCrown}><MarkBadge mark="!" /></span>}
      <span className={`${s.duelPct} ${s.num}`}>{c.winRate}%</span>
      <span className={s.duelSub}>won as {isWhite ? "White" : "Black"} · {fmt(c.games)}</span>
    </div>
  );
  return (
    <ChessCard coord="d1 · d8" title="White or Black?" note={verdict}>
      <div className={s.duel}>
        {side(white, true)}
        {side(black, false)}
      </div>
    </ChessCard>
  );
}

/** Your first move on a real board, plus your best and worst openings. */
export function OpeningBook({ firstMove, openings, accent }: { firstMove: Discoveries["firstMove"]; openings: Discoveries["openings"]; accent: string }) {
  const [side, setSide] = useState<"white" | "black">(firstMove?.white ? "white" : "black");
  const move = firstMove?.[side];
  const sq = move ? firstMoveSquares(move.move, side === "white") : null;
  return (
    <ChessCard coord="e2 · e4" title="Your openings">
      {firstMove?.white && firstMove?.black && (
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 16 }}>
          <Segment small label="Side" value={side} onChange={setSide} options={[{ value: "white", label: "As White" }, { value: "black", label: "As Black" }]} />
        </div>
      )}
      {move && sq && (
        <>
          <MiniBoard key={side} from={sq.from} to={sq.to} piece={sq.piece} white={side === "white"} accent={accent} />
          <div style={{ textAlign: "center", margin: "14px 0 18px" }}>
            <div className={s.bigMove}>{side === "white" ? "1. " : "1… "}{move.move}</div>
            <div className={s.cardNote}>your first move in {move.share}% of games as {side === "white" ? "White" : "Black"}</div>
          </div>
        </>
      )}
      {openings && (
        <div>
          <BookRow label="Most played" name={openings.top.name} detail={`${fmt(openings.top.games)} games`} />
          {openings.best.winRate > openings.worst.winRate && (
            <>
              <BookRow mark="!!" label="Best" name={openings.best.name} detail={`${openings.best.winRate}% won`} />
              <BookRow mark="?" label="Worst" name={openings.worst.name} detail={`${openings.worst.winRate}% won`} />
            </>
          )}
        </div>
      )}
    </ChessCard>
  );
}

function BookRow({ mark, label, name, detail }: { mark?: Mark; label: string; name: string; detail: string }) {
  return (
    <div className={s.bookRow}>
      {mark ? <MarkBadge mark={mark} /> : <span className={s.mark} style={{ "--mark": "rgba(255,255,255,0.2)" } as CSSProperties} aria-hidden="true">♙</span>}
      <span className={s.bookName}><span className={s.cardNote}>{label} </span>{name}</span>
      <span className={s.bookNum}>{detail}</span>
    </div>
  );
}

/** When you play best: a 24-hour clock coloured by win rate. */
export function PlayClock({ hours, totalGames }: { hours: NonNullable<Discoveries["hours"]>; totalGames: number }) {
  const min = Math.max(25, Math.round(totalGames * 0.03));
  return (
    <ChessCard coord="h1 · 24h" title="When you play best" note="Tap the clock">
      <ClockRing hours={hours.byHour} best={hours.best.hour} min={min} />
      <div className={s.clockLegend}>
        <span><MarkBadge mark="!!" /> {hourLabel(hours.best.hour)} · {hours.best.winRate}%</span>
        <span><MarkBadge mark="??" /> {hourLabel(hours.worst.hour)} · {hours.worst.winRate}%</span>
      </div>
    </ChessCard>
  );
}

/** Your head: do you tilt after a loss, and do you fade after many games in a day? */
export function MindCard({ tilt, fatigue }: { tilt: Discoveries["tilt"]; fatigue: Discoveries["fatigue"] }) {
  if (!tilt && !fatigue) return null;
  const tiltDelta = tilt ? tilt.afterLoss - tilt.afterWin : 0;
  const tiltMark: Mark = tiltDelta >= 0 ? "!!" : tiltDelta <= -5 ? "?!" : "!";
  const tiltWord = tiltDelta >= 0 ? "Ice cold" : tiltDelta <= -5 ? "You tilt" : "Mostly steady";
  const fatDelta = fatigue ? fatigue.late - fatigue.early : 0;
  const fatMark: Mark = fatDelta >= 3 ? "!!" : fatDelta <= -5 ? "?" : "!";
  const fatWord = fatDelta >= 3 ? "You warm up" : fatDelta <= -5 ? "You fade late" : "Steady all day";
  const bars = (a: number, b: number, la: string, lb: string) => {
    const top = Math.max(a, b, 1);
    return (
      <div className={s.mindBars}>
        <div className={s.mindBar}><b className={s.num}>{a}%</b><span className={s.mindTrack}><i style={{ height: `${(a / top) * 100}%`, opacity: 0.45 }} /></span>{la}</div>
        <div className={s.mindBar}><b className={s.num}>{b}%</b><span className={s.mindTrack}><i style={{ height: `${(b / top) * 100}%` }} /></span>{lb}</div>
      </div>
    );
  };
  return (
    <ChessCard coord="e1 · ♔" title="Your head game" note="Win rate">
      <div className={s.mind}>
        {tilt && (
          <div className={s.mindBox}>
            <div className={s.mindHead}>After a loss…<MarkBadge mark={tiltMark} /></div>
            {bars(tilt.afterWin, tilt.afterLoss, "after a win", "after a loss")}
            <div className={s.mindVerdict}>{tiltWord}</div>
          </div>
        )}
        {fatigue && (
          <div className={s.mindBox}>
            <div className={s.mindHead}>Long sessions…<MarkBadge mark={fatMark} /></div>
            {bars(fatigue.early, fatigue.late, "first 3 games", "10th game on")}
            <div className={s.mindVerdict}>{fatWord}</div>
          </div>
        )}
      </div>
    </ChessCard>
  );
}

/** "♝ Bishop ▬▬▬▭ 94 to ♜": how far you are from the next piece. Tap for the table. */
export function PromotionBar({ rating, onOpen }: { rating: number; onOpen: () => void }) {
  const { rank, next, progress } = rankFor(rating);
  return (
    <button className={s.promo} onClick={onOpen} aria-label={next ? `${rank.name}. ${next.from - rating} points to ${next.name}.` : `${rank.name}, the top rank.`}>
      <b aria-hidden="true">{rank.glyph}</b>
      <span className={s.promoText} style={{ color: "var(--text)", fontWeight: 600 }}>{rank.name}</span>
      <span className={s.promoTrack}><span className={s.promoFill} style={{ display: "block", width: `${Math.max(4, progress * 100)}%` }} /></span>
      <span className={`${s.promoText} ${s.num}`}>{next ? `${fmt(next.from - rating)} to ${next.glyph}` : "Top rank"}</span>
    </button>
  );
}

/** The piece ranks, with yours lit. */
export function RanksSheet({ rating }: { rating: number }) {
  const { rank, next } = rankFor(rating);
  return (
    <>
      <div className={s.sheetTitle}>Your piece</div>
      <div className={s.cardNote} style={{ margin: "4px 0 14px" }}>
        {next ? `Gain ${fmt(next.from - rating)} points to promote to ${next.name}.` : "You've reached the top. Long live the King."}
      </div>
      <div className={s.ranks}>
        {[...RANKS].reverse().map((r) => (
          <div key={r.name} className={`${s.rankRow} ${r === rank ? s.rankOn : ""}`}>
            <b aria-hidden="true">{r.glyph}</b>
            <span>{r.name}</span>
            <span>{r.from ? `${fmt(r.from)}+` : `under ${fmt(RANKS[1].from)}`}</span>
          </div>
        ))}
      </div>
    </>
  );
}
