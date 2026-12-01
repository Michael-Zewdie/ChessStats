import type { WinChain, WinChainProgress } from "../../lib/services/WinChainService";
import styles from "./Wrapped.module.css";

interface WinChainPanelProps {
  chain: WinChain | null;
  status: "idle" | "searching" | "done" | "error";
  progress: WinChainProgress | null;
  onSearch: () => void;
  onKeepSearching: () => void;
}

const n = (value: number) => value.toLocaleString("en-US");
const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });

export function WinChainPanel({ chain, status, progress, onSearch, onKeepSearching }: WinChainPanelProps) {
  if (status === "searching") {
    const furthest = progress?.furthest.at(-1);
    return (
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>🔗 Searching for your win chain…</h2>
        <div className={styles.progress}>
          <div className={styles.spinner} />
          <span>
            {progress ? <>Hop {progress.hop}: checking <strong>{progress.checking}</strong>'s games</> : "Loading the GM list"}
          </span>
        </div>
        {furthest && (
          <p className={styles.panelText} style={{ marginTop: "0.75rem", marginBottom: 0 }}>
            Furthest so far: {furthest.loser} ({n(furthest.loserRating)}) in {progress!.furthest.length} {progress!.furthest.length === 1 ? "win" : "wins"}
          </p>
        )}
      </section>
    );
  }

  if (chain?.isGM) {
    return (
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>🔗 You're a GM</h2>
        <p className={styles.panelText}>Every win chain ends with you.</p>
      </section>
    );
  }

  if (!chain || status === "error") {
    return (
      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>🔗 Win chain to a GM</h2>
        <p className={styles.panelText}>
          {status === "error"
            ? "Couldn't reach Chess.com just now. Give it another try."
            : "You beat someone, who beat someone, who beat a grandmaster. This follows your best wins upward through other players' recent games, so it can take up to a minute."}
        </p>
        <button className={styles.primaryButton} style={{ width: "100%" }} onClick={onSearch}>
          Find my chain
        </button>
      </section>
    );
  }

  const last = chain.links.at(-1);
  return (
    <section className={styles.panel}>
      <h2 className={styles.panelTitle}>
        {chain.reachedGM
          ? `🔗 ${chain.links.length} ${chain.links.length === 1 ? "win" : "wins"} from GM ${last!.loser}`
          : last
            ? `🔗 ${chain.links.length} ${chain.links.length === 1 ? "win" : "wins"} up to a ${n(last.loserRating)}, no GM yet`
            : "🔗 No chain found"}
      </h2>
      {chain.links.length > 0 && (
        <ol className={styles.links}>
          {chain.links.map((link, i) => (
            <li key={i} className={styles.linkRow}>
              <span>
                <strong>{link.winner}</strong> <span className={styles.muted}>beat</span>{" "}
                <strong>{chain.reachedGM && i === chain.links.length - 1 ? "GM " : ""}{link.loser}</strong>{" "}
                <span className={styles.muted}>({n(link.loserRating)} · {link.timeClass} · {day(link.date)})</span>
              </span>
              {link.gameUrl && <a href={link.gameUrl} target="_blank" rel="noopener noreferrer">View game</a>}
            </li>
          ))}
        </ol>
      )}
      {!chain.reachedGM && chain.links.length > 0 && (
        <button className={styles.primaryButton} style={{ width: "100%" }} onClick={onKeepSearching}>
          Keep searching
        </button>
      )}
      {(chain.reachedGM || chain.links.length === 0) && (
        <button className={styles.secondaryButton} style={{ width: "100%" }} onClick={onSearch}>
          Search again
        </button>
      )}
    </section>
  );
}
