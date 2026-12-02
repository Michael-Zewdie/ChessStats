import { afterEach, describe, expect, it, vi } from "vitest";
import { GameService } from "../gameService";
import { checkUsername } from "../../utils/isValidUsername";

// Each test uses its own usernames: responses are shared and cached for a few minutes by design.
const json = (status: number, body: unknown = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function mockFetch(routes: Record<string, () => Response | Promise<Response>>) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    calls.push(url);
    const route = routes[url];
    if (!route) return json(404);
    return route();
  }));
  return calls;
}

const API = "https://api.chess.com/pub/player";
const game = (white: string, black: string, whiteResult: string, blackResult: string, endTime = 1767225600) => ({
  end_time: endTime, time_class: "blitz", rules: "chess", url: `u-${Math.random()}`,
  white: { username: white, rating: 1500, result: whiteResult },
  black: { username: black, rating: 1400, result: blackResult },
});

afterEach(() => vi.unstubAllGlobals());

describe("checkUsername (search box)", () => {
  it("tells apart a missing player from Chess.com not answering", async () => {
    mockFetch({
      [`${API}/real_one`]: () => json(200, { username: "Real_One" }),
      [`${API}/blocked_one`]: () => json(403),
      [`${API}/broken_one`]: () => { throw new TypeError("Failed to fetch"); },
    });
    expect(await checkUsername("real_one")).toBe("exists");
    expect(await checkUsername("nobody_here")).toBe("missing");
    expect(await checkUsername("blocked_one")).toBe("unreachable");
    expect(await checkUsername("broken_one")).toBe("unreachable");
  });

  it("trims and lowercases before asking", async () => {
    const calls = mockFetch({ [`${API}/kyle_m`]: () => json(200, {}) });
    expect(await checkUsername("  Kyle_M ")).toBe("exists");
    expect(calls).toEqual([`${API}/kyle_m`]);
  });
});

describe("GameService.fetchChessGames", () => {
  it("rejects with USER_NOT_FOUND for a player Chess.com doesn't know", async () => {
    mockFetch({});
    await expect(GameService.fetchChessGames("ghost_player")).rejects.toThrow("USER_NOT_FOUND");
  });

  it("rejects with UNREACHABLE when the archive list fails", async () => {
    mockFetch({ [`${API}/outage_player/games/archives`]: () => json(503) });
    await expect(GameService.fetchChessGames("outage_player")).rejects.toThrow("UNREACHABLE");
  });

  it("keeps the months that downloaded, drops aborted games, and normalizes the name", async () => {
    const months = [`${API}/mixed_player/games/2026/01`, `${API}/mixed_player/games/2026/02`];
    const calls = mockFetch({
      [`${API}/mixed_player/games/archives`]: () => json(200, { archives: months }),
      [months[0]]: () => json(200, { games: [
        game("Mixed_Player", "a", "win", "resigned"),
        game("b", "mixed_player", "aborted", "aborted"),
      ] }),
      [months[1]]: () => json(500),
    });
    const games = await GameService.fetchChessGames(" Mixed_Player ");
    expect(games).toHaveLength(1);
    expect(games[0]).toMatchObject({ opponent: "a", result: "win" });
    expect(calls.every((url) => url.includes("/mixed_player/"))).toBe(true);
  });

  it("retries when Chess.com says too many requests", async () => {
    let attempts = 0;
    const month = `${API}/busy_player/games/2026/01`;
    mockFetch({
      [`${API}/busy_player/games/archives`]: () => json(200, { archives: [month] }),
      [month]: () => (++attempts === 1 ? json(429) : json(200, { games: [game("busy_player", "c", "win", "timeout")] })),
    });
    const games = await GameService.fetchChessGames("busy_player");
    expect(attempts).toBe(2);
    expect(games).toHaveLength(1);
  });
});
