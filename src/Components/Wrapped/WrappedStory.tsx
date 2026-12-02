import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import type { ChessProfile } from "../../Types/index";
import type { WrappedStats } from "../../lib/services/WrappedService";
import type { WinChain, WinChainProgress } from "../../lib/services/WinChainService";
import { useMagnetic } from "../../hooks/useMagnetic";
import { trackFeature } from "../../lib/utils/analytics";
import { BoardBackground } from "./BoardBackground";
import { CountUp } from "./CountUp";
import { Sparkline } from "./Sparkline";
import { TiltCard } from "./TiltCard";
import { ChainLadder, FlipCard, MonthBars, RecordBar, ScaledPreview, SpotlightTile } from "./StoryParts";
import { MONTHS, cap, fmt, plural, shortDate } from "./theme";
import styles from "./Story.module.css";

interface WinChainState {
  chain: WinChain | null;
  status: "idle" | "searching" | "done" | "error";
  progress: WinChainProgress | null;
  search: () => void;
  keepSearching: () => void;
}

interface WrappedStoryProps {
  username: string;
  stats: WrappedStats;
  profile: ChessProfile | null;
  accent: string;
  winChain: WinChainState;
  /** The interactive preview of the shareable card. */
  card: ReactNode;
  onSave: () => void;
  saving: boolean;
  saveError: boolean;
  startAtCard?: boolean;
}

const d = (n: number) => ({ "--d": n }) as CSSProperties;

