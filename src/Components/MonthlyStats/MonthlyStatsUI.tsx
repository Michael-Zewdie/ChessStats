import { useMemo } from "react";
import { useChessProfile } from "../../hooks/useChessProfile";
import { MonthlyStatsBox } from "./MonthlyStatsBox";
import MonthlyStatsSkeleton from "./skeleton/MonthlyStatsSkeleton";
import { hasEnoughGamesForTimeControl } from "../../lib/utils/gameFilters";
import { TIME_CONTROLS, type TimeControlKey } from "../../lib/config/gameThresholds";
import { monthlyStatsService } from "../../lib/services/monthlyStatsService";
import type { GameData } from "./RatingProgressionChart/RatingProgressionChart";
import type { ChessGame } from "../../Types/index";


interface MonthlyStatsUIProps {
  username?: string;
  games?: ChessGame[];
  gamesLoading?: boolean;
}

export default function MonthlyStatsUI({ username, games, gamesLoading = false }: MonthlyStatsUIProps) {
  const { profile, country } = useChessProfile(username);

  const timeClassStats = useMemo(
    () => (games ? monthlyStatsService.getTimeClassStats(games) : {}),
    [games]
  );

  // Only show time classes with enough games
  const filteredChartData = useMemo(() => {
    const filtered: Record<string, GameData[]> = {};
    if (!games) return filtered;

    Object.entries(monthlyStatsService.toChartData(games)).forEach(([timeClass, data]) => {
      const timeControlKey = Object.entries(TIME_CONTROLS).find(
        ([, value]) => value.replace('chess_', '') === timeClass
      )?.[0] as TimeControlKey;

      if (timeControlKey && hasEnoughGamesForTimeControl(games, timeControlKey)) {
        filtered[timeClass] = data;
      }
    });
    return filtered;
  }, [games]);

  if (gamesLoading) return <MonthlyStatsSkeleton />;
  if (!Object.keys(filteredChartData).length) return null;

  return (
    <MonthlyStatsBox
      chartData={filteredChartData}
      timeClassStats={timeClassStats}
      profile={profile || undefined}
      country={country}
      username={username}
    />
  );
}
