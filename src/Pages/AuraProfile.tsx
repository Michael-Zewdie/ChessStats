import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import ErrorPage from "./ErrorPage";
import { useChessGames } from "../hooks/useChessGames";
import { useChessStats } from "../hooks/useChessStats";
import { useChessProfile } from "../hooks/useChessProfile";
import { useLoadProgress } from "../hooks/useLoadProgress";
import { useOpponentAvatars } from "../hooks/useOpponentAvatars";
import { useIsMobile } from "../hooks/useIsMobile";
import { useAnalytics } from "../hooks/useAnalytics";
import { hasEnoughGamesInAnyTimeClass } from "../lib/utils/gameFilters";
import { trackWrappedButtonClick } from "../lib/utils/analytics";
import { HudService, type ClassReadout, type HudModel, type OpponentContact, type OpponentTag, type TimeClass } from "../lib/services/HudService";
import type { ChessGame } from "../Types/index";
import { Orb } from "../Components/Aura/Orb";
import { AuraChart } from "../Components/Aura/AuraChart";
import { AuraLoading } from "../Components/Aura/AuraLoading";
import { Backdrop, Hint, Rolling, Segment, Sheet, Toast } from "../Components/Aura/parts";
import { ColorDuel, MindCard, OpeningBook, PlayClock, PromotionBar, RanksSheet } from "../Components/Aura/ChessCards";
import { DiscoveryTiles } from "../Components/Aura/Discoveries";
import { buildTiles } from "../Components/Aura/tiles";
import { rankFor } from "../Components/Aura/chess";
import { DiscoveryService } from "../lib/services/DiscoveryService";
import { burstPieces, useKonami, useOnce } from "../Components/Aura/auraUtils";
import { CountUp } from "../Components/Wrapped/CountUp";
import { accentFor, cap, fmt, plural, shortDate, GM_GOLD } from "../Components/Wrapped/theme";
import s from "../Components/Aura/aura.module.css";

const DAY = 86_400_000;
const WRAPPED_YEAR = 2026;
const SECRET_TAPS = 7;

const PEOPLE: { tag: OpponentTag; role: string; color: string }[] = [
  { tag: "nemesis", role: "Beats you most", color: "#f87171" },
  { tag: "victim", role: "You beat most", color: "#34d399" },
  { tag: "rival", role: "Played most", color: "#38bdf8" },
];

/** Rating change over the last 30 days of this time control's history. */
function monthChange(c: ClassReadout): number | null {
  const last = c.series[c.series.length - 1];
  const before = [...c.series].reverse().find((p) => p.t <= last.t - 30 * DAY);
  return before ? last.rating - before.rating : null;
}

/** Wins in a row right now, across every time control. */
function currentWinStreak(games: ChessGame[]): number {
  let n = 0;
  for (let i = games.length - 1; i >= 0 && games[i].result === "win"; i--) n++;
  return n;
}

