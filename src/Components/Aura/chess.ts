// Chess flavour for the Aura design: piece ranks for ratings, a knight's tour for the loading board,
// move annotations for verdicts, and squares for a first move.

export interface PieceRank { glyph: string; name: string; from: number }

/** Your rating as a piece. Thresholds are round numbers that roughly split Chess.com's players. */
export const RANKS: PieceRank[] = [
  { glyph: "♟", name: "Pawn", from: 0 },
  { glyph: "♞", name: "Knight", from: 600 },
  { glyph: "♝", name: "Bishop", from: 1000 },
  { glyph: "♜", name: "Rook", from: 1400 },
  { glyph: "♛", name: "Queen", from: 1800 },
  { glyph: "♚", name: "King", from: 2200 },
];

export function rankFor(rating: number): { rank: PieceRank; next: PieceRank | null; progress: number } {
  let i = 0;
  while (i + 1 < RANKS.length && rating >= RANKS[i + 1].from) i++;
  const rank = RANKS[i];
  const next = RANKS[i + 1] ?? null;
  const progress = next ? Math.max(0, Math.min(1, (rating - rank.from) / (next.from - rank.from))) : 1;
  return { rank, next, progress };
}

/** Move annotation marks, coloured the way game reviews colour them. */
export type Mark = "!!" | "!" | "!?" | "?!" | "?" | "??";
export const MARK_COLOR: Record<Mark, string> = {
  "!!": "#2dd4bf",
  "!": "#60a5fa",
  "!?": "#c084fc",
  "?!": "#facc15",
  "?": "#fb923c",
  "??": "#f87171",
};
export const MARK_WORD: Record<Mark, string> = {
  "!!": "Brilliant",
  "!": "Good",
  "!?": "Interesting",
  "?!": "Dubious",
  "?": "Mistake",
  "??": "Blunder",
};

/** Square index 0..63 for a1..h8 (a1 = 0, h1 = 7, a8 = 56). */
export const square = (file: number, rank: number) => rank * 8 + file;
export const squareName = (i: number) => `${"abcdefgh"[i % 8]}${Math.floor(i / 8) + 1}`;

const KNIGHT = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];

/** A full knight's tour from a1 (Warnsdorff's rule): the order the loading board lights up. */
export const KNIGHT_TOUR: number[] = (() => {
  const seen = new Set<number>();
  const moves = (i: number) => KNIGHT
    .map(([df, dr]) => [(i % 8) + df, Math.floor(i / 8) + dr])
    .filter(([f, r]) => f >= 0 && f < 8 && r >= 0 && r < 8)
    .map(([f, r]) => square(f, r))
    .filter((j) => !seen.has(j));
  const tour = [0];
  seen.add(0);
  while (tour.length < 64) {
    const options = moves(tour[tour.length - 1]);
    if (!options.length) break;
    options.sort((a, b) => moves(a).length - moves(b).length || a - b);
    tour.push(options[0]);
    seen.add(options[0]);
  }
  // Warnsdorff completes from a1; if it ever didn't, fill the rest in order so the board still fills.
  for (let i = 0; i < 64; i++) if (!seen.has(i)) tour.push(i);
  return tour;
})();

/**
 * The from/to squares of a first move. On move one only pawns and knights can move, so a pawn push
 * ("e4", "c5") or a knight jump ("Nf3", "Nc6") covers every case.
 */
export function firstMoveSquares(san: string, white: boolean): { from: number; to: number; piece: string } | null {
  const pawn = /^([a-h])([3-6])$/.exec(san);
  if (pawn) {
    const f = pawn[1].charCodeAt(0) - 97;
    const r = +pawn[2] - 1;
    return { from: square(f, white ? 1 : 6), to: square(f, r), piece: "♟" };
  }
  const knight = /^N([a-h])([36])$/.exec(san);
  if (knight) {
    const f = knight[1].charCodeAt(0) - 97;
    const r = +knight[2] - 1;
    const fromFile = f <= 2 ? 1 : 6; // a3/c3 come from b1, f3/h3 from g1
    return { from: square(fromFile, white ? 0 : 7), to: square(f, r), piece: "♞" };
  }
  return null;
}

/** "9 PM", "12 AM". */
export const hourLabel = (h: number) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "AM" : "PM"}`;
