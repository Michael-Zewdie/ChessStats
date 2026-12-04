import type { ReactElement } from "react";
import { squareName } from "./chess";
import s from "./aura.module.css";

const SQ = 40;

/** Starting position, rank 1 to rank 8. */
const START = ["♜♞♝♛♚♝♞♜", "♟♟♟♟♟♟♟♟", "", "", "", "", "♟♟♟♟♟♟♟♟", "♜♞♝♛♚♝♞♜"];
// Filled glyphs for both sides (they render the same everywhere), told apart by colour.
const WHITE = { fill: "#f1ede4", stroke: "none" };
const BLACK = { fill: "#0b0b10", stroke: "#8b8b98" };

/**
 * A chessboard in the starting position with one move drawn on it: the from and to squares glow,
 * an arrow traces the move and the piece lands. Seen from the side that moved.
 */
export function MiniBoard({ from, to, piece, white, accent }: { from: number; to: number; piece: string; white: boolean; accent: string }) {
  // Screen position of a square, flipped for Black.
  const pos = (i: number) => {
    const f = i % 8;
    const r = Math.floor(i / 8);
    return white ? { x: f * SQ, y: (7 - r) * SQ } : { x: (7 - f) * SQ, y: r * SQ };
  };
  const a = pos(from);
  const b = pos(to);
  const squares: ReactElement[] = [];
  for (let i = 0; i < 64; i++) {
    const { x, y } = pos(i);
    const light = (i % 8 + Math.floor(i / 8)) % 2 === 1;
    const lit = i === from || i === to;
    squares.push(
      <rect key={i} x={x} y={y} width={SQ} height={SQ}
        fill={lit ? accent : light ? "#2a2a33" : "#16161c"} fillOpacity={lit ? (i === to ? 0.55 : 0.3) : 1} />
    );
  }
  const pieces: ReactElement[] = [];
  for (let r = 0; r < 8; r++) {
    [...START[r]].forEach((glyph, f) => {
      const i = r * 8 + f;
      if (i === from) return;
      const { x, y } = pos(i);
      const side = r < 2 ? WHITE : BLACK;
      pieces.push(<text key={i} x={x + SQ / 2} y={y + SQ * 0.78} textAnchor="middle" fontSize={SQ * 0.8} fill={side.fill} stroke={side.stroke} strokeWidth={0.8}>{glyph}</text>);
    });
  }
  // Arrow from the centre of one square to the other, stopping short of the piece.
  const ax = a.x + SQ / 2, ay = a.y + SQ / 2, bx = b.x + SQ / 2, by = b.y + SQ / 2;
  const len = Math.hypot(bx - ax, by - ay);
  const ex = bx - ((bx - ax) / len) * 12, ey = by - ((by - ay) / len) * 12;

  return (
    <svg className={s.board} viewBox={`0 0 ${SQ * 8} ${SQ * 8}`} role="img" aria-label={`${squareName(from)} to ${squareName(to)}`}>
      {squares}
      {pieces}
      <defs>
        <marker id="mb-head" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill={accent} />
        </marker>
      </defs>
      <path className={s.boardArrow} d={`M${ax},${ay} L${ex},${ey}`} pathLength={1} stroke={accent} strokeWidth={9} strokeLinecap="round" markerEnd="url(#mb-head)" opacity={0.9} />
      <text className={s.boardPiece} x={bx} y={b.y + SQ * 0.78} textAnchor="middle" fontSize={SQ * 0.8}
        fill={(white ? WHITE : BLACK).fill} stroke={white ? "none" : "#e4e4ec"} strokeWidth={0.8}
        style={{ filter: `drop-shadow(0 0 6px ${accent})` }}>{piece}</text>
    </svg>
  );
}
