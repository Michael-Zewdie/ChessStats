import { useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { ChessProfile } from "../../Types/index";
import type { ClassReadout, HudModel } from "../../lib/services/HudService";
import { DedicationService } from "../../lib/services/FunStats/DedicationService";
import { WrappedService } from "../../lib/services/WrappedService";
import { trackWrappedButtonClick } from "../../lib/utils/analytics";
import { getCountryFlag } from "../../lib/utils/countryFlag";
import { CountUp } from "../Wrapped/CountUp";
import { blip, fmt, setSfxEnabled, sfxEnabled } from "./hudTheme";
import s from "./hud.module.css";

/** A chamfered HUD panel that flickers on when it mounts. */
export function Panel({ children, delay = 0, className = "", accent }: { children: ReactNode; delay?: number; className?: string; accent?: string }) {
  return (
    <section className={`${s.panel} ${className}`} style={{ "--d": delay, ...(accent ? { "--accent": accent } : {}) } as CSSProperties}>
      {children}
    </section>
  );
}

interface TopBarProps {
  username: string;
  profile: ChessProfile | null;
  country: string | null;
  tilt: { needsPermission: boolean; enabled: boolean; enable: () => void };
}

export function TopBar({ username, profile, country, tilt }: TopBarProps) {
  const [sfx, setSfx] = useState(sfxEnabled);
  const avatar = profile?.avatar?.trim() || `${import.meta.env.BASE_URL}default-avatar.png`;
  return (
    <header className={s.top}>
      <img className={s.topAvatar} src={avatar} alt="" />
      <div className={s.callsign}>
        <div className={`${s.callsignLabel} ${s.mono}`}>CALLSIGN</div>
        <div className={s.callsignName}>{profile?.username || username} <span>{getCountryFlag(country)}</span></div>
        <div className={`${s.status} ${s.mono}`}>LINK ACTIVE</div>
      </div>
      <div className={s.topActions}>
        {tilt.needsPermission && (
          <button className={`${s.chipBtn} ${tilt.enabled ? s.chipOn : ""}`} onClick={tilt.enable} aria-pressed={tilt.enabled} title="Tilt the HUD with your phone" data-lock="GYRO">
            Gyro
          </button>
        )}
        <button
          className={`${s.chipBtn} ${sfx ? s.chipOn : ""}`}
          onClick={() => { setSfxEnabled(!sfx); setSfx(!sfx); if (!sfx) setTimeout(() => blip(990, 0.1), 0); }}
          aria-pressed={sfx}
          title="Interface sounds"
          data-lock="AUDIO"
        >
          Sfx
        </button>
        <Link className={`${s.chipBtn} ${s.hideSmall}`} to={`/profile/${username}/classic`} data-lock="CLASSIC VIEW">Classic</Link>
      </div>
    </header>
  );
}

export function Kpis({ model, active }: { model: HudModel; active: ClassReadout }) {
  const items = [
    { label: "Games logged", value: model.totals.games, sub: `${fmt(model.totals.playingDays)} active days`, bar: 1 },
    { label: "Win rate", value: model.totals.winRate, suffix: "%", sub: `${fmt(model.totals.wins)} W · ${fmt(model.totals.losses)} L`, bar: model.totals.winRate / 100 },
    { label: `${active.key} peak`, value: active.best, sub: `now ${fmt(active.current)}`, bar: active.current / Math.max(1, active.best) },
    { label: "Best streak", value: model.winStreak, sub: "wins in a row", bar: Math.min(1, model.winStreak / 20) },
  ];
  return (
    <div className={s.kpis}>
      {items.map((k) => (
        <div key={k.label} className={s.kpi} data-lock={k.label.toUpperCase()}>
          <div className={`${s.kpiLabel} ${s.mono}`}>{k.label}</div>
          <div className={`${s.kpiValue} ${s.mono} ${s.glow}`}><CountUp value={k.value} />{k.suffix ?? ""}</div>
          <div className={`${s.kpiSub} ${s.mono}`}>{k.sub}</div>
          <div className={s.kpiBar}><span style={{ width: `${Math.max(2, k.bar * 100)}%` }} /></div>
        </div>
      ))}
    </div>
  );
}

function Blocks({ n, color }: { n: number; color: string }) {
  return <div className={s.blocks}>{Array.from({ length: Math.min(n, 30) }, (_, i) => <span key={i} style={{ background: color }} />)}</div>;
}

export function CombatLog({ model }: { model: HudModel }) {
  const rows: { label: string; value: string; sub?: ReactNode; blocks?: { n: number; color: string } }[] = [
    {
      label: "Best win",
      value: model.bestWin ? `${model.bestWin.opponent}` : "—",
      sub: model.bestWin && <>Rated {fmt(model.bestWin.opponentRating)} · {model.bestWin.timeClass}{model.bestWin.gameUrl && <> · <a href={model.bestWin.gameUrl} target="_blank" rel="noopener noreferrer">replay ↗</a></>}</>,
    },
    {
      label: "Worst loss",
      value: model.worstLoss ? model.worstLoss.opponent : "—",
      sub: model.worstLoss && <>Rated {fmt(model.worstLoss.opponentRating)}, you {fmt(model.worstLoss.userRating)} · {model.worstLoss.timeClass}{model.worstLoss.gameUrl && <> · <a href={model.worstLoss.gameUrl} target="_blank" rel="noopener noreferrer">replay ↗</a></>}</>,
    },
    { label: "Win streak", value: `${model.winStreak}`, blocks: { n: model.winStreak, color: "#34f5a4" } },
    { label: "Losing streak", value: `${model.lossStreak}`, blocks: { n: model.lossStreak, color: "#ff4d6d" } },
    {
      label: "Busiest day",
      value: model.busiestDay ? `${model.busiestDay.games} games` : "—",
      sub: model.busiestDay && DedicationService.formatDate(model.busiestDay.day),
    },
    {
      label: model.child ? "Adopted" : "Adopted by",
      value: (model.child ?? model.parent)?.opponent ?? "Nobody yet",
      sub: (model.child ?? model.parent) ? `${(model.child ?? model.parent)!.streak} straight ${model.child ? "wins" : "losses"} · ${(model.child ?? model.parent)!.timeClass}` : "10 straight results vs one player",
    },
  ];
  return (
    <>
      <div className={s.panelHead}>
        <span className={s.panelTitle}>Combat log</span>
        <span className={`${s.panelMeta} ${s.mono}`}>{model.totals.firstGame.slice(0, 4)}–{model.totals.lastGame.slice(0, 4)}</span>
      </div>
      <div className={`${s.log} ${s.mono}`}>
        {rows.map((r) => (
          <div key={r.label} className={s.logRow} data-lock={r.label.toUpperCase()}>
            <span className={s.logLabel}>{r.label}</span>
            <span className={s.logValue}>{r.value}</span>
            {r.sub && <span className={s.logSub}>{r.sub}</span>}
            {r.blocks && <Blocks {...r.blocks} />}
          </div>
        ))}
      </div>
    </>
  );
}

export function Ticker({ model, active }: { model: HudModel; active: ClassReadout }) {
  const facts: [string, string][] = [
    [`${active.key} rating`, fmt(active.current)],
    ["peak", fmt(active.best)],
    ["games logged", fmt(model.totals.games)],
    ["win rate", `${model.totals.winRate}%`],
    ...(model.bestWin ? [["best win", `${model.bestWin.opponent} (${fmt(model.bestWin.opponentRating)})`] as [string, string]] : []),
    ["longest win streak", String(model.winStreak)],
    ...(model.opponents[0] ? [["most played", `${model.opponents[0].name} × ${model.opponents[0].games}`] as [string, string]] : []),
    ...model.classes.map((c) => [`${c.key} record`, `${c.wins}-${c.draws}-${c.losses}`] as [string, string]),
  ];
  // Rendered twice so the loop is seamless when the track scrolls by half its width.
  const line = (copy: string) => facts.map(([k, v], i) => <span key={`${copy}${i}`}>{k.toUpperCase()} <b>{v}</b></span>);
  return (
    <div className={`${s.ticker} ${s.mono}`} aria-hidden="true">
      <div className={s.tickerTrack} style={{ "--dur": `${facts.length * 5}s` } as CSSProperties}>
        {line("a")}
        {line("b")}
      </div>
    </div>
  );
}

/** Wrapped entry in HUD style. Same tracking and "seen" behavior as the classic button. */
export function WrappedCta({ username, placement }: { username: string; placement: "desktop" | "mobile" }) {
  const year = WrappedService.defaultYear();
  return (
    <Link
      to={`/profile/${username}/wrapped`}
      className={s.cta}
      data-lock={`${year} WRAPPED`}
      onClick={() => {
        trackWrappedButtonClick(placement, username);
        try {
          localStorage.setItem(`chessstats:wrapped-seen:${year}`, "1");
        } catch {
          // ignore
        }
      }}
    >
      <div>
        <div className={`${s.ctaKicker} ${s.mono}`}>INCOMING TRANSMISSION</div>
        <div className={s.ctaTitle}>Your {year} Wrapped</div>
      </div>
      <span className={s.ctaArrow}>▶</span>
    </Link>
  );
}

