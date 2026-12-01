import { forwardRef } from "react";
import type { ChessProfile } from "../../Types/index";
import type { WrappedStats } from "../../lib/services/WrappedService";
import type { WinChain } from "../../lib/services/WinChainService";
import { getCountryFlag } from "../../lib/utils/countryFlag";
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

const n = (value: number) => value.toLocaleString("en-US");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

function Tile({ emoji, label, value, detail }: { emoji: string; label: string; value: string; detail: string }) {
  return (
    <div className={styles.tile}>
      <div className={styles.tileLabel}>{emoji} {label}</div>
      <div className={styles.tileValue}>{value}</div>
      <div className={styles.tileDetail}>{detail}</div>
    </div>
  );
}

/** Long chains show the first and last two steps with the middle collapsed, so the card never overflows. */
function visibleSteps(links: WinChain["links"]): { link?: WinChain["links"][number]; hidden?: number }[] {
  if (links.length <= 4) return links.map((link) => ({ link }));
  return [{ link: links[0] }, { hidden: links.length - 3 }, { link: links[links.length - 2] }, { link: links[links.length - 1] }];
}

function ChainSummary({ chain, username, siteUrl }: { chain: WinChain | null; username: string; siteUrl: string }) {
  if (chain?.isGM) {
    return (
      <div className={styles.chain}>
        <div className={styles.chainTitle}>🔗 Win chain</div>
        <div className={styles.chainHeadline}>You <em>are</em> the GM.</div>
      </div>
    );
  }
  if (!chain || chain.links.length === 0) {
    return (
      <div className={styles.chain}>
        <div className={styles.chainTitle}>🔗 Win chain</div>
        <div className={styles.chainHeadline}>How many wins are you from a GM?</div>
        <div className={styles.chainHint}>Find out at {siteUrl}</div>
      </div>
    );
  }
  const last = chain.links[chain.links.length - 1];
  const headline = chain.reachedGM
    ? <>{chain.links.length} {chain.links.length === 1 ? "win" : "wins"} from <span className={styles.gold}>GM {last.loser}</span></>
    : <>{chain.links.length} {chain.links.length === 1 ? "win" : "wins"} up to a <span className={styles.gold}>{n(last.loserRating)}</span></>;

  return (
    <div className={styles.chain}>
      <div className={styles.chainTitle}>🔗 Win chain{chain.reachedGM ? " to a GM" : ""}</div>
      <div className={`${styles.chainHeadline} ${last.loser.length > 12 ? styles.chainHeadlineLong : ""}`}>{headline}</div>
      <div className={`${styles.chainPath} ${chain.links.length > 2 ? styles.chainCompact : ""}`}>
        <span className={`${styles.chainPill} ${styles.chainPillYou}`}>{username}</span>
        {visibleSteps(chain.links).map((step, i) => {
          const isGM = chain.reachedGM && step.link === chain.links[chain.links.length - 1];
          return (
            <span key={i} className={styles.chainStep}>
              <span className={styles.chainArrow}>›</span>
              {step.link ? (
                <span className={`${styles.chainPill} ${isGM ? styles.chainPillGM : ""}`}>
                  {isGM ? "GM " : ""}{step.link.loser} <small>{n(step.link.loserRating)}</small>
                </span>
              ) : (
                <span className={styles.chainPill}>+{step.hidden} more</span>
              )}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** The shareable card, always laid out at CARD_WIDTH x CARD_HEIGHT pixels. */
export const WrappedCard = forwardRef<HTMLDivElement, WrappedCardProps>(function WrappedCard(
  { username, stats, profile, country, chain, siteUrl },
  ref
) {
  const delta = stats.ratingEnd - stats.ratingStart;
  const fallbackAvatar = `${import.meta.env.BASE_URL}default-avatar.png`;
  const avatar = profile?.avatar?.trim() || fallbackAvatar;

  return (
    <div ref={ref} className={styles.card}>
      <div className={styles.cardHeader}>
        <span className={styles.brand}>CHESSSTATS</span>
        <span className={styles.year}>{stats.year} Wrapped</span>
      </div>

      <div className={styles.player}>
        <img
          className={styles.avatar}
          src={avatar}
          alt=""
          crossOrigin="anonymous"
          onError={(e) => {
            if (!e.currentTarget.src.endsWith(fallbackAvatar)) e.currentTarget.src = fallbackAvatar;
          }}
        />
        <div>
          <div className={`${styles.username} ${(profile?.username || username).length > 14 ? styles.usernameLong : ""}`}>
            {profile?.username || username} <span className={styles.flag}>{getCountryFlag(country)}</span>
          </div>
          <div className={styles.subtle}>Played on {n(stats.playingDays)} days this year</div>
        </div>
      </div>

      <div className={styles.hero}>
        <div>
          <div className={styles.heroNumber}>{n(stats.totalGames)}</div>
          <div className={styles.heroLabel}>games played</div>
        </div>
        <div className={styles.record}>
          <div><span className={styles.win}>{n(stats.wins)}</span> wins</div>
          <div><span className={styles.loss}>{n(stats.losses)}</span> losses</div>
          <div><span className={styles.draw}>{n(stats.draws)}</span> draws</div>
          <div className={styles.subtle}>{stats.winRate}% win rate</div>
        </div>
      </div>

      <div className={styles.rating}>
        <span className={styles.ratingClass}>{cap(stats.topTimeClass)}</span>
        <span>{n(stats.ratingStart)} → {n(stats.ratingEnd)}</span>
        <span className={delta >= 0 ? styles.deltaUp : styles.deltaDown}>{delta >= 0 ? "+" : ""}{n(delta)}</span>
        <span className={styles.subtle}>peak {n(stats.ratingPeak)}</span>
      </div>

      <div className={styles.tiles}>
        <Tile emoji="😈" label="Nemesis" value={stats.nemesis?.opponent ?? "Nobody"} detail={stats.nemesis ? `beat you ${stats.nemesis.losses} times` : "no one beat you twice"} />
        <Tile emoji="🎯" label="Victim" value={stats.victim?.opponent ?? "Nobody"} detail={stats.victim ? `you beat them ${stats.victim.wins} times` : "no repeat wins"} />
        <Tile emoji="⚔️" label="Rival" value={stats.rival?.opponent ?? "Nobody"} detail={stats.rival ? `${n(stats.rival.games)} games together` : "no repeat opponent"} />
        <Tile emoji="🏆" label="Best win" value={stats.bestWin?.opponent ?? "None yet"} detail={stats.bestWin ? `+${n(stats.bestWin.ratingDiff)} rating gap` : "beat someone higher rated"} />
        <Tile emoji="🔥" label="Win streak" value={`${stats.longestWinStreak}`} detail="wins in a row" />
        {stats.topChild ? (
          <Tile emoji="👶" label="Adopted" value={stats.topChild.opponent} detail={`${stats.topChild.streakLength} straight wins`} />
        ) : (
          <Tile emoji="💪" label="Busiest day" value={stats.busiestDay ? `${stats.busiestDay.games} games` : "-"} detail={stats.busiestDay ? shortDate(stats.busiestDay.date) : ""} />
        )}
      </div>

      <ChainSummary chain={chain} username={profile?.username || username} siteUrl={siteUrl} />

      <div className={styles.footer}>{siteUrl}/profile/{username}</div>
    </div>
  );
});
