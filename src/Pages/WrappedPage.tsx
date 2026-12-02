import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useChessGames } from "../hooks/useChessGames";
import { useChessProfile } from "../hooks/useChessProfile";
import { useWinChain } from "../hooks/useWinChain";
import { useOpponentAvatars } from "../hooks/useOpponentAvatars";
import { WrappedService, MIN_WRAPPED_GAMES } from "../lib/services/WrappedService";
import { WrappedCard, CARD_WIDTH, CARD_HEIGHT } from "../Components/Wrapped/WrappedCard";
import { WrappedStory } from "../Components/Wrapped/WrappedStory";
import { BoardBackground } from "../Components/Wrapped/BoardBackground";
import { accentFor } from "../Components/Wrapped/theme";
import { renderPng, shareOrDownload } from "../lib/utils/shareImage";
import { trackFeature } from "../lib/utils/analytics";
import styles from "../Components/Wrapped/Story.module.css";

export default function WrappedPage() {
  const { username = "" } = useParams<{ username: string }>();
  const [params] = useSearchParams();
  const year = Number(params.get("year")) || WrappedService.defaultYear();

  const { games, loading, userNotFound, error: gamesError } = useChessGames(username);
  const { profile, country } = useChessProfile(username);
  const winChain = useWinChain(username, games);
  const stats = useMemo(() => (loading ? null : WrappedService.compute(games, year)), [games, loading, year]);
  const avatars = useOpponentAvatars([stats?.nemesis?.opponent, stats?.victim?.opponent, stats?.rival?.opponent]);

  const exportRef = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const siteUrl = window.location.host;
  const accent = accentFor(stats?.topTimeClass ?? "blitz");

  useEffect(() => {
    document.title = `${username} · ${year} Wrapped`;
  }, [username, year]);

  useEffect(() => {
    if (stats) trackFeature("view_wrapped", username);
  }, [stats, username]);

  const handleSave = async () => {
    if (!exportRef.current) return;
    setSaving(true);
    setSaveError(false);
    try {
      const blob = await renderPng(exportRef.current, CARD_WIDTH, CARD_HEIGHT);
      const outcome = await shareOrDownload(
        blob,
        `${username}-${year}-chessstats.png`,
        `My ${year} in chess`,
        `${window.location.origin}/profile/${username}/wrapped`
      );
      trackFeature(outcome === "shared" ? "share_wrapped" : "download_wrapped", username);
    } catch {
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !stats) {
    return (
      <div className={styles.story} style={{ "--accent": accent } as CSSProperties}>
        <BoardBackground accent={accent} />
        <div className={styles.vignette} />
        <div className={styles.center}>
          {loading ? (
            <>
              <div className={styles.spinner} />
              <p className={styles.sub}>Unwrapping {username}'s {year}…</p>
            </>
          ) : (
            <>
              <div className={styles.kicker}>{year} Wrapped</div>
              <h1 className={styles.headline}>
                {userNotFound ? "User not found" : gamesError ? "Couldn't reach Chess.com" : `Not enough ${year} games yet`}
              </h1>
              <p className={styles.sub}>
                {userNotFound
                  ? `There's no Chess.com player called "${username}". Check the spelling.`
                  : gamesError
                    ? "Chess.com didn't answer just now. Please try again in a moment."
                    : `Wrapped needs at least ${MIN_WRAPPED_GAMES} standard games played in ${year}.`}
              </p>
              <Link to={`/profile/${username}`} className={styles.ghost} style={{ marginTop: "1rem" }}>Back to stats</Link>
            </>
          )}
        </div>
      </div>
    );
  }

  const cardProps = { username, stats, profile, country, chain: winChain.chain, siteUrl, avatars };

  return (
    <>
      <WrappedStory
        username={username}
        stats={stats}
        profile={profile}
        accent={accent}
        winChain={winChain}
        card={<WrappedCard {...cardProps} interactive />}
        onSave={handleSave}
        saving={saving}
        saveError={saveError}
        startAtCard={params.get("slide") === "card"}
      />
      {/* A still, full-size copy that the PNG export captures, untouched by the preview's tilt and scaling. */}
      <div className={styles.exportStage} aria-hidden="true">
        <WrappedCard ref={exportRef} {...cardProps} />
      </div>
    </>
  );
}
