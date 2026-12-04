import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { checkUsername } from "../lib/utils/isValidUsername";
import { useAnalytics } from "../hooks/useAnalytics";
import { Orb } from "../Components/Aura/Orb";
import { burstPieces } from "../Components/Aura/auraUtils";
import { Backdrop } from "../Components/Aura/parts";
import { RANKS } from "../Components/Aura/chess";
import { useReducedMotion } from "../hooks/useReducedMotion";
import s from "../Components/Aura/aura.module.css";

const RECENT_KEY = "chessstats:recent";
const TRY = ["hikaru", "magnuscarlsen"];

// Typing a move (or a chess meme) gets an answer instead of an error.
const REPLIES: Record<string, string> = {
  e4: "e5. Your move.",
  d4: "d5. Classic.",
  nf3: "Nf6. Very modern.",
  c4: "e5. The English, nice.",
  f4: "e5. Bold.",
  g4: "e5. Brave of you.",
  ke2: "The Bongcloud. Respect.",
  bongcloud: "Ke2. Respect.",
  qh5: "Nc6. Not falling for that.",
  "en passant": "Holy hell.",
  "google en passant": "Holy hell.",
  "holy hell": "New response just dropped.",
  resign: "Never resign.",
};

function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 3) : [];
  } catch {
    return [];
  }
}

function remember(name: string) {
  try {
    const next = [name, ...readRecent().filter((n) => n.toLowerCase() !== name.toLowerCase())].slice(0, 3);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

/** One orb, one sentence, one box. */
export default function AuraLanding() {
  const navigate = useNavigate();
  const { trackUserSearch } = useAnalytics();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [reply, setReply] = useState<string | null>(null);
  const [knight, setKnight] = useState(0);
  const [recent] = useState(readRecent);
  const [piece, setPiece] = useState(0);
  const reducedMotion = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);

  // The piece in the orb keeps promoting: pawn, knight, bishop, rook, queen, king, and round again.
  useEffect(() => {
    if (reducedMotion) return;
    const id = setInterval(() => setPiece((p) => (p + 1) % RANKS.length), 1800);
    return () => clearInterval(id);
  }, [reducedMotion]);

  useEffect(() => {
    document.title = "ChessStats";
  }, []);

  // Leave the page alone for a while and a knight hops across it.
  useEffect(() => {
    let timer = setTimeout(() => setKnight((k) => k + 1), 12_000);
    const wake = () => {
      clearTimeout(timer);
      timer = setTimeout(() => setKnight((k) => k + 1), 12_000);
    };
    window.addEventListener("pointermove", wake, { passive: true });
    window.addEventListener("keydown", wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointermove", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  const go = async (raw: string) => {
    const user = raw.trim();
    if (!user || busy) {
      inputRef.current?.focus();
      setReply("Type a Chess.com username first");
      return;
    }
    const move = REPLIES[user.toLowerCase()];
    if (move) {
      setReply(move);
      const r = inputRef.current?.getBoundingClientRect();
      if (r) burstPieces(r.left + r.width / 2, r.top + r.height / 2, 10);
      setName("");
      return;
    }
    inputRef.current?.blur();
    trackUserSearch(user);
    setBusy(true);
    setReply(null);
    const result = await checkUsername(user);
    setBusy(false);
    if (result === "exists") {
      remember(user);
      navigate(`/profile/${encodeURIComponent(user)}`);
    } else if (result === "missing") {
      setReply(`No Chess.com player called “${user}”. Check the spelling?`);
    } else {
      setReply("Chess.com isn't answering. Try again in a moment.");
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void go(name);
  };

  const ready = name.trim().length > 0;

  return (
    <div className={s.aura}>
      <Backdrop />
      <main className={s.landing}>
        <Orb
          className={`${s.landingOrb} ${s.enter}`}
          label="Orb"
          onTap={() => inputRef.current?.focus()}
          onLongPress={(x, y) => burstPieces(x, y)}
        >
          <div key={piece} className={`${s.orbPiece} ${s.promote}`} aria-hidden="true">{RANKS[piece].glyph}</div>
        </Orb>
        <h1 className={`${s.headline} ${s.enter}`} style={{ "--d": 1 } as CSSProperties}>
          Your chess,<br />decoded.
        </h1>
        <p className={`${s.lede} ${s.enter}`} style={{ "--d": 1 } as CSSProperties}>Rating, rivals and hidden stats. Free.</p>

        <form role="search" className={`${s.search} ${s.enter}`} style={{ "--d": 2 } as CSSProperties} onSubmit={onSubmit} aria-busy={busy}>
          <input
            ref={inputRef}
            className={s.searchInput}
            type="text"
            name="username"
            placeholder="Your Chess.com username"
            aria-label="Chess.com username"
            value={name}
            onChange={(e) => { setName(e.target.value); setReply(null); }}
            enterKeyHint="go"
            autoCapitalize="none"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            disabled={busy}
          />
          <button type="submit" className={`${s.go} ${ready || busy ? "" : s.goIdle}`} aria-label={busy ? "Searching" : "Show my stats"} disabled={busy}>
            {busy ? <span className={s.spinner} /> : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            )}
          </button>
        </form>

        <div className={s.reply} role="status">{reply}</div>

        <div className={`${s.chips} ${s.enter}`} style={{ "--d": 3 } as CSSProperties}>
          {recent.length ? <span>Recent</span> : <span>Try</span>}
          {(recent.length ? recent : TRY).map((n) => (
            <button key={n} type="button" className={s.chip} onClick={() => { setName(n); void go(n); }}>{n}</button>
          ))}
        </div>
      </main>
      {knight > 0 && <div key={knight} className={s.knight} aria-hidden="true">♞</div>}
    </div>
  );
}
