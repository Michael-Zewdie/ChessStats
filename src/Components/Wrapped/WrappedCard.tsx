import { forwardRef, type CSSProperties } from "react";
import type { ChessProfile } from "../../Types/index";
import type { WrappedStats } from "../../lib/services/WrappedService";
import type { WinChain } from "../../lib/services/WinChainService";
import { getCountryFlag } from "../../lib/utils/countryFlag";
import { accentFor, cap, fmt, plural, shortDate } from "./theme";
import styles from "./Wrapped.module.css";

export const CARD_WIDTH = 1080;
export const CARD_HEIGHT = 1350;

interface WrappedCardProps {
  username: string;
  stats: WrappedStats;
  profile: ChessProfile | null;
  country: string | null;
  chain: WinChain | null;
  siteUrl: string;
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={styles.row}>
      <div className={styles.rowLabel}>{label}</div>
      <div className={`${styles.rowValue} ${muted ? styles.rowMuted : ""}`}>{value}</div>
    </div>
  );
}

/** Long chains keep the first and last two names with the middle collapsed. */
function chainNames(chain: WinChain, username: string): string[] {
  const losers = chain.links.map((l) => l.loser);
  if (chain.reachedGM) losers[losers.length - 1] = `GM ${losers[losers.length - 1]}`;
  const shown = losers.length <= 4 ? losers : [losers[0], `+${losers.length - 3}`, ...losers.slice(-2)];
  return [username, ...shown];
}

function Chain({ chain, username, siteUrl }: { chain: WinChain | null; username: string; siteUrl: string }) {
  if (chain?.isGM) {
    return <div className={styles.chainHeadline}>You are the grandmaster.</div>;
  }
  if (!chain || chain.links.length === 0) {
    return (
      <>
        <div className={styles.chainHeadline}>How many wins are you from a GM?</div>
        <div className={styles.chainPath}>Find out at {siteUrl}</div>
      </>
    );
  }
  const last = chain.links[chain.links.length - 1];
  const names = chainNames(chain, username);
  return (
    <>
      <div className={`${styles.chainHeadline} ${chain.reachedGM && last.loser.length > 14 ? styles.chainHeadlineLong : ""}`}>
        {plural(chain.links.length, "win")} {chain.reachedGM
          ? <>from <span className={styles.gold}>GM {last.loser}</span></>
          : <>up to a {fmt(last.loserRating)}</>}
      </div>
      <div className={styles.chainPath}>
        {names.map((name, i) => (
          <span key={i} className={`${styles.chainName} ${i === names.length - 1 ? styles.chainEnd : ""} ${/^\+\d+$/.test(name) ? styles.chainFixed : ""}`}>
            {i > 0 && <span className={styles.chainArrow}>→</span>}
            <span className={styles.chainText}>{name}</span>
          </span>
        ))}
      </div>
    </>
  );
}

/** The shareable card, always laid out at CARD_WIDTH x CARD_HEIGHT pixels. */
export const WrappedCard = forwardRef<HTMLDivElement, WrappedCardProps>(function WrappedCard(
  { username, stats, profile, country, chain, siteUrl },
  ref
) {
  const accent = accentFor(stats.topTimeClass);
  const delta = stats.ratingEnd - stats.ratingStart;
  const fallbackAvatar = `${import.meta.env.BASE_URL}default-avatar.png`;
  const avatar = profile?.avatar?.trim() || fallbackAvatar;
  const name = profile?.username || username;

  const third = stats.topChild
    ? { label: "Adopted", value: `${stats.topChild.opponent} · ${stats.topChild.streakLength} straight` }
    : { label: "Busiest day", value: stats.busiestDay ? `${plural(stats.busiestDay.games, "game")} · ${shortDate(stats.busiestDay.date)}` : "-" };

  return (
    <div ref={ref} className={styles.card} style={{ "--accent": accent } as CSSProperties}>
      <div className={styles.glow} aria-hidden="true" />

      <header className={styles.identity}>
        <img
          className={styles.avatar}
          src={avatar}
          alt=""
          crossOrigin="anonymous"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(fallbackAvatar)) e.currentTarget.src = fallbackAvatar;
          }}
        />
        <div className={styles.identityText}>
          <div className={`${styles.username} ${name.length > 14 ? styles.usernameLong : ""}`}>
            {name} <span className={styles.flag}>{getCountryFlag(country)}</span>
          </div>
          <div className={styles.eyebrow}>{stats.year} Wrapped</div>
        </div>
      </header>

      <section>
        <div className={styles.hero}>{fmt(stats.totalGames)}</div>
        <div className={styles.heroLabel}>games played</div>
      </section>

      <section className={styles.pair}>
        <div>
          <div className={styles.label}>{cap(stats.topTimeClass)} rating</div>
          <div className={styles.keyValue}>{fmt(stats.ratingEnd)}</div>
          <div className={delta >= 0 ? styles.up : styles.down}>
            {delta >= 0 ? "+" : "−"}{fmt(Math.abs(delta))} this year
          </div>
        </div>
        <div>
          <div className={styles.label}>Win rate</div>
          <div className={styles.keyValue}>{stats.winRate}%</div>
          <div className={styles.muted}>{plural(stats.wins, "win")}</div>
        </div>
      </section>

      <section className={`${styles.pair} ${styles.divided}`}>
        <div>
          <div className={styles.label}>Your people</div>
          <Row label="Nemesis" value={stats.nemesis?.opponent ?? "Nobody yet"} muted={!stats.nemesis} />
          <Row label="Victim" value={stats.victim?.opponent ?? "Nobody yet"} muted={!stats.victim} />
          <Row label="Rival" value={stats.rival?.opponent ?? "Nobody yet"} muted={!stats.rival} />
        </div>
        <div>
          <div className={styles.label}>Highlights</div>
          <Row
            label="Best win"
            value={stats.bestWin ? `${stats.bestWin.opponent} · +${fmt(stats.bestWin.ratingDiff)}` : "Still coming"}
            muted={!stats.bestWin}
          />
          <Row label="Win streak" value={`${plural(stats.longestWinStreak, "game")} in a row`} />
          <Row label={third.label} value={third.value} />
        </div>
      </section>

      <section className={styles.divided}>
        <div className={styles.label}>Win chain</div>
        <Chain chain={chain} username={name} siteUrl={siteUrl} />
      </section>

      <footer className={styles.footer}>{siteUrl}/profile/{username}</footer>
    </div>
  );
});
