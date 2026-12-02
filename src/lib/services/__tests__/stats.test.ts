import { describe, expect, it } from "vitest";
import type { ChessComGameRaw, ChessGame } from "../../../Types/index";
import { GameService } from "../gameService";
import { BestWinService } from "../FunStats/BestWinService";
import { WorstLossService } from "../FunStats/WorstLossService";
import { WinStreakService } from "../FunStats/WinStreakService";
import { LosingStreakService } from "../FunStats/LosingStreakService";
import { DedicationService } from "../FunStats/DedicationService";
import { RivalService } from "../FunStats/RivalService";
import { NemesisService } from "../FunStats/NemesisService";
import { VictimService } from "../FunStats/VictimService";
import { AdoptedService } from "../FunStats/AdoptedService";
import { WrappedService } from "../WrappedService";
import { isArchiveFinal } from "../../cache/archiveCache";
import { mapWithConcurrency } from "../../api/chessComApi";

const NOW = Date.UTC(2026, 11, 15);
const day = (iso: string) => Date.parse(iso) / 1000;

/** A raw Chess.com game from "me"'s point of view. */
function raw(opts: {
  me?: string; opp?: string; myRating?: number; oppRating?: number; white?: boolean;
  myResult?: string; oppResult?: string; at?: string; tc?: string; rules?: string; url?: string;
}): ChessComGameRaw {
  const { me = "me", opp = "opp", myRating = 1500, oppRating = 1500, white = true, myResult = "win", oppResult = "resigned",
    at = "2026-03-10T12:00:00Z", tc = "rapid", rules = "chess", url = `https://www.chess.com/game/live/${Math.random()}` } = opts;
  const mine = { username: me, rating: myRating, result: myResult };
  const theirs = { username: opp, rating: oppRating, result: oppResult };
  return { end_time: day(at), time_class: tc, rules, url, white: white ? mine : theirs, black: white ? theirs : mine };
}

/** A processed game, for stat services that take ChessGame[] directly. */
function game(opts: Partial<ChessGame> & { result: ChessGame["result"] }): ChessGame {
  return { opponent: "opp", userRating: 1500, opponentRating: 1500, date: "2026-03-10T12:00:00.000Z", time_class: "rapid", ...opts };
}

const parse = (games: ChessComGameRaw[], user = "me") => GameService.toChessGames(games, user, NOW);

describe("GameService.toChessGames (who you were, and who won)", () => {
  it("finds you as white or black, ignoring username case", () => {
    const [asWhite, asBlack] = parse([
      raw({ me: "Kyle_M", white: true, myRating: 1600, oppRating: 1400 }),
      raw({ me: "KYLE_m", white: false, myRating: 1610, oppRating: 1800, myResult: "checkmated", oppResult: "win" }),
    ], "kyle_m");
    expect(asWhite).toMatchObject({ result: "win", userRating: 1600, opponentRating: 1400, opponent: "opp" });
    expect(asBlack).toMatchObject({ result: "loss", userRating: 1610, opponentRating: 1800 });
  });

  it("maps every draw code to a draw", () => {
    const codes = ["agreed", "repetition", "stalemate", "insufficient", "50move", "timevsinsufficient"];
    const games = parse(codes.map((c) => raw({ myResult: c, oppResult: c })));
    expect(games.map((g) => g.result)).toEqual(codes.map(() => "draw"));
  });

  it("drops aborted games, which Chess.com doesn't count", () => {
    expect(parse([raw({ myResult: "aborted", oppResult: "aborted" })])).toHaveLength(0);
  });

  it("drops variants, games without ratings and games in the future", () => {
    expect(parse([
      raw({ rules: "chess960" }),
      raw({ oppRating: 0 }),
      raw({ at: "2027-01-01T00:00:00Z" }),
    ])).toHaveLength(0);
  });

  it("records how the game ended for the side that didn't win", () => {
    const [win, loss, draw] = parse([
      raw({ myResult: "win", oppResult: "abandoned" }),
      raw({ myResult: "timeout", oppResult: "win" }),
      raw({ myResult: "repetition", oppResult: "repetition" }),
    ]);
    expect([win.endReason, loss.endReason, draw.endReason]).toEqual(["abandoned", "timeout", "repetition"]);
  });

  it("normalizes usernames (Chess.com rejects trailing spaces and redirects capitals)", () => {
    expect(GameService.normalize("  Kyle_M ")).toBe("kyle_m");
  });
});

