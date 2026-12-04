import { describe, expect, it } from "vitest";
import { isEnPassant, openingFamily, openingName, readPgnFeatures } from "../pgnFeatures";

const HEADERS = '[Event "Live Chess"]\n[Site "Chess.com"]\n[Result "1-0"]\n\n';

describe("readPgnFeatures", () => {
  // Chess.com format: move numbers, a clock comment after every move, the result at the end.
  const game = HEADERS +
    '1. e4 {[%clk 0:02:58.5]} 1... d5 {[%clk 0:02:59]} 2. e5 {[%clk 0:02:55]} 2... f5 {[%clk 0:02:50]} ' +
    '3. exf6 {[%clk 0:02:51.2]} 3... Nxf6 {[%clk 0:02:40]} 4. Nf3 {[%clk 0:02:40]} 4... e6 {[%clk 0:02:30]} ' +
    '5. Be2 {[%clk 0:02:38]} 5... Bd6 {[%clk 0:02:20]} 6. O-O {[%clk 0:00:04.7]} 6... O-O-O {[%clk 0:02:10]} 1-0';

  it("reads White's side", () => {
    expect(readPgnFeatures(game, true)).toEqual({ moves: 6, first: "e4", castle: "K", enPassant: 1, clock: 4.7 });
  });

  it("reads Black's side", () => {
    expect(readPgnFeatures(game, false)).toEqual({ moves: 6, first: "d5", castle: "Q", clock: 130 });
  });

  it("counts promotions and underpromotions, ignoring check marks", () => {
    const pgn = HEADERS + "1. a4 h5 2. a5 h4 3. a6 h3 4. axb7 hxg2 5. bxa8=N+ gxh1=Q 6. Nb6 Qxg1+ 1-0";
    expect(readPgnFeatures(pgn, true)).toMatchObject({ promos: 1, underpromos: 1 });
    expect(readPgnFeatures(pgn, false)).toMatchObject({ promos: 1 });
    expect(readPgnFeatures(pgn, false)?.underpromos).toBeUndefined();
  });

  it("rounds a game that ends on White's move up to a full move", () => {
    expect(readPgnFeatures(HEADERS + "1. f3 e5 2. g4 Qh4# 0-1", false)?.moves).toBe(2);
    expect(readPgnFeatures(HEADERS + "1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0", true)?.moves).toBe(4);
  });

  it("only counts moves and clocks for games set up from a position", () => {
    const pgn = '[SetUp "1"]\n[FEN "8/8/8/8/B6n/7p/6k1/4K3 w - - 0 1"]\n\n1. Ke2 h2 2. Bc6+ Kg1 3. Ke1 Ng2+ 4. Ke2 h1=Q 0-1';
    expect(readPgnFeatures(pgn, false)).toEqual({ moves: 4 });
  });

  it("returns null without moves", () => {
    expect(readPgnFeatures(undefined, true)).toBeNull();
  });
});

describe("isEnPassant", () => {
  it("is a pawn capture onto the square the opponent's pawn just skipped", () => {
    expect(isEnPassant("exd6", "d5", true)).toBe(true);
    expect(isEnPassant("dxe3", "e4", false)).toBe(true);
  });
  it("isn't an ordinary pawn capture", () => {
    expect(isEnPassant("exd6", "Nf6", true)).toBe(false); // the previous move wasn't a pawn push
    expect(isEnPassant("exd6", "c5", true)).toBe(false); // a different file
    expect(isEnPassant("exd5", "d5", true)).toBe(false); // captures the pawn itself
    expect(isEnPassant("exd6", "d5", false)).toBe(false); // wrong side
  });
});

describe("openingName / openingFamily", () => {
  it("drops the move list and restores apostrophes and hyphens", () => {
    expect(openingName("https://www.chess.com/openings/Sicilian-Defense-Najdorf-Variation-6.Be3-e5")).toBe("Sicilian Defense Najdorf Variation");
    expect(openingName("https://www.chess.com/openings/Queens-Gambit-Declined-Exchange-Variation")).toBe("Queen's Gambit Declined Exchange Variation");
    expect(openingName("https://www.chess.com/openings/Caro-Kann-Defense-Advance-Variation-3...Bf5")).toBe("Caro-Kann Defense Advance Variation");
    expect(openingName("https://www.chess.com/openings/Undefined")).toBeUndefined();
    expect(openingName(undefined)).toBeUndefined();
  });
  it("groups variations under their opening", () => {
    expect(openingFamily("Sicilian Defense Najdorf Variation")).toBe("Sicilian Defense");
    expect(openingFamily("Queen's Gambit Declined Exchange Variation")).toBe("Queen's Gambit");
    expect(openingFamily("Ruy Lopez Opening Berlin Defense")).toBe("Ruy Lopez Opening");
    expect(openingFamily("Caro-Kann Defense Advance Variation")).toBe("Caro-Kann Defense");
  });
});
