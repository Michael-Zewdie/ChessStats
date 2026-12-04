import { useState, type CSSProperties } from "react";
import { MarkBadge, ChessCard } from "./ChessCards";
import { Hint } from "./parts";
import { useOnce } from "./auraUtils";
import type { Tile } from "./tiles";
import s from "./aura.module.css";

const SHOWN = 6;

export function DiscoveryTiles({ tiles }: { tiles: Tile[] }) {
  const [flipped, setFlipped] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [hint, hintDone] = useOnce("flip");
  if (!tiles.length) return null;
  const shown = all ? tiles : tiles.slice(0, SHOWN);
  const flip = (id: string) => {
    setFlipped((f) => (f === id ? null : id));
    navigator.vibrate?.(6);
    if (hint) hintDone();
  };
  return (
    <ChessCard coord="a8 · h8" title="Things you didn't know" note={hint ? undefined : `${tiles.length} found`}>
      {hint && <div style={{ marginBottom: 12 }}><Hint>Tap a card to flip it</Hint></div>}
      <div className={s.tiles}>
        {shown.map((tile) => (
          <div
            key={tile.id}
            role="button"
            tabIndex={0}
            aria-label={`${tile.label}: ${tile.value}. ${tile.back}`}
            className={`${s.tile} ${flipped === tile.id ? s.tileFlipped : ""}`}
            onClick={() => flip(tile.id)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); flip(tile.id); } }}
          >
            <div className={s.tileInner}>
              <div className={s.tileFace} style={{ "--ghost": `"${tile.glyph}"` } as CSSProperties}>
                <div className={s.tileTop}>
                  <span className={s.tileGlyph} aria-hidden="true">{tile.glyph}</span>
                  <MarkBadge mark={tile.mark} />
                </div>
                <span className={s.tileLabel}>{tile.label}</span>
                <span className={`${s.tileValue} ${s.num}`}>{tile.value}</span>
                {tile.sub && <span className={s.tileSub}>{tile.sub}</span>}
              </div>
              <div className={s.tileBack}>
                <p>
                  {tile.back}
                  {/* Always laid out so the tile doesn't change height as it flips; only reachable when showing. */}
                  {tile.link && (
                    <> <a href={tile.link} target="_blank" rel="noreferrer" tabIndex={flipped === tile.id ? 0 : -1}
                      aria-hidden={flipped !== tile.id} onClick={(e) => e.stopPropagation()}>Watch&nbsp;↗</a></>
                  )}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
      {tiles.length > SHOWN && (
        <button className={s.moreBtn} onClick={() => setAll((a) => !a)}>{all ? "Show fewer" : `Show all ${tiles.length}`}</button>
      )}
    </ChessCard>
  );
}