describe("BestWinService", () => {
  it("picks the highest-rated opponent beaten, in any time control", () => {
    const best = BestWinService.findBestWin([
      game({ result: "win", opponent: "a", opponentRating: 1700, userRating: 1600 }),
      game({ result: "win", opponent: "b", opponentRating: 1850, userRating: 1650, time_class: "blitz" }),
      game({ result: "loss", opponent: "c", opponentRating: 2400 }),
    ]);
    expect(best).toMatchObject({ opponent: "b", opponentRating: 1850, timeClass: "blitz", ratingDiff: 200 });
  });

  it("isn't fooled by a placeholder rating on a new account's first game (the 'best win against a 300' report)", () => {
    const best = BestWinService.findBestWin([
      game({ result: "win", opponent: "first-game", userRating: 100, opponentRating: 320 }), // +220 gap, but a 320 player
      game({ result: "win", opponent: "real-win", userRating: 1600, opponentRating: 1750 }),
    ]);
    expect(best?.opponent).toBe("real-win");
  });

  it("ignores wins where the opponent abandoned", () => {
    const best = BestWinService.findBestWin([
      game({ result: "win", opponent: "left", opponentRating: 2500, endReason: "abandoned" }),
      game({ result: "win", opponent: "played", opponentRating: 1700, endReason: "resigned" }),
    ]);
    expect(best?.opponent).toBe("played");
  });

  it("returns null without wins", () => {
    expect(BestWinService.findBestWin([game({ result: "loss" })])).toBeNull();
  });
});

describe("WorstLossService", () => {
  const settle = (n: number, tc = "rapid") =>
    Array.from({ length: n }, (_, i) => game({ result: "win", time_class: tc, date: `2026-01-01T00:${String(i).padStart(2, "0")}:00.000Z` }));

  it("skips each time control's first 20 games, while the rating was a placeholder", () => {
    const early = game({ result: "loss", opponent: "early", userRating: 1600, opponentRating: 300, date: "2026-01-01T00:00:30.000Z" });
    const later = game({ result: "loss", opponent: "later", userRating: 1500, opponentRating: 1200, date: "2026-02-01T00:00:00.000Z" });
    const worst = WorstLossService.findWorstLoss([early, ...settle(20), later]);
    expect(worst).toMatchObject({ opponent: "later", ratingDiff: 300 });
  });

  it("skips games you abandoned", () => {
    const worst = WorstLossService.findWorstLoss([
      ...settle(20),
      game({ result: "loss", opponent: "quit", userRating: 1500, opponentRating: 500, endReason: "abandoned", date: "2026-02-01T00:00:00.000Z" }),
      game({ result: "loss", opponent: "real", userRating: 1500, opponentRating: 1300, endReason: "resigned", date: "2026-02-02T00:00:00.000Z" }),
    ]);
    expect(worst?.opponent).toBe("real");
  });

  it("falls back to every loss for players with few games", () => {
    expect(WorstLossService.findWorstLoss([game({ result: "loss", opponent: "only" })])?.opponent).toBe("only");
  });
});

describe("streaks", () => {
  const seq = (results: ChessGame["result"][]) =>
    results.map((result, i) => game({ result, date: `2026-01-01T00:00:${String(i).padStart(2, "0")}.000Z` }));

  it("counts consecutive wins and losses; a draw breaks both", () => {
    const games = seq(["win", "win", "win", "draw", "win", "loss", "loss", "win", "loss", "loss", "loss", "loss"]);
    expect(WinStreakService.calculate(games).longestWinStreak).toBe(3);
    expect(LosingStreakService.calculate(games).worstLosingStreak).toBe(4);
  });
});

