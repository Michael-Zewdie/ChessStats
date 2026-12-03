import { describe, expect, it } from "vitest";
import type { ChessGame, ChessProfileStats } from "../../../Types/index";
import { HudService } from "../HudService";

const at = (i: number) => new Date(Date.UTC(2026, 0, 1) + i * 3_600_000).toISOString();
const g = (i: number, o: Partial<ChessGame> & { result: ChessGame["result"] }): ChessGame =>
  ({ opponent: "x", userRating: 1500, opponentRating: 1500, date: at(i), time_class: "blitz", ...o });

describe("HudService.build", () => {
  const games: ChessGame[] = [
    ...Array.from({ length: 120 }, (_, i) => g(i, { result: i % 3 === 0 ? "loss" : "win", userRating: 1400 + i, opponent: `p${i % 7}` })),
    ...Array.from({ length: 30 }, (_, i) => g(200 + i, { result: "win", time_class: "rapid", opponent: "q" })),
  ];
  const stats = { chess_blitz: { last: { rating: 1525, date: 0 }, best: { rating: 1600, date: 0 }, record: { win: 0, loss: 0, draw: 0 } } } as ChessProfileStats;
  const model = HudService.build(games, stats);

  it("shows only time controls with enough games, with Chess.com's current and best ratings", () => {
    expect(model.classes.map((c) => c.key)).toEqual(["blitz"]);
    expect(model.classes[0]).toMatchObject({ games: 120, wins: 80, losses: 40, winRate: 67, current: 1525, best: 1600 });
  });

  it("keeps the last rating of each UTC day for the chart", () => {
    const series = model.classes[0].series;
    expect(series).toHaveLength(5); // 120 hourly games span 5 UTC days
    expect(series[0]).toEqual({ t: Date.UTC(2026, 0, 1), rating: 1423 });
  });

  it("totals every game", () => {
    expect(model.totals).toMatchObject({ games: 150, wins: 110, losses: 40, draws: 0 });
  });

  it("lists the most-played opponents with your record and tags", () => {
    const q = model.opponents.find((c) => c.name === "q")!;
    expect(q).toMatchObject({ games: 30, wins: 30, score: 1 });
    expect(q.tags).toContain("rival");
    expect(q.tags).toContain("victim");
    expect(model.opponents.length).toBeLessThanOrEqual(HudService.RADAR_CONTACTS + 3);
  });
});

describe("HudService.bearing", () => {
  it("is stable per name and spreads names around the circle", () => {
    expect(HudService.bearing("hikaru")).toBe(HudService.bearing("hikaru"));
    const angles = ["a", "b", "c", "d", "e", "f"].map((n) => HudService.bearing(n));
    expect(Math.max(...angles) - Math.min(...angles)).toBeGreaterThan(1);
    for (const a of angles) expect(a).toBeGreaterThanOrEqual(0);
  });
});