export function WrappedStory({ username, stats, profile, accent, winChain, card, onSave, saving, saveError, startAtCard }: WrappedStoryProps) {
  const name = profile?.username || username;
  const canHover = typeof window !== "undefined" && window.matchMedia?.("(hover: hover)").matches;
  const fallbackAvatar = `${import.meta.env.BASE_URL}default-avatar.png`;
  const [copied, setCopied] = useState(false);

  const slides = useMemo(() => {
    const list: { id: string; content: ReactNode }[] = [];
    const delta = stats.ratingEnd - stats.ratingStart;
    const busiestMonth = stats.gamesByMonth.indexOf(Math.max(...stats.gamesByMonth));

    list.push({
      id: "intro",
      content: (
        <>
          <div className={`${styles.avatarRing} ${styles.rise}`} style={d(0)}>
            <img src={profile?.avatar?.trim() || fallbackAvatar} alt="" onError={(e) => { e.currentTarget.src = fallbackAvatar; }} />
          </div>
          <div className={`${styles.kicker} ${styles.rise}`} style={d(1)}>{stats.year} Wrapped</div>
          <h1 className={`${styles.headline} ${styles.rise}`} style={d(2)}>{name}'s year<br />in chess</h1>
          <p className={`${styles.hint} ${styles.rise}`} style={d(4)}>
            {canHover ? "Move your cursor around the board. Press → to begin." : "Tap Next to begin."}
          </p>
        </>
      ),
    });

    list.push({
      id: "games",
      content: (
        <>
          <div className={`${styles.kicker} ${styles.rise}`} style={d(0)}>This year you played</div>
          <div className={`${styles.big} ${styles.rise}`} style={d(1)}><CountUp value={stats.totalGames} /></div>
          <p className={`${styles.sub} ${styles.rise}`} style={d(2)}>games, on {plural(stats.playingDays, "different day")}</p>
          <div className={styles.rise} style={d(3)}><MonthBars counts={stats.gamesByMonth} /></div>
          <p className={`${styles.sub} ${styles.rise}`} style={d(4)}>
            {MONTHS[busiestMonth]} was your busiest month with <span className={styles.accentText}>{plural(stats.gamesByMonth[busiestMonth], "game")}</span>.
          </p>
        </>
      ),
    });

    list.push({
      id: "rating",
      content: (
        <>
          <div className={`${styles.kicker} ${styles.rise}`} style={d(0)}>{cap(stats.topTimeClass)} was your game</div>
          <h2 className={`${styles.headline} ${styles.rise}`} style={d(1)}>
            {fmt(stats.ratingStart)} → {fmt(stats.ratingEnd)}
            <span className={`${styles.chip} ${delta >= 0 ? styles.chipUp : styles.chipDown}`}>{delta >= 0 ? "+" : ""}{fmt(delta)}</span>
          </h2>
          <p className={`${styles.sub} ${styles.rise}`} style={d(2)}>
            Peak of <strong>{fmt(stats.ratingPeak)}</strong> across {plural(stats.topTimeClassGames, `${stats.topTimeClass} game`)}
          </p>
          <div className={`${styles.spark} ${styles.rise}`} style={d(3)} data-noswipe>
            <Sparkline series={stats.ratingSeries} year={stats.year} accent={accent} width={620} height={200} interactive />
          </div>
          <p className={`${styles.hint} ${styles.rise}`} style={d(4)}>{canHover ? "Run your cursor along the line." : "Drag along the line."}</p>
        </>
      ),
    });

    list.push({
      id: "record",
      content: (
        <>
          <div className={`${styles.kicker} ${styles.rise}`} style={d(0)}>Your record</div>
          <div className={`${styles.big} ${styles.rise}`} style={d(1)}><CountUp value={stats.winRate} />%</div>
          <p className={`${styles.sub} ${styles.rise}`} style={d(2)}>of your games ended in a win</p>
          <div className={styles.rise} style={d(3)}><RecordBar wins={stats.wins} losses={stats.losses} draws={stats.draws} /></div>
          <div className={`${styles.statRow} ${styles.rise}`} style={d(4)}>
            <div className={styles.stat}><strong className={styles.win}><CountUp value={stats.wins} delay={500} /></strong><span>wins</span></div>
            <div className={styles.stat}><strong className={styles.draw}><CountUp value={stats.draws} delay={500} /></strong><span>draws</span></div>
            <div className={styles.stat}><strong className={styles.loss}><CountUp value={stats.losses} delay={500} /></strong><span>losses</span></div>
          </div>
          <p className={`${styles.sub} ${styles.rise}`} style={d(5)}>
            Longest win streak: <span className={styles.accentText}>{plural(stats.longestWinStreak, "game")}</span> in a row
          </p>
        </>
      ),
    });

    const people = [
      stats.nemesis && { emoji: "😈", role: "Nemesis", h: stats.nemesis, big: `${stats.nemesis.losses}`, line: "times they beat you" },
      stats.victim && { emoji: "🎯", role: "Victim", h: stats.victim, big: `${stats.victim.wins}`, line: "times you beat them" },
      stats.rival && { emoji: "⚔️", role: "Rival", h: stats.rival, big: `${stats.rival.games}`, line: "games together" },
    ].filter(Boolean) as { emoji: string; role: string; h: NonNullable<WrappedStats["rival"]>; big: string; line: string }[];

    if (people.length) {
      list.push({
        id: "people",
        content: (
          <>
            <div className={`${styles.kicker} ${styles.rise}`} style={d(0)}>Your people</div>
            <h2 className={`${styles.headline} ${styles.rise}`} style={d(1)}>Every year has its characters</h2>
            <div className={styles.flipRow}>
              {people.map((p, i) => (
                <FlipCard
                  key={p.role}
                  index={i}
                  front={<>
                    <span className={styles.faceEmoji}>{p.emoji}</span>
                    <span className={styles.faceRole}>{p.role}</span>
                    <span className={styles.faceName}>{p.h.opponent}</span>
                  </>}
                  back={<>
                    <span className={styles.faceBig}>{p.big}</span>
                    <span className={styles.faceSmall}>{p.line}</span>
                    <span className={styles.faceSmall}>{p.h.wins}W · {p.h.draws}D · {p.h.losses}L overall</span>
                  </>}
                />
              ))}
            </div>
            <p className={`${styles.hint} ${styles.rise}`} style={d(5)}>{canHover ? "Hover a card to flip it." : "Tap a card to flip it."}</p>
          </>
        ),
      });
    }

    list.push({
      id: "highlights",
      content: (
        <>
          <div className={`${styles.kicker} ${styles.rise}`} style={d(0)}>Highlights</div>
          <h2 className={`${styles.headline} ${styles.rise}`} style={d(1)}>Moments worth remembering</h2>
          <div className={styles.tileGrid}>
            <SpotlightTile index={0}>
              <div className={styles.tileLabel}>🏆 Best win</div>
              <div className={styles.tileValue}>{stats.bestWin?.opponent ?? "Still coming"}</div>
              <div className={styles.tileDetail}>
                {stats.bestWin
                  ? <>+{fmt(stats.bestWin.ratingDiff)} rating gap in {stats.bestWin.timeClass}{stats.bestWin.gameUrl && <> · <a href={stats.bestWin.gameUrl} target="_blank" rel="noopener noreferrer">replay ↗</a></>}</>
                  : "Beat someone rated above you"}
              </div>
            </SpotlightTile>
            <SpotlightTile index={1}>
              <div className={styles.tileLabel}>💪 Busiest day</div>
              <div className={styles.tileValue}>{stats.busiestDay ? plural(stats.busiestDay.games, "game") : "-"}</div>
              <div className={styles.tileDetail}>{stats.busiestDay ? `on ${shortDate(stats.busiestDay.date)}` : ""}</div>
            </SpotlightTile>
            <SpotlightTile index={2}>
              {stats.topChild ? (
                <>
                  <div className={styles.tileLabel}>👶 Adopted</div>
                  <div className={styles.tileValue}>{stats.topChild.opponent}</div>
                  <div className={styles.tileDetail}>{stats.topChild.streakLength} straight wins in {stats.topChild.timeClass}</div>
                </>
              ) : (
                <>
                  <div className={styles.tileLabel}>🔥 Win streak</div>
                  <div className={styles.tileValue}>{stats.longestWinStreak}</div>
                  <div className={styles.tileDetail}>wins in a row</div>
                </>
              )}
            </SpotlightTile>
          </div>
        </>
      ),
    });

    list.push({ id: "chain", content: null });
    list.push({ id: "card", content: null });
    return list;
  }, [stats, profile, name, accent, canHover, fallbackAvatar]);

  const cardIndex = slides.length - 1;
  const [index, setIndex] = useState(startAtCard ? cardIndex : 0);
  const go = useCallback((i: number) => setIndex(Math.max(0, Math.min(slides.length - 1, i))), [slides.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") go(index + 1);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") go(index - 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    if (index === cardIndex) trackFeature("finish_wrapped", username);
  }, [index, cardIndex, username]);

  const swipe = useRef<{ x: number; y: number } | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  useMagnetic(nextRef, 0.35, 50);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/profile/${username}/wrapped`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const { chain, status, progress } = winChain;
  const lastLink = chain?.links.at(-1);
  const chainSlide = (
    <>
      <div className={`${styles.kicker} ${styles.rise}`} style={d(0)}>Win chain</div>
      <h2 className={`${styles.headline} ${styles.rise}`} style={d(1)}>
        {status === "searching" ? "Climbing…"
          : chain?.isGM ? "You are the grandmaster"
          : chain?.reachedGM ? <>{plural(chain.links.length, "win")} from <span style={{ color: "#fbbf24" }}>GM {lastLink?.loser}</span></>
          : chain && lastLink ? <>{plural(chain.links.length, "win")} up to a {fmt(lastLink.loserRating)}</>
          : "How many wins are you from a grandmaster?"}
      </h2>
      <p className={`${styles.sub} ${styles.rise}`} style={d(2)}>
        {status === "searching" ? "Following your best wins through other players' games."
          : status === "error" ? "Couldn't reach Chess.com just now."
          : chain?.reachedGM ? "You beat them, who beat them… all the way up. Click a name to see the game."
          : chain && lastLink ? "No GM yet. The trail can keep going."
          : "You beat someone, who beat someone, who beat a GM. Let's find your ladder."}
      </p>
      {(chain || status === "searching") && !chain?.isGM && (
        <ChainLadder username={name} chain={chain} status={status} progress={progress} />
      )}
      <div className={`${styles.actions} ${styles.rise}`} style={d(3)}>
        {status !== "searching" && (!chain || status === "error" || (chain.links.length === 0 && !chain.isGM)) && (
          <button className={styles.primary} onClick={() => { trackFeature("search_win_chain", username); winChain.search(); }}>
            {status === "error" ? "Try again" : "Find my chain"}
          </button>
        )}
        {status === "done" && chain && !chain.reachedGM && chain.links.length > 0 && (
          <button className={styles.primary} onClick={() => { trackFeature("continue_win_chain", username); winChain.keepSearching(); }}>
            Keep climbing
          </button>
        )}
      </div>
      {status !== "searching" && !chain && <p className={`${styles.hint} ${styles.rise}`} style={d(4)}>Takes up to a minute. You can keep going while it searches.</p>}
    </>
  );

  const cardSlide = (
    <>
      <div className={`${styles.kicker} ${styles.rise}`} style={d(0)}>Your {stats.year} card</div>
      <p className={`${styles.hint} ${styles.rise}`} style={{ ...d(0), marginTop: "0.5rem" }}>
        {canHover ? "Hover the charts to explore them." : "Tap the charts to explore them."}
      </p>
      <div className={styles.rise} style={d(1)}>
        <TiltCard maxTilt={5}>
          <ScaledPreview>{card}</ScaledPreview>
        </TiltCard>
      </div>
      <div className={`${styles.actions} ${styles.rise}`} style={d(2)}>
        <button className={styles.primary} onClick={onSave} disabled={saving}>{saving ? "Rendering…" : "Save image"}</button>
        <button className={styles.ghost} onClick={copyLink}>{copied ? "Link copied" : "Copy link"}</button>
        <button className={styles.ghost} onClick={() => go(0)}>Replay</button>
      </div>
      {saveError && <p className={styles.hint}>Couldn't create the image in this browser. A screenshot works too.</p>}
      {!chain && <p className={styles.hint}>Find your win chain to add it to the card.</p>}
    </>
  );

  const current = slides[index];
  const content = current.id === "chain" ? chainSlide : current.id === "card" ? cardSlide : current.content;

  return (
    <div className={styles.story} style={{ "--accent": accent } as CSSProperties}>
      <BoardBackground accent={accent} />
      <div className={styles.vignette} />

      <header className={styles.top}>
        <div className={styles.progress} role="tablist" aria-label="Wrapped slides">
          {slides.map((s, i) => (
            <button
              key={s.id}
              role="tab"
              aria-selected={i === index}
              aria-label={`Slide ${i + 1}`}
              className={`${styles.seg} ${i < index ? styles.segDone : ""} ${i === index ? styles.segActive : ""}`}
              onClick={() => go(i)}
            >
              <span className={styles.segFill} />
            </button>
          ))}
        </div>
        <div className={styles.topRow}>
          <Link to={`/profile/${username}`} className={styles.topLink}>← Stats</Link>
          {index !== cardIndex && <button className={styles.topLink} onClick={() => go(cardIndex)}>Skip to card</button>}
        </div>
      </header>

      <main
        className={styles.stage}
        onPointerDown={(e) => {
          const el = e.target as HTMLElement;
          swipe.current = e.pointerType === "touch" && !el.closest("[data-noswipe]") ? { x: e.clientX, y: e.clientY } : null;
        }}
        onPointerUp={(e) => {
          const start = swipe.current;
          swipe.current = null;
          if (!start) return;
          const dx = e.clientX - start.x;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(e.clientY - start.y) * 1.5) go(index + (dx < 0 ? 1 : -1));
        }}
      >
        <section key={current.id} className={styles.slide} aria-live="polite">{content}</section>
      </main>

      <nav className={styles.nav}>
        {index > 0 ? <button className={styles.ghost} onClick={() => go(index - 1)}>Back</button> : <span className={styles.navSpacer} />}
        <span className={styles.counter}>{index + 1} / {slides.length}</span>
        {index < cardIndex ? (
          <button ref={nextRef} className={styles.primary} onClick={() => go(index + 1)}>
            {index === 0 ? "Begin" : "Next"}
          </button>
        ) : <span className={styles.navSpacer} />}
      </nav>
    </div>
  );
}
