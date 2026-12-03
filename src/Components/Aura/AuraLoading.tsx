import type { LoadProgress } from "../../lib/services/gameService";
import { Orb } from "./Orb";
import s from "./aura.module.css";

const R = 104;
const C = 2 * Math.PI * R;

/** The orb with a ring that fills as months of games arrive. Says plainly what's happening. */
export function AuraLoading({ progress }: { progress: LoadProgress | null }) {
  const total = progress?.total ?? 0;
  const done = progress?.done ?? 0;
  const share = total ? done / total : 0.04;
  const allCached = total > 0 && progress?.cached === total;

  return (
    <div className={s.loading} aria-live="polite">
      <div style={{ position: "relative", display: "grid", placeItems: "center" }}>
        <svg className={s.ring} viewBox="0 0 220 220" aria-hidden="true" style={{ position: "absolute" }}>
          <circle cx="110" cy="110" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
          <circle
            cx="110" cy="110" r={R} fill="none" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - share)} transform="rotate(-90 110 110)"
            style={{ transition: "stroke-dashoffset 0.5s cubic-bezier(0.2,0.8,0.2,1)", filter: "drop-shadow(0 0 8px var(--accent))" }}
          />
        </svg>
        <Orb className={s.landingOrb} />
      </div>
      <div>
        <div className={s.loadingText}>{total ? "Reading your games…" : "Finding you on Chess.com…"}</div>
        <div className={`${s.loadingSub} ${s.num}`}>
          {total ? (allCached ? "Saved from last time" : `${done} of ${total} months`) : "One moment"}
        </div>
      </div>
    </div>
  );
}