/** The player's stats, one idea per screen: the orb is your rating, everything else is a tap away. */
export default function AuraProfile() {
  const { username = "" } = useParams<{ username: string }>();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { trackProfileView, trackError } = useAnalytics();
  const { games, loading, userNotFound, error } = useChessGames(username);
  const { stats } = useChessStats(username);
  const { profile } = useChessProfile(username);
  const progress = useLoadProgress(username);

  const [selected, setSelected] = useState<TimeClass | null>(null);
  const [showBest, setShowBest] = useState(false);
  const [person, setPerson] = useState<OpponentContact | null>(null);
  const [ranksOpen, setRanksOpen] = useState(false);
  const [gmMode, setGmMode] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const taps = useRef<number[]>([]);
  const [orbHint, orbHintDone] = useOnce("orb-tap");

  const model = useMemo<HudModel | null>(
    () => (loading || !games.length ? null : HudService.build(games, stats)),
    [games, loading, stats]
  );
  const discoveries = useMemo(() => (model ? DiscoveryService.build(games) : null), [model, games]);
  const tiles = useMemo(() => (model && discoveries ? buildTiles(discoveries, model) : []), [model, discoveries]);
  const active = model?.classes.find((c) => c.key === selected) ?? [...(model?.classes ?? [])].sort((a, b) => b.games - a.games)[0];
  // One card per person: if the same opponent is, say, your nemesis and your rival, they appear once.
  const people = useMemo(() => {
    const seen = new Set<string>();
    return PEOPLE.flatMap((p) => {
      const who = model?.opponents.find((o) => o.tags.includes(p.tag));
      if (!who || seen.has(who.name)) return [];
      seen.add(who.name);
      return [{ ...p, who }];
    });
  }, [model]);
  const avatars = useOpponentAvatars(people.map((p) => p.who?.name));

  const isGM = profile?.title === "GM";
  const gold = isGM || gmMode;
  const accent = gold ? GM_GOLD : accentFor(active?.key ?? "blitz");

  const say = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast((t) => (t === message ? null : t)), 2600);
  }, []);

  const unlockGm = useCallback(() => {
    setGmMode((on) => {
      say(on ? "Back to normal" : "♔ Grandmaster mode");
      return !on;
    });
    navigator.vibrate?.([30, 40, 30]);
    burstPieces(window.innerWidth / 2, window.innerHeight / 3, 18);
  }, [say]);
  useKonami(unlockGm);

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
  if (!loading && !userNotFound && (!hasEnoughGamesInAnyTimeClass(games) || (model && !active))) {
    return <ErrorPage username={username} message="Not Enough Games" suggestion="Sorry, you haven't played enough games to generate statistics. Play more games to unlock your chess insights and fun facts!" />;
  }

  const root = { "--accent": accent } as CSSProperties;

  if (!model || !active) {
    return (
      <div className={s.aura} style={root}>
        <Backdrop />
        <AuraLoading progress={progress} />
      </div>
    );
  }

  const onOrbTap = () => {
    const now = Date.now();
    taps.current = [...taps.current.filter((t) => now - t < 2500), now];
    if (taps.current.length >= SECRET_TAPS) {
      taps.current = [];
      unlockGm();
    }
    setShowBest((b) => !b);
    navigator.vibrate?.(8);
    if (orbHint) orbHintDone();
  };

  const change = monthChange(active);
  const streak = currentWinStreak(games);
  const name = profile?.username || username;
  const since = model.totals.firstGame ? new Date(model.totals.firstGame).getUTCFullYear() : null;
  const label = cap(active.key);
  const piece = rankFor(showBest ? active.best : active.current).rank;
  const d = discoveries;

  return (
    <div className={s.aura} style={root} data-gm={gold}>
      <Backdrop />
      <Toast message={toast} />

      <div className={s.shell}>
        <header className={`${s.topBar} ${s.enter}`}>
          {profile?.avatar ? <img className={s.avatar} src={profile.avatar} alt="" /> : <div className={s.avatar} />}
          <div className={s.who}>
            <div className={s.name}>
              {profile?.title && <span className={s.title}>{profile.title}</span>}
              <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
            </div>
            {since && <div className={s.since}>Playing since {since}</div>}
          </div>
          <Link to="/" className={s.iconBtn} aria-label="Look up someone else">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" />
            </svg>
          </Link>
        </header>

        <section className={s.hero}>
          <Orb
            className={s.enter}
            fire={streak >= 3}
            label={`${label} rating ${active.current}. Tap to see your best.`}
            onTap={onOrbTap}
            onLongPress={(x, y) => burstPieces(x, y)}
          >
            <div key={piece.glyph} className={`${s.orbPiece} ${s.promote}`} aria-hidden="true">{piece.glyph}</div>
            <div className={`${s.orbValue} ${s.num}`}>
              <Rolling value={showBest ? active.best : active.current} />
            </div>
            <div className={s.orbLabel}>{showBest ? `Best ${active.key} ever` : `${label} rating`}</div>
          </Orb>

          {model.classes.length > 1 && (
            <div className={s.enter} style={{ "--d": 1 } as CSSProperties}>
              <Segment
                label="Time control"
                value={active.key}
                onChange={(v) => { setSelected(v); setShowBest(false); }}
                options={model.classes.map((c) => ({ value: c.key, label: cap(c.key) }))}
              />
            </div>
          )}

          <div className={`${s.delta} ${s.enter}`} style={{ "--d": 2 } as CSSProperties}>
            {change !== null && change !== 0 && (
              <span><span className={change > 0 ? s.up : s.down}>{change > 0 ? "▲" : "▼"} {fmt(Math.abs(change))}</span> in 30 days</span>
            )}
            {change === 0 && <span>Same as 30 days ago</span>}
            {change !== null && <span className={s.dot} />}
            <span>{plural(active.games, "game")}</span>
            {streak >= 3 && <span className={s.streakChip}>🔥 {streak} wins in a row</span>}
          </div>

          <div className={s.enter} style={{ "--d": 2 } as CSSProperties}>
            <PromotionBar rating={active.current} onOpen={() => setRanksOpen(true)} />
          </div>

          {orbHint && <Hint>Tap the orb</Hint>}
        </section>

        <div className={s.main}>
          <div className={s.enter} style={{ "--d": 3 } as CSSProperties}>
            <AuraChart key={active.key} series={active.series} accent={accent} />
          </div>

          <div className={s.enter} style={{ "--d": 4 } as CSSProperties}>
            <DiscoveryTiles tiles={tiles} />
          </div>

          {d?.colors && <div className={s.enter} style={{ "--d": 5 } as CSSProperties}><ColorDuel colors={d.colors} /></div>}

          {(d?.firstMove || d?.openings) && (
            <div className={s.enter} style={{ "--d": 6 } as CSSProperties}>
              <OpeningBook firstMove={d.firstMove} openings={d.openings} accent={accent} />
            </div>
          )}

          {d?.hours && <div className={s.enter} style={{ "--d": 7 } as CSSProperties}><PlayClock hours={d.hours} totalGames={games.length} /></div>}

          {d && (d.tilt || d.fatigue) && (
            <div className={s.enter} style={{ "--d": 8 } as CSSProperties}><MindCard tilt={d.tilt} fatigue={d.fatigue} /></div>
          )}

          <div className={s.enter} style={{ "--d": 9 } as CSSProperties}>
            <Record c={active} />
          </div>

          {people.length > 0 && (
            <section className={`${s.card} ${s.enter}`} style={{ "--d": 9 } as CSSProperties}>
              <div className={s.cardHead}>
                <div>
                  <div className={s.coord}>♘ · ♞</div>
                  <div className={s.cardTitle}>Your people</div>
                </div>
                <div className={s.cardNote}>Tap one</div>
              </div>
              <div className={s.people}>
                {people.map((p) => (
                  <button key={p.tag} className={s.person} onClick={() => setPerson(p.who)} style={{ "--ring": p.color } as CSSProperties}>
                    {avatars[p.who.name]
                      ? <img className={s.personPic} src={avatars[p.who.name]} alt="" />
                      : <span className={s.personPic}>{p.who.name[0].toUpperCase()}</span>}
                    <span className={s.personRole}>{p.role}</span>
                    <span className={s.personName}>{p.who.name}</span>
                  </button>
                ))}
              </div>
            </section>
          )}

          <Link
            to={`/profile/${encodeURIComponent(username)}/wrapped`}
            className={`${s.banner} ${s.enter}`}
            style={{ "--d": 10 } as CSSProperties}
            onClick={() => trackWrappedButtonClick(isMobile ? "mobile" : "desktop", username)}
          >
            <div>
              <div className={s.bannerTitle}>Your {WRAPPED_YEAR} Wrapped</div>
              <div className={s.bannerSub}>Your year in chess, in one minute</div>
            </div>
            <span className={s.bannerArrow} aria-hidden="true">→</span>
          </Link>

          <footer className={s.footer}>
            <Link to={`/profile/${encodeURIComponent(username)}/classic`}>Classic view</Link>
            <Link to={`/profile/${encodeURIComponent(username)}/hud`}>HUD view</Link>
          </footer>
        </div>
      </div>

      <Sheet open={ranksOpen} onClose={() => setRanksOpen(false)} label="Piece ranks">
        <RanksSheet rating={active.current} />
      </Sheet>

      <Sheet open={!!person} onClose={() => setPerson(null)} label={person ? `You and ${person.name}` : "Opponent"}>
        {person && <PersonSheet person={person} avatar={avatars[person.name]} onOpen={() => navigate(`/profile/${encodeURIComponent(person.name)}`)} />}
      </Sheet>
    </div>
  );
}

