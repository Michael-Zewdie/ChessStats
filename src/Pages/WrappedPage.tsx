import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useChessGames } from "../hooks/useChessGames";
import { useChessProfile } from "../hooks/useChessProfile";
import { useWinChain } from "../hooks/useWinChain";
import { WrappedService, MIN_WRAPPED_GAMES } from "../lib/services/WrappedService";
import { WrappedCard, CARD_WIDTH, CARD_HEIGHT } from "../Components/Wrapped/WrappedCard";
import { WinChainPanel } from "../Components/Wrapped/WinChainPanel";
import { renderPng, shareOrDownload } from "../lib/utils/shareImage";
import { trackFeature } from "../lib/utils/analytics";
import styles from "../Components/Wrapped/Wrapped.module.css";

/** Shows the fixed-size card scaled down to the available width. */
function ScaledPreview({ children }: { children: ReactNode }) {
  const outer = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  useLayoutEffect(() => {
    const el = outer.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / CARD_WIDTH);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={outer} className={styles.preview} style={{ height: CARD_HEIGHT * scale }}>
      <div className={styles.previewInner} style={{ transform: `scale(${scale})` }}>{children}</div>
    </div>
  );
}

export default function WrappedPage() {
  const { username = "" } = useParams<{ username: string }>();
  const [params] = useSearchParams();
  const year = Number(params.get("year")) || WrappedService.defaultYear();

  const { games, loading } = useChessGames(username);
  const { profile, country } = useChessProfile(username);
  const winChain = useWinChain(username, games);
  const stats = useMemo(() => (loading ? null : WrappedService.compute(games, year)), [games, loading, year]);

  const cardRef = useRef<HTMLDivElement>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);
  const siteUrl = window.location.host;

  useEffect(() => {
    document.title = `${username} · ${year} Wrapped`;
  }, [username, year]);

  useEffect(() => {
    if (stats) trackFeature("view_wrapped", username);
  }, [stats, username]);

  const handleShare = async () => {
    if (!cardRef.current) return;
    setExporting(true);
    setExportError(false);
    try {
      const blob = await renderPng(cardRef.current, CARD_WIDTH, CARD_HEIGHT);
      const outcome = await shareOrDownload(
        blob,
        `${username}-${year}-chessstats.png`,
        `My ${year} in chess`,
        `${window.location.origin}/profile/${username}/wrapped`
      );
      trackFeature(outcome === "shared" ? "share_wrapped" : "download_wrapped", username);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  };

  const search = () => {
    trackFeature("search_win_chain", username);
    winChain.search();
  };

  const topBar = (
    <div className={styles.topBar}>
      <Link to={`/profile/${username}`} className={styles.backLink}>← Back to stats</Link>
    </div>
  );

  if (loading) {
    return (
      <div className={styles.page}>
        {topBar}
        <div className={styles.progress} style={{ marginTop: "30vh" }}>
          <div className={styles.spinner} />
          <span>Unwrapping {username}'s {year}…</span>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className={styles.page}>
        {topBar}
        <section className={styles.panel} style={{ marginTop: "20vh", textAlign: "center" }}>
          <h2 className={styles.panelTitle}>Not enough {year} games yet</h2>
          <p className={styles.panelText}>
            Wrapped needs at least {MIN_WRAPPED_GAMES} standard games played in {year}.
          </p>
        </section>
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {topBar}

      <ScaledPreview>
        <WrappedCard
          ref={cardRef}
          username={username}
          stats={stats}
          profile={profile}
          country={country}
          chain={winChain.chain}
          siteUrl={siteUrl}
        />
      </ScaledPreview>

      <div className={styles.actions}>
        <button className={styles.primaryButton} onClick={handleShare} disabled={exporting}>
          {exporting ? "Rendering…" : "Share / download image"}
        </button>
      </div>
      {exportError && <p className={styles.note}>Couldn't create the image in this browser. A screenshot works too.</p>}

      <WinChainPanel
        chain={winChain.chain}
        status={winChain.status}
        progress={winChain.progress}
        onSearch={search}
        onKeepSearching={() => {
          trackFeature("continue_win_chain", username);
          winChain.keepSearching();
        }}
      />
      <p className={styles.note}>Your win chain appears on the card once it's found.</p>
    </div>
  );
}
