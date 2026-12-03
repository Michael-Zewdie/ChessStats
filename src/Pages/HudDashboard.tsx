import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ErrorPage from "./ErrorPage";
import { useChessGames } from "../hooks/useChessGames";
import { useChessStats } from "../hooks/useChessStats";
import { useChessProfile } from "../hooks/useChessProfile";
import { useLoadProgress } from "../hooks/useLoadProgress";
import { useDeviceTilt } from "../hooks/useDeviceTilt";
import { useIsMobile } from "../hooks/useIsMobile";
import { useAnalytics } from "../hooks/useAnalytics";
import { hasEnoughGamesInAnyTimeClass } from "../lib/utils/gameFilters";
import { HudService, type TimeClass } from "../lib/services/HudService";
import { ArcReactor } from "../Components/Hud/ArcReactor";
import { Telemetry } from "../Components/Hud/Telemetry";
import { Radar } from "../Components/Hud/Radar";
import { BootSequence } from "../Components/Hud/BootSequence";
import { HudCursor } from "../Components/Hud/HudCursor";
import { CombatLog, Kpis, Panel, Ticker, TopBar, WrappedCta } from "../Components/Hud/HudParts";
import { CLASS_COLOR } from "../Components/Hud/hudTheme";
import s from "../Components/Hud/hud.module.css";

/** The tactical HUD version of a player's stats page. */
export default function HudDashboard() {
  const { username = "" } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { trackProfileView, trackError } = useAnalytics();
  const { games, loading, userNotFound, error } = useChessGames(username);
  const { stats } = useChessStats(username);
  const { profile, country } = useChessProfile(username);
  const progress = useLoadProgress(username);
  const rootRef = useRef<HTMLDivElement>(null);
  const tilt = useDeviceTilt(rootRef);
  const [booted, setBooted] = useState(false);
  const [selected, setSelected] = useState<TimeClass | null>(null);
  const onBooted = useCallback(() => setBooted(true), []);

  const model = useMemo(
    () => (loading || !games.length ? null : HudService.build(games, stats)),
    [games, loading, stats]
  );
  const active = model?.classes.find((c) => c.key === selected) ?? [...(model?.classes ?? [])].sort((a, b) => b.games - a.games)[0];

  useEffect(() => {
    document.title = `${username} · ChessStats`;
  }, [username]);

  useEffect(() => {
    if (username && games.length && !loading) trackProfileView(username);
  }, [username, games, loading, trackProfileView]);

  useEffect(() => {
    if (userNotFound && username) {
      trackError("user_not_found", `User ${username} not found`);
      navigate(`/error?username=${encodeURIComponent(username)}&message=${encodeURIComponent("User not found")}&suggestion=${encodeURIComponent("Please check the username spelling or try a different Chess.com user.")}`);
    }
  }, [userNotFound, username, navigate, trackError]);

  if (!loading && error && !userNotFound) {
    return <ErrorPage username={username} message="Couldn't reach Chess.com" suggestion="Chess.com didn't answer just now. Please try again in a moment." />;
  }
  if (!loading && !userNotFound && (!hasEnoughGamesInAnyTimeClass(games) || !active)) {
    return <ErrorPage username={username} message="Not Enough Games" suggestion="Sorry, you haven't played enough games to generate statistics. Play more games to unlock your chess insights and fun facts!" />;
  }

  const accent = active ? CLASS_COLOR[active.key] : "#22e1ff";

  return (
    <div ref={rootRef} className={s.hud} style={{ "--accent": accent } as CSSProperties}>
      <div className={s.bgGrid} aria-hidden="true" />
      <div className={s.bgScan} aria-hidden="true" />
      <div className={s.bgVignette} aria-hidden="true" />
      <HudCursor />

      {!booted && <BootSequence username={username} progress={progress} loading={loading} onDone={onBooted} />}

      {model && active && booted && (
        <main className={s.layout}>
          <TopBar username={username} profile={profile} country={country} tilt={tilt} />

          <div className={`${s.col} ${s.colLeft}`}>
            <Panel className={s.oReactor} delay={0}>
              <div className={s.panelHead}>
                <span className={s.panelTitle}>Rating core</span>
                <span className={`${s.panelMeta} ${s.mono}`}>TAP A RING</span>
              </div>
              <ArcReactor classes={model.classes} active={active} onSelect={setSelected} />
            </Panel>
            <Panel className={s.oKpis} delay={1}>
              <Kpis model={model} active={active} />
            </Panel>
          </div>

          <div className={`${s.col} ${s.colMid}`}>
            <Panel className={s.oTele} delay={2}>
              <Telemetry readout={active} compact={isMobile} />
            </Panel>
            <Panel className={s.oLog} delay={4}>
              <CombatLog model={model} />
            </Panel>
          </div>

          <div className={`${s.col} ${s.colRight}`}>
            <Panel className={s.oRadar} delay={3}>
              <Radar contacts={model.opponents} />
            </Panel>
            {/* Third on phones (CSS order), under the radar on desktop so it's above the fold */}
            <div className={s.oCta}>
              <WrappedCta username={username} placement={isMobile ? "mobile" : "desktop"} />
            </div>
          </div>

          <Ticker model={model} active={active} />
        </main>
      )}
    </div>
  );
}