/** Win rate as one big number and one bar. Tap a part of the bar to see the count. */
function Record({ c }: { c: ClassReadout }) {
  const [on, setOn] = useState<"win" | "draw" | "loss" | null>(null);
  const parts = [
    { key: "win" as const, n: c.wins, color: "#34d399", word: "won" },
    { key: "draw" as const, n: c.draws, color: "#9a9aa6", word: "drawn" },
    { key: "loss" as const, n: c.losses, color: "#f87171", word: "lost" },
  ];
  return (
    <section className={s.card}>
      <div className={s.cardHead}>
        <div className={s.cardTitle}>Wins and losses</div>
        <div className={s.cardNote}>{cap(c.key)}</div>
      </div>
      <div className={s.recordRow}>
        <span className={`${s.big} ${s.num}`}><CountUp value={c.winRate} duration={1000} />%</span>
        <span className={s.cardNote}>of games won</span>
      </div>
      <div className={s.bar}>
        {parts.filter((p) => p.n > 0).map((p) => (
          <button
            key={p.key}
            className={`${s.barSeg} ${on === p.key ? s.barOn : ""}`}
            style={{ flex: p.n, background: p.color }}
            onClick={() => setOn(on === p.key ? null : p.key)}
            aria-label={`${fmt(p.n)} ${p.word}`}
          >
            <span className={s.num}>{fmt(p.n)}</span>
          </button>
        ))}
      </div>
      <div className={s.legend}>
        {parts.map((p) => <span key={p.key}><i style={{ background: p.color }} />{fmt(p.n)} {p.word}</span>)}
      </div>
    </section>
  );
}

