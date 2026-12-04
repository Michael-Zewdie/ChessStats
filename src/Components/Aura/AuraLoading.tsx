import type { LoadProgress } from "../../lib/services/gameService";
import { KNIGHT_TOUR } from "./chess";
import s from "./aura.module.css";

/**
 * Loading screen: a knight tours the board, lighting one square per step as months of games arrive.
 * Says plainly what's happening underneath.
 */
export function AuraLoading({ progress }: { progress: LoadProgress | null }) {
  const total = progress?.total ?? 0;
  const done = progress?.done ?? 0;
  const allCached = total > 0 && progress?.cached === total;
  const lit = total ? Math.max(1, Math.round((done / total) * 64)) : 1;
  const at = KNIGHT_TOUR[lit - 1];
  const onSquare = new Set(KNIGHT_TOUR.slice(0, lit));

  const squares = [];
  for (let row = 7; row >= 0; row--) {
    for (let file = 0; file < 8; file++) {
      const i = row * 8 + file;
      const light = (file + row) % 2 === 1;
      squares.push(<div key={i} className={`${s.tourSq} ${light ? s.tourLight : s.tourDark} ${onSquare.has(i) ? s.tourOn : ""}`} />);
    }
  }

  return (
    <div className={s.loading} aria-live="polite">
      <div className={s.tour} aria-hidden="true">
        {squares}
        <span className={s.tourKnight} style={{ left: `${(at % 8) * 12.5}%`, top: `${(7 - Math.floor(at / 8)) * 12.5}%` }}>♞</span>
      </div>
      <div>
        <div className={s.loadingText}>{total ? "Setting up the board…" : "Finding you on Chess.com…"}</div>
        <div className={`${s.loadingSub} ${s.num}`}>
          {total ? (allCached ? "Saved from last time" : `${done} of ${total} months of games`) : "One moment"}
        </div>
      </div>
    </div>
  );
}
