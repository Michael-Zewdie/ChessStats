import { useParams, useNavigate } from "react-router-dom";
import BasicStatsUI from "../Components/BasicStats/BasicStatsUI.tsx";
import MonthlyStatsUI from "../Components/MonthlyStats/MonthlyStatsUI.tsx";
import ChessStatsBoxUI from "../Components/AdvancedStats/AdvancedStatsUI.tsx";
import ErrorPage from "./ErrorPage.tsx";   
import { useChessGames } from "../hooks/useChessGames";
import { useIsMobile } from "../hooks/useIsMobile.ts";
import { hasEnoughGamesInAnyTimeClass } from "../lib/utils/gameFilters";
import { useEffect } from "react";
import { useAnalytics } from "../hooks/useAnalytics";


export default function Dashboard() {
    const { username } = useParams<{ username: string }>();
    const isMobile = useIsMobile();
    const navigate = useNavigate();
    const { trackProfileView, trackError } = useAnalytics();
    
    const { games, loading: gamesLoading, userNotFound, error: gamesError } = useChessGames(username);

    // Track successful profile views
    useEffect(() => {
        if (username && games && games.length > 0 && !gamesLoading) {
            trackProfileView(username);
        }
    }, [username, games, gamesLoading, trackProfileView]);

    // Redirect to error page if user doesn't exist
    useEffect(() => {
        if (userNotFound && username) {
            trackError('user_not_found', `User ${username} not found`);
            navigate(`/error?username=${encodeURIComponent(username)}&message=${encodeURIComponent('User not found')}&suggestion=${encodeURIComponent('Please check the username spelling or try a different Chess.com user.')}`);
        }
    }, [userNotFound, username, navigate, trackError]);

    // Set document title to the current username
    useEffect(() => {
        if (username) {
            document.title = username;
        }
    }, [username]);

    if (!gamesLoading && gamesError && !userNotFound) {
        return <ErrorPage 
            username={username}
            message="Couldn't reach Chess.com"
            suggestion="Chess.com didn't answer just now. Please try again in a moment."
        />;
    }

    // Once games have loaded, users without enough games in any time_class get a fallback
    // (this also covers an empty games array).
    if (!gamesLoading && !hasEnoughGamesInAnyTimeClass(games)) {
        return <ErrorPage 
            username={username}
            message="Not Enough Games"
            suggestion="Sorry, you haven't played enough games to generate statistics. Play more games to unlock your chess insights and fun facts!"
        />;
    }

    // While games load, each section renders its own skeleton.
    if (isMobile) {
        return <ChessStatsBoxUI username={username} games={games} gamesLoading={gamesLoading} />;
    }

    return (
        <div className="responsive-dashboard">
            <div className="stats-grid">
                <div className="monthly-stats">
                    <MonthlyStatsUI username={username} games={games} gamesLoading={gamesLoading} />
                </div>
                <div className="bottom-section">
                    <div className="basic-stats">
                        <BasicStatsUI username={username} games={games} gamesLoading={gamesLoading} />
                    </div>
                    <div className="chess-stats">
                        <ChessStatsBoxUI username={username} games={games} gamesLoading={gamesLoading} />
                    </div>
                </div>
            </div>
        </div>
    );
}