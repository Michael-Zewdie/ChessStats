import { forwardRef, type CSSProperties } from "react";
import type { ChessProfile } from "../../Types/index";
import type { WrappedStats } from "../../lib/services/WrappedService";
import type { WinChain } from "../../lib/services/WinChainService";
import { getCountryFlag } from "../../lib/utils/countryFlag";
import { Sparkline } from "./Sparkline";
import { ActivityBars, ClimbChart, PersonBadge, RecordRing } from "./CardCharts";
import { GM_GOLD, MONTHS, accentFor, cap, fmt, plural } from "./theme";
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
  /** Avatar URLs of the nemesis, victim and rival, keyed by username. */
  avatars?: Record<string, string>;
  /** Live preview: hovering charts reveals details. Off for the exported image. */
  interactive?: boolean;
}

function ChainBlock({ chain, username, siteUrl, interactive }: { chain: WinChain | null; username: string; siteUrl: string; interactive?: boolean }) {
  if (chain?.isGM) {
    return <div className={styles.chainHeadline}><span style={{ color: GM_GOLD }}>♔</span> You are the grandmaster.</div>;
  }
  if (!chain || chain.links.length === 0) {
    return (
      <div className={styles.chainEmpty}>
        <div className={styles.chainHeadline}>How many wins are you from a GM?</div>
        <div className={styles.chainHint}>Find your climb at {siteUrl}</div>
      </div>
    );
  }
  const last = chain.links[chain.links.length - 1];
  return (
    <>
      <div className={`${styles.chainHeadline} ${chain.reachedGM && last.loser.length > 14 ? styles.chainHeadlineLong : ""}`}>
        {plural(chain.links.length, "win")} {chain.reachedGM
          ? <>from <span style={{ color: GM_GOLD }}>GM {last.loser}</span></>
          : <>up to a {fmt(last.loserRating)}</>}
      </div>
      <ClimbChart chain={chain} username={username} interactive={interactive} />
    </>
  );
}

/** The shareable card, always laid out at CARD_WIDTH x CARD_HEIGHT pixels. */
export const WrappedCard = forwardRef<HTMLDivElement, WrappedCardProps>(function WrappedCard(
  { username, stats, profile, country, chain, siteUrl, avatars = {}, interactive = false },
  ref
) {
  const accent = accentFor(stats.topTimeClass);
  const delta = stats.ratingEnd - stats.ratingStart;
  const fallbackAvatar = `${import.meta.env.BASE_URL}default-avatar.png`;
  const avatar = profile?.avatar?.trim() || fallbackAvatar;
  const name = profile?.username || username;

  return (
    <div ref={ref} className={`${styles.card} ${interactive ? styles.live : ""}`} style={{ "--accent": accent } as CSSProperties}>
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
        <div className={styles.ratingHead}>
          <div>
            <div className={styles.label}>{cap(stats.topTimeClass)} rating</div>
            <div className={styles.ratingValue}>{fmt(stats.ratingEnd)}</div>
          </div>
          <div className={delta >= 0 ? styles.up : styles.down}>
            {delta >= 0 ? "▲" : "▼"} {fmt(Math.abs(delta))} this year
          </div>
        </div>
        <div className={styles.chart}>
          <Sparkline
            series={stats.ratingSeries}
            year={stats.year}
            accent={accent}
            width={912}
            height={160}
            strokeWidth={5}
            interactive={interactive}
            tipClassName={styles.chartTip}
            peakLabelSize={24}
          />
          <div className={styles.axis}>{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
        </div>
      </section>

      <section className={styles.duo}>
        <RecordRing wins={stats.wins} draws={stats.draws} losses={stats.losses} interactive={interactive} size={200} thickness={24} />
        <ActivityBars counts={stats.gamesByMonth} total={stats.totalGames} interactive={interactive} />
      </section>

      <section>
        <div className={styles.label}>Your people</div>
        <div className={styles.people}>
          <PersonBadge role="Nemesis" record={stats.nemesis} avatar={stats.nemesis ? avatars[stats.nemesis.opponent] : undefined} accent="#f87171" />
          <PersonBadge role="Victim" record={stats.victim} avatar={stats.victim ? avatars[stats.victim.opponent] : undefined} accent="#34d399" />
          <PersonBadge role="Rival" record={stats.rival} avatar={stats.rival ? avatars[stats.rival.opponent] : undefined} accent={accent} />
        </div>
      </section>

      <section>
        <div className={styles.label}>Win chain</div>
        <ChainBlock chain={chain} username={name} siteUrl={siteUrl} interactive={interactive} />
      </section>

      <footer className={styles.footer}>{siteUrl}/profile/{username}</footer>
    </div>
  );
});
