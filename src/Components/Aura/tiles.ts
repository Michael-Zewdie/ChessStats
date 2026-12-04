// The "Things you didn't know" cards: one fact each, with a move annotation as the verdict and a
// sentence on the back explaining it. Only facts DiscoveryService could back up are included.

import type { Discoveries } from "../../lib/services/DiscoveryService";
import type { HudModel } from "../../lib/services/HudService";
import type { Mark } from "./chess";

export interface Tile {
  id: string;
  glyph: string;
  label: string;
  value: string;
  sub?: string;
  mark: Mark;
  /** The back of the card: what it means, in a sentence or two. */
  back: string;
  link?: string;
}

const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (n: number, of: number) => (of ? Math.round((n / of) * 100) : 0);
const plural = (n: number, w: string) => `${fmt(n)} ${w}${n === 1 ? "" : "s"}`;
const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

/** Every fact we can back up for this player, most surprising first. */
export function buildTiles(d: Discoveries, m: HudModel): Tile[] {
  const t: Tile[] = [];
  if (d.enPassant) {
    t.push({
      id: "ep", glyph: "♟", label: "En passant", value: `×${fmt(d.enPassant.count)}`, sub: "Holy hell.", mark: "!!", link: d.enPassant.gameUrl,
      back: `You've captured en passant ${plural(d.enPassant.count, "time")}: taking a pawn that just jumped two squares past yours.`,
    });
  }
  if (d.fastestMate) {
    t.push({
      id: "mate", glyph: "♛", label: "Fastest checkmate", value: plural(d.fastestMate.moves, "move"), sub: `vs ${d.fastestMate.opponent}`,
      mark: d.fastestMate.moves <= 10 ? "!!" : "!", link: d.fastestMate.gameUrl,
      back: `Your quickest checkmate took ${plural(d.fastestMate.moves, "move")}, against ${d.fastestMate.opponent}.`,
    });
  }
  if (d.clutch) {
    t.push({
      id: "clutch", glyph: "⏱", label: "Closest call", value: `${d.clutch.seconds < 1 ? d.clutch.seconds.toFixed(1) : Math.round(d.clutch.seconds)}s left`,
      sub: `${fmt(d.clutch.underTen)} wins under 10s`, mark: d.clutch.seconds < 1 ? "!!" : "!", link: d.clutch.gameUrl,
      back: `You once won with ${d.clutch.seconds.toFixed(1)} seconds on your clock. ${fmt(d.clutch.underTen)} of your wins came with less than 10 seconds left.`,
    });
  }
  if (d.giantSlayer) {
    const b = d.giantSlayer.biggest;
    t.push({
      id: "giant", glyph: "♜", label: "Giant slayer", value: `${fmt(d.giantSlayer.count)}`, sub: "wins vs 200+ higher", mark: d.giantSlayer.count >= 10 ? "!!" : "!", link: b.gameUrl,
      back: `Wins against players rated at least 200 above you. Your biggest: ${b.opponent}, ${fmt(b.opponentRating)}, ${fmt(b.gap)} points above you.`,
    });
  }
  if (d.odds) {
    const v = d.odds.delta;
    t.push({
      id: "odds", glyph: "♝", label: "Against the odds", value: `${v > 0 ? "+" : ""}${v}%`, sub: "vs what ratings predict",
      mark: v >= 2 ? "!!" : v <= -2 ? "?!" : "!",
      back: `You score ${Math.abs(v)}% ${v >= 0 ? "more" : "less"} per game than the ratings predict${v >= 2 ? ". You're better than your rating" : v <= -2 ? ". Your rating flatters you a little" : ""}.`,
    });
  }
  if (d.promotions) {
    t.push({
      id: "promo", glyph: "♕", label: "Pawns promoted", value: fmt(d.promotions.total),
      sub: d.promotions.under ? `${fmt(d.promotions.under)} not to a queen` : "all to queens", mark: d.promotions.under ? "!!" : "!",
      back: `You've walked ${plural(d.promotions.total, "pawn")} to the last rank.${d.promotions.under ? ` ${fmt(d.promotions.under)} became a rook, bishop or knight instead of a queen. Fancy.` : ""}`,
    });
  }
  if (d.revenge) {
    t.push({
      id: "revenge", glyph: "⚔", label: "Instant rematch", value: `${d.revenge.winRate}%`, sub: `won ${fmt(d.revenge.wins)} of ${fmt(d.revenge.tries)}`,
      mark: d.revenge.winRate >= 50 ? "!" : "?!",
      back: `When you lose and play the same person again straight away, you win ${d.revenge.winRate}% of those rematches.`,
    });
  }
  if (d.castling) {
    const c = d.castling;
    t.push({
      id: "castle", glyph: "♖", label: "Castle kingside", value: `${c.kingside}%`, sub: `${c.queenside}% queenside · ${c.none}% never`,
      mark: c.none >= 40 ? "?!" : c.queenside >= 25 ? "!?" : "!",
      back: `In games of 15+ moves you castle kingside ${c.kingside}% of the time, queenside ${c.queenside}%, and never ${c.none}%.`,
    });
  }
  if (d.endings) {
    const l = d.endings.losses;
    const n = l.mate + l.resign + l.time + l.abandon;
    if (n) {
      const parts = [["resigning", "resigned", l.resign], ["checkmate", "mated", l.mate], ["time", "on time", l.time]] as const;
      const top = [...parts].sort((a, b) => b[2] - a[2])[0];
      t.push({
        id: "lose", glyph: "♚", label: `Lost by ${top[0]}`, value: `${pct(top[2], n)}%`,
        sub: parts.filter((p) => p !== top).map(([, w, v]) => `${pct(v, n)}% ${w}`).join(" · "),
        mark: pct(l.time, n) >= 30 ? "?!" : pct(l.mate, n) >= 40 ? "??" : "!",
        back: `Of your losses, ${pct(l.resign, n)}% you resigned, ${pct(l.mate, n)}% you got checkmated, ${pct(l.time, n)}% you ran out of time${l.abandon ? ` and ${pct(l.abandon, n)}% you left` : ""}.`,
      });
    }
    const w = d.endings.wins;
    const wn = w.mate + w.resign + w.time + w.abandon;
    if (w.mate) {
      t.push({
        id: "mates", glyph: "♛", label: "Checkmates", value: fmt(w.mate), sub: `${pct(w.mate, wn)}% of your wins`, mark: "!",
        back: `You've delivered checkmate ${plural(w.mate, "time")}. The rest of your wins came from resignations (${pct(w.resign, wn)}%) and the clock (${pct(w.time, wn)}%).`,
      });
    }
  }
  if (m.bestWin) {
    t.push({
      id: "best", glyph: "♔", label: "Best win", value: fmt(m.bestWin.opponentRating), sub: `beat ${m.bestWin.opponent}`, mark: "!!", link: m.bestWin.gameUrl,
      back: `The highest-rated player you've beaten: ${m.bestWin.opponent}, rated ${fmt(m.bestWin.opponentRating)}, in ${m.bestWin.timeClass}.`,
    });
  }
  if (d.longestGame) {
    t.push({
      id: "long", glyph: "♚", label: "Longest game", value: plural(d.longestGame.moves, "move"), sub: `vs ${d.longestGame.opponent}`,
      mark: d.longestGame.moves >= 100 ? "!!" : "!", link: d.longestGame.gameUrl,
      back: `Your longest game went ${d.longestGame.moves} moves against ${d.longestGame.opponent}, and you ${d.longestGame.result === "win" ? "won" : d.longestGame.result === "loss" ? "lost" : "drew"}.`,
    });
  }
  if (m.winStreak > 1) {
    t.push({ id: "streak", glyph: "♞", label: "Wins in a row", value: fmt(m.winStreak), sub: "your best streak", mark: m.winStreak >= 10 ? "!!" : "!", back: `Your longest run of wins without a loss or draw: ${m.winStreak} games.` });
  }
  if (m.busiestDay) {
    t.push({
      id: "busy", glyph: "♟", label: "Games in one day", value: fmt(m.busiestDay.games), sub: day(m.busiestDay.day),
      mark: m.busiestDay.games >= 50 ? "?!" : "!",
      back: `On ${day(m.busiestDay.day)} you played ${plural(m.busiestDay.games, "game")}.${m.busiestDay.games >= 50 ? " Did you sleep?" : ""}`,
    });
  }
  return t;
}

