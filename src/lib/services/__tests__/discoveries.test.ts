import { describe, expect, it } from "vitest";
import type { ChessGame } from "../../../Types/index";
import { DiscoveryService } from "../DiscoveryService";

// Times are in New York (vitest.config.ts), so local hours are UTC - 5 in January.
const MIN = 60_000;
const t0 = Date.UTC(2026, 0, 5, 15); // 10:00 local
const g = (minutes: number, o: Partial<ChessGame> & { result: ChessGame["result"] }): ChessGame =>
  ({ opponent: "x", userRating: 1500, opponentRating: 1500, date: new Date(t0 + minutes * MIN).toISOString(), time_class: "blitz", ...o });
const many = (n: number, f: (i: number) => ChessGame) => Array.from({ length: n }, (_, i) => f(i));

describe("DiscoveryService", () => {
  it("compares the two colors only with enough games on each side", () => {
    const games = [
      ...many(20, (i) => g(i, { result: i < 12 ? "win" : "loss", color: "white" })),
      ...many(20, (i) => g(100 + i, { result: i < 8 ? "win" : "draw", color: "black" })),
    ];
    expect(DiscoveryService.colors(games)).toMatchObject({ white: { games: 20, winRate: 60 }, black: { games: 20, winRate: 40, draws: 12 } });
    expect(DiscoveryService.colors(games.slice(1))).toBeNull();
  });

  it("finds your usual first move per color", () => {
    const games = many(25, (i) => g(i, { result: "win", color: "white", first: i < 20 ? "e4" : "d4" }));
    expect(DiscoveryService.firstMove(games)).toEqual({ white: { move: "e4", share: 80 }, black: null });
  });

  it("ranks opening families with enough games", () => {
    const games = [
      ...many(30, (i) => g(i, { result: i < 21 ? "win" : "loss", opening: "Italian Game Two Knights Defense" })),
      ...many(20, (i) => g(100 + i, { result: i < 6 ? "win" : "loss", opening: "Sicilian Defense Najdorf Variation" })),
      ...many(5, (i) => g(200 + i, { result: "win", opening: "Englund Gambit" })), // too few to rank
    ];
    const o = DiscoveryService.openings(games)!;
    expect(o.top).toMatchObject({ name: "Italian Game", games: 30 });
    expect(o.best).toMatchObject({ name: "Italian Game", winRate: 70 });
    expect(o.worst).toMatchObject({ name: "Sicilian Defense", winRate: 30 });
  });

  it("finds the fastest checkmate and the longest game", () => {
    const games = [
      g(0, { result: "win", endReason: "checkmated", moves: 21, first: "e4" }),
      g(1, { result: "win", endReason: "checkmated", moves: 9, first: "e4", opponent: "quick" }),
      g(2, { result: "win", endReason: "resigned", moves: 4, first: "e4" }), // resigned, not mated
      g(3, { result: "loss", endReason: "checkmated", moves: 3, first: "e4" }), // you got mated
      g(4, { result: "win", endReason: "checkmated", moves: 1 }), // a custom starting position (no first move)
      g(5, { result: "draw", moves: 120, first: "d4", opponent: "marathon" }),
      g(6, { result: "draw", moves: 300 }), // custom position again
    ];
    expect(DiscoveryService.fastestMate(games)).toMatchObject({ moves: 9, opponent: "quick" });
    expect(DiscoveryService.longestGame(games)).toMatchObject({ moves: 120, opponent: "marathon", result: "draw" });
  });

  it("finds the closest call on the clock, live games only", () => {
    const games = [
      g(0, { result: "win", clock: 0.4, time_class: "daily" }),
      g(1, { result: "win", clock: 1.3, opponent: "phew" }),
      g(2, { result: "win", clock: 8 }),
      g(3, { result: "loss", clock: 0.1 }),
    ];
    expect(DiscoveryService.clutch(games)).toMatchObject({ seconds: 1.3, opponent: "phew", underTen: 2 });
    expect(DiscoveryService.clutch([g(0, { result: "win", clock: 30 })])).toBeNull();
  });

  it("measures tilt: the next game in the same sitting after a loss vs after a win", () => {
    // Pairs played 5 minutes apart: loss then loss (x30), loss then win (x20), win then win (x40), win then loss (x10).
    type R = ChessGame["result"];
    const repeat = (n: number, pair: [R, R]) => Array.from({ length: n }, () => pair);
    const pairs = [...repeat(30, ["loss", "loss"]), ...repeat(20, ["loss", "win"]), ...repeat(40, ["win", "win"]), ...repeat(10, ["win", "loss"])];
    // Each pair starts a new sitting (3 hours apart), so only the pair itself counts.
    const games = pairs.flatMap(([a, b], i) => [g(i * 180, { result: a }), g(i * 180 + 5, { result: b })]);
    expect(DiscoveryService.tilt(games)).toEqual({ afterLoss: 40, afterWin: 80, lossSamples: 50, winSamples: 50 });
  });

  it("finds your best and worst hour in local time", () => {
    const games = [
      ...many(28, (i) => g(i, { result: i < 21 ? "win" : "loss" })), // 10:00 local, 75%
      ...many(28, (i) => g(600 + i, { result: i < 7 ? "win" : "loss" })), // 20:00 local, 25%
      ...many(28, (i) => g(300 + i, { result: i < 14 ? "win" : "loss" })), // 15:00 local, 50%
      ...many(10, (i) => g(900 + i, { result: "loss" })), // 01:00 local: too few games to count
    ];
    const h = DiscoveryService.hours(games)!;
    expect(h.best).toEqual({ hour: 10, winRate: 75, games: 28 });
    expect(h.worst).toEqual({ hour: 20, winRate: 25, games: 28 });
  });

  it("compares your first three games of the day with your tenth onwards", () => {
    // 10 days, 12 games each: games 1-3 always won, games 10-12 always lost.
    const games = Array.from({ length: 10 }, (_, d) =>
      many(12, (i) => g(d * 1440 + i * 10, { result: i < 3 ? "win" : i >= 9 ? "loss" : "draw" }))).flat();
    expect(DiscoveryService.fatigue(games)).toEqual({ early: 100, late: 0, earlyGames: 30, lateGames: 30 });
  });

  it("counts giant-slaying wins, but not while a rating is still settling", () => {
    const games = [
      ...many(20, (i) => g(i, { result: "win", userRating: 400, opponentRating: 1200 })), // placeholder period
      g(100, { result: "win", userRating: 1500, opponentRating: 1750, opponent: "giant" }),
      g(101, { result: "win", userRating: 1500, opponentRating: 1650 }),
      g(102, { result: "win", userRating: 1500, opponentRating: 1900, endReason: "abandoned" }),
    ];
    expect(DiscoveryService.giantSlayer(games)).toMatchObject({ count: 1, biggest: { opponent: "giant", gap: 250 } });
  });

  it("scores against the odds: even ratings and even results are zero", () => {
    const games = many(140, (i) => g(i, { result: i % 2 ? "win" : "loss" }));
    expect(DiscoveryService.odds(games)).toEqual({ delta: 0, games: 120 });
    const better = many(140, (i) => g(i, { result: i % 4 ? "win" : "loss" }));
    expect(DiscoveryService.odds(better)?.delta).toBe(25);
  });

  it("shares castling choices among games long enough to castle", () => {
    const games = [
      ...many(20, (i) => g(i, { result: "win", moves: 30, first: "e4", castle: "K" })),
      ...many(5, (i) => g(50 + i, { result: "win", moves: 30, first: "e4", castle: "Q" })),
      ...many(15, (i) => g(80 + i, { result: "win", moves: 30, first: "e4" })),
      ...many(10, (i) => g(120 + i, { result: "win", moves: 5, first: "e4" })), // too short to count
    ];
    expect(DiscoveryService.castling(games)).toEqual({ kingside: 50, queenside: 13, none: 37, games: 40 });
  });

  it("totals promotions and en passants", () => {
    const games = [g(0, { result: "win", promos: 2, underpromos: 1, enPassant: 1 }), g(1, { result: "win", promos: 1, enPassant: 2, opponent: "latest" })];
    expect(DiscoveryService.promotions(games)).toEqual({ total: 3, under: 1 });
    expect(DiscoveryService.enPassant(games)).toMatchObject({ count: 3, opponent: "latest" });
    expect(DiscoveryService.enPassant([g(0, { result: "win" })])).toBeNull();
  });

  it("counts straight rematches after a loss", () => {
    const games = Array.from({ length: 12 }, (_, i) => [
      g(i * 600, { result: "loss", opponent: `p${i}` }),
      g(i * 600 + 6, { result: i < 9 ? "win" : "loss", opponent: `p${i}` }),
    ]).flat();
    expect(DiscoveryService.revenge(games)).toEqual({ tries: 12, wins: 9, winRate: 75 });
  });
});