describe("DedicationService (busiest day)", () => {
  it("groups by the viewer's calendar day and shows that same day", () => {
    // vitest.config.ts runs the suite in America/New_York.
    expect(new Date("2026-03-11T01:00:00Z").getDate()).toBe(10);
    // 01:00 and 03:00 UTC on Mar 11 are the evening of Mar 10 in New York.
    const games = ["2026-03-10T23:00:00Z", "2026-03-11T01:00:00Z", "2026-03-11T03:00:00Z", "2026-03-11T15:00:00Z"]
      .map((date) => game({ result: "win", date: new Date(date).toISOString() }));
    const stats = DedicationService.calculate(games);
    expect(stats).toMatchObject({ maxGamesInOneDay: 3, dateOfMaxGames: "2026-03-10", totalPlayingDays: 2 });
    expect(DedicationService.formatDate("2026-03-10")).toBe("Mar 10, 2026");
  });
});

describe("opponents", () => {
  const vs = (opponent: string, result: ChessGame["result"], n: number) => Array.from({ length: n }, () => game({ result, opponent }));

  it("rival needs 3+ games; nemesis and victim need 2+ results", () => {
    expect(RivalService.calculate([...vs("a", "win", 2)]).rival).toBeNull();
    expect(RivalService.calculate([...vs("a", "win", 2), ...vs("a", "loss", 1)]).rival).toBe("a");
    expect(NemesisService.calculate(vs("b", "loss", 1)).nemesisOpponent).toBeNull();
    expect(NemesisService.calculate([...vs("b", "loss", 2), ...vs("c", "loss", 3)]).nemesisOpponent).toBe("c");
    expect(VictimService.calculate([...vs("d", "win", 4), ...vs("e", "win", 2)]).victimOpponent).toBe("d");
  });

  it("adoption needs 10 straight wins against one player in one time control", () => {
    const nine = vs("kid", "win", 9);
    expect(AdoptedService.calculate([...nine, game({ result: "draw", opponent: "kid" }), ...nine]).totalChildren).toBe(0);
    expect(AdoptedService.calculate(vs("kid", "win", 10)).children[0]).toMatchObject({ opponent: "kid", streakLength: 10 });
    expect(AdoptedService.calculate(vs("boss", "loss", 11)).parents[0]).toMatchObject({ opponent: "boss", streakLength: 11 });
  });
});

describe("WrappedService", () => {
  const year = (result: ChessGame["result"], date: string, opponent = "x", userRating = 1500) =>
    game({ result, date: new Date(date).toISOString(), opponent, userRating });

  it("counts only that calendar year, per month, with the last rating of each day", () => {
    const games = [
      year("win", "2025-12-31T23:00:00Z", "old"),
      ...Array.from({ length: 10 }, (_, i) => year(i < 6 ? "win" : "loss", `2026-0${1 + (i % 3)}-15T10:0${i}:00Z`, "y", 1500 + i)),
      year("draw", "2026-03-15T23:59:00Z", "y", 1600),
    ];
    const stats = WrappedService.compute(games, 2026)!;
    expect(stats).toMatchObject({ totalGames: 11, wins: 6, losses: 4, draws: 1, winRate: 55 });
    expect(stats.gamesByMonth.slice(0, 4)).toEqual([4, 3, 4, 0]);
    expect(stats.ratingSeries.find((p) => p.date === "2026-03-15")?.rating).toBe(1600);
    expect(stats.rival).toMatchObject({ opponent: "y", games: 11, wins: 6, losses: 4, draws: 1 });
  });

  it("returns null for a year with fewer than 10 games", () => {
    expect(WrappedService.compute([year("win", "2026-01-01T00:00:00Z")], 2026)).toBeNull();
  });
});

describe("caching and requests", () => {
  it("treats a month's archive as final two days after the month ends", () => {
    const url = "https://api.chess.com/pub/player/me/games/2026/11";
    expect(isArchiveFinal(url, Date.UTC(2026, 11, 2, 12))).toBe(false);
    expect(isArchiveFinal(url, Date.UTC(2026, 11, 3, 1))).toBe(true);
    expect(isArchiveFinal("https://example.com/not-an-archive", NOW)).toBe(false);
  });

  it("keeps order and never runs more than the limit at once", async () => {
    let running = 0;
    let peak = 0;
    const out = await mapWithConcurrency([5, 1, 4, 2, 3, 0], 2, async (ms) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, ms));
      running--;
      return ms * 10;
    });
    expect(out).toEqual([50, 10, 40, 20, 30, 0]);
    expect(peak).toBe(2);
  });
});