function PersonSheet({ person, avatar, onOpen }: { person: OpponentContact; avatar?: string; onOpen: () => void }) {
  const verdict = person.score > 0.55 ? "You usually win" : person.score < 0.45 ? "They usually win" : "Dead even";
  return (
    <>
      <div className={s.sheetHead}>
        {avatar
          ? <img className={s.personPic} style={{ width: 56, height: 56, "--ring": "var(--accent)" } as CSSProperties} src={avatar} alt="" />
          : <span className={s.personPic} style={{ width: 56, height: 56, "--ring": "var(--accent)" } as CSSProperties}>{person.name[0].toUpperCase()}</span>}
        <div>
          <div className={s.sheetTitle}>{person.name}</div>
          <div className={s.cardNote}>{verdict} · last played {shortDate(person.lastPlayed)}</div>
        </div>
      </div>
      <div className={`${s.sheetStats} ${s.num}`}>
        <div><b className={s.up}>{fmt(person.wins)}</b><span>You won</span></div>
        <div><b>{fmt(person.draws)}</b><span>Draws</span></div>
        <div><b className={s.down}>{fmt(person.losses)}</b><span>They won</span></div>
      </div>
      <button className={s.primaryBtn} onClick={onOpen}>See {person.name}'s stats</button>
    </>
  );
}
