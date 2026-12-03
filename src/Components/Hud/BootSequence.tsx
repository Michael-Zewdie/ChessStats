import { useEffect, useState } from "react";
import type { LoadProgress } from "../../lib/services/gameService";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { blip, pad } from "./hudTheme";
import s from "./hud.module.css";

interface BootSequenceProps {
  username: string;
  progress: LoadProgress | null;
  loading: boolean;
  onDone: () => void;
}

/** Terminal-style boot screen shown while games download, driven by real download progress. */
export function BootSequence({ username, progress, loading, onDone }: BootSequenceProps) {
  const reducedMotion = useReducedMotion();
  const [closing, setClosing] = useState(false);

  // Once data is in, show the last lines briefly, then fade out.
  useEffect(() => {
    if (loading) return;
    const hold = reducedMotion ? 0 : 750;
    const t1 = setTimeout(() => { setClosing(true); blip(660, 0.12); }, hold);
    const t2 = setTimeout(onDone, hold + (reducedMotion ? 0 : 600));
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [loading, onDone, reducedMotion]);

  const total = progress?.total ?? 0;
  const done = progress?.done ?? 0;
  const pct = !loading ? 100 : total ? Math.round((done / total) * 100) : 6;

  return (
    <div className={`${s.boot} ${closing ? s.bootOut : ""}`} role="status" aria-label="Loading games">
      <svg className={s.bootReticle} viewBox="0 0 400 400" aria-hidden="true">
        <circle className={s.spinSlow} cx={200} cy={200} r={170} fill="none" stroke="#22e1ff" strokeOpacity={0.5} strokeWidth={3} strokeDasharray="40 20 4 20" />
        <circle className={s.spinRev} cx={200} cy={200} r={130} fill="none" stroke="#22e1ff" strokeOpacity={0.8} strokeWidth={6} strokeDasharray="120 60" />
        <circle className={s.spinFast} cx={200} cy={200} r={95} fill="none" stroke="#ffb547" strokeOpacity={0.9} strokeWidth={3} strokeDasharray="10 14" />
        <circle className={s.core} cx={200} cy={200} r={48} fill="#22e1ff" fillOpacity={0.25} />
        <text x={200} y={212} textAnchor="middle" fontSize={34} fill="#fff" className={s.mono}>{pct}%</text>
      </svg>

      <div className={`${s.bootLines} ${s.mono}`}>
        <div className={s.bootLine}><span>TACTICAL DISPLAY</span><b>BOOT</b></div>
        <div className={s.bootLine}><span>UPLINK api.chess.com</span><b className={progress || !loading ? s.bootOk : ""}>{progress || !loading ? "OK" : "…"}</b></div>
        <div className={s.bootLine}><span>CALLSIGN</span><b>{username.toUpperCase()}</b></div>
        {(progress || !loading) && (
          <div className={s.bootLine}>
            <span>ARCHIVES</span>
            <b>{pad(done, 3)}/{pad(total, 3)} MONTHS</b>
          </div>
        )}
        {progress && progress.cached > 0 && (
          <div className={s.bootLine}><span>CACHE RESTORED</span><b>{progress.cached} MONTHS</b></div>
        )}
        {!loading && (
          <>
            <div className={s.bootLine}><span>COMPILING TELEMETRY</span><b className={s.bootOk}>OK</b></div>
            <div className={s.bootLine}><span>ALL SYSTEMS</span><b className={s.bootOk}>NOMINAL</b></div>
          </>
        )}
      </div>
      <div className={s.bootBar}><span style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
