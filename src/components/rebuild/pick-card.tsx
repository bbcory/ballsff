/**
 * Your own pick, as a moment (new look, both franchises): face, number, name, spot and school, one line from the scouts, in your colors.
 * Trading the pick gets the same card for what came back. A tap anywhere goes on.
 * It is mounted once in each franchise's frame, so it stays up when the draft screen under it changes (after the last pick).
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { readableOn } from "./kit";

export type Card = { tag: string; colors: { c: string; c2: string } } & (
  | { name: string; number?: string | undefined; sub: string; line: string; face: ReactNode; go?: string; got?: never }
  | { got: string[] }
);

let show: ((c: Card | null) => void) | undefined;
export const pickCard = (c: Card) => show?.(c);

export function PickCardHost() {
  const [card, setCard] = useState<Card | null>(null);
  useEffect(() => {
    show = setCard;
    return () => void (show = undefined);
  }, []);
  useEffect(() => {
    if (!card) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setCard(null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [card]);
  if (!card) return null;
  const { c, c2 } = card.colors;
  const band: CSSProperties = { background: c, color: readableOn(c), borderBottom: `6px solid ${c2}` };
  return createPortal(
    <div className="rebuild gmd rx-sheet-back" role="dialog" aria-modal="true" aria-label={card.tag} onClick={() => setCard(null)} data-no-pull data-no-swipe-back>
      <div className="rx-sheet">
        <div className="-mx-4 px-4 py-2 text-center font-display text-xl leading-tight" style={band}>
          {card.tag}
        </div>
        {card.got ? (
          <ul className="mt-4 space-y-2">
            {card.got.map((g) => (
              <li key={g} className="text-center font-display text-2xl leading-tight">
                {g}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-3 text-center">
            <div className="flex items-center justify-center gap-4">
              {card.face}
              {card.number && <span className="font-display text-[4rem] leading-none">#{card.number}</span>}
            </div>
            <h2 className="mt-2 break-words font-display text-[2rem] leading-tight">{card.name}</h2>
            <p className="text-[15px] text-muted-foreground">{card.sub}</p>
            <p className="mt-2 text-[16px] leading-snug">{card.line}</p>
          </div>
        )}
        <button type="button" autoFocus className="rx-cta mt-4 w-full">
          {card.got ? "Got it" : (card.go ?? "Welcome him")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
