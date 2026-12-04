// Small facts read from a game's moves (PGN), kept on each ChessGame so the archive cache can store
// them instead of the full PGN. Everything is from the user's side of the board.

export interface PgnFeatures {
  /** Full moves played (a move = one by each side; a game that ends on White's move rounds up). */
  moves: number;
  /** The user's first move, without check marks: "e4", "Nf3", "c5". */
  first?: string;
  /** Which side the user castled to, if they castled. */
  castle?: 'K' | 'Q';
  /** Pawns the user promoted, and how many of those became something other than a queen. */
  promos?: number;
  underpromos?: number;
  /** En passant captures by the user. */
  enPassant?: number;
  /** Seconds left on the user's clock after their last move (live games only). */
  clock?: number;
}

const COMMENT = /\{[^}]*\}/g;
const CLOCK = /\[%clk (\d+):(\d+):(\d+(?:\.\d+)?)\]/g;
const SKIP = /^(\d+\.(\.\.)?|1-0|0-1|1\/2-1\/2|\*|\$\d+)$/;

const clean = (san: string) => san.replace(/[+#!?]+$/, '');

/**
 * Reads the moves of a Chess.com PGN. `userIsWhite` decides which plies are the user's.
 * Games set up from a custom position only report the move count and clock.
 * Runs on every downloaded game, so it sticks to a few native string passes.
 */
export function readPgnFeatures(pgn: string | undefined, userIsWhite: boolean): PgnFeatures | null {
  if (!pgn) return null;
  const headerEnd = pgn.indexOf('\n\n');
  const movetext = headerEnd >= 0 ? pgn.slice(headerEnd + 2) : pgn;
  const customStart = pgn.includes('[SetUp "1"]');
  const blackStarts = customStart && /\[FEN "[^"]* b /.test(pgn);

  const plies: string[] = [];
  for (const tok of movetext.replace(COMMENT, ' ').split(/\s+/)) {
    if (!tok || SKIP.test(tok)) continue;
    // "1.e4" written without a space
    plies.push(tok.charCodeAt(0) <= 57 ? tok.replace(/^\d+\.(\.\.)?/, '') : tok);
  }

  const features: PgnFeatures = { moves: Math.ceil(plies.length / 2) };
  // White moves on even plies in a normal game.
  const myParity = userIsWhite !== blackStarts ? 0 : 1;

  // Chess.com writes one clock comment per ply; the user's last clock is on their last ply.
  const clocks = movetext.match(CLOCK);
  if (clocks && clocks.length === plies.length) {
    const last = plies.length - 1 - ((plies.length - 1 - myParity) % 2 + 2) % 2;
    const m = last >= 0 ? /(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(clocks[last]) : null;
    if (m) features.clock = +m[1] * 3600 + +m[2] * 60 + +m[3];
  }
  if (customStart) return features;

  for (let i = myParity; i < plies.length; i += 2) {
    const san = clean(plies[i]);
    if (features.first === undefined) features.first = san;
    if (!features.castle && san.charCodeAt(0) === 79 /* O */) features.castle = san === 'O-O-O' ? 'Q' : 'K';
    else if (!features.castle && (san === '0-0' || san === '0-0-0')) features.castle = san === '0-0-0' ? 'Q' : 'K';
    const eq = san.indexOf('=');
    if (eq > 0) {
      features.promos = (features.promos ?? 0) + 1;
      if (san[eq + 1] !== 'Q') features.underpromos = (features.underpromos ?? 0) + 1;
    }
    if (i > 0 && san.length === 4 && san[1] === 'x' && isEnPassant(san, clean(plies[i - 1]), userIsWhite)) {
      features.enPassant = (features.enPassant ?? 0) + 1;
    }
  }
  return features;
}

/**
 * A pawn capture onto the 6th rank (3rd for Black) straight after the opponent's pawn stepped
 * onto the square beside it is always en passant: that square was just passed over, so it's empty.
 */
export function isEnPassant(san: string, previous: string, userIsWhite: boolean): boolean {
  const cap = /^([a-h])x([a-h])([36])$/.exec(san);
  if (!cap || cap[3] !== (userIsWhite ? '6' : '3')) return false;
  const push = /^([a-h])([45])$/.exec(previous);
  return !!push && push[1] === cap[2] && push[2] === (userIsWhite ? '5' : '4');
}

const POSSESSIVE: Record<string, string> = {
  Kings: "King's", Queens: "Queen's", Bishops: "Bishop's", Petrovs: "Petrov's", Alekhines: "Alekhine's",
  Birds: "Bird's", Owens: "Owen's", Larsens: "Larsen's",
};
const JOINED: [RegExp, string][] = [
  [/\bCaro Kann\b/, 'Caro-Kann'], [/\bNimzo Indian\b/, 'Nimzo-Indian'], [/\bBogo Indian\b/, 'Bogo-Indian'],
  [/\bNimzowitsch Larsen\b/, 'Nimzowitsch-Larsen'], [/\bMieses Kotroc\b/, 'Mieses-Kotroc'], [/\bVan t Kruijs\b/, "Van't Kruijs"],
];

/** "https://www.chess.com/openings/Sicilian-Defense-Najdorf-Variation-6.Be3" → "Sicilian Defense Najdorf Variation". */
export function openingName(ecoUrl: string | undefined): string | undefined {
  const path = ecoUrl?.split('/openings/')[1];
  if (!path) return undefined;
  let words: string[] = [];
  try {
    words = decodeURIComponent(path).split('-');
  } catch {
    return undefined;
  }
  const cut = words.findIndex((w) => /\d|\.\.\./.test(w));
  words = (cut >= 0 ? words.slice(0, cut) : words).filter(Boolean).map((w) => POSSESSIVE[w] ?? w);
  if (!words.length || words[0] === 'Undefined') return undefined;
  let name = words.join(' ');
  for (const [re, to] of JOINED) name = name.replace(re, to);
  return name;
}

const FAMILY_END = /^(Defense|Opening|Game|Gambit|Attack|System|Countergambit)$/;

/** "Sicilian Defense Najdorf Variation" → "Sicilian Defense": the name up to its first "Defense", "Opening", ... */
export function openingFamily(name: string): string {
  const words = name.split(' ');
  const end = words.findIndex((w) => FAMILY_END.test(w));
  return words.slice(0, end >= 0 && end < 5 ? end + 1 : Math.min(3, words.length)).join(' ');
}
