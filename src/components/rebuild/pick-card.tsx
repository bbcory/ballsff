/**
 * Your own pick, as a moment (new look, both franchises): face, number, name, spot and school, one line from the scouts, in your colors.
 * Trading the pick gets the same card for what came back. A tap anywhere goes on.
 * It is mounted once in each franchise's frame, so it stays up when the draft screen under it changes (after the last pick).
 */
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { readableOn } from "./kit";

export type Card = { tag: string; colors: { c: string; c2: string }; /** The card that follows this one. */ next?: Card } & (
  | { name: string; number?: string | undefined; sub: string; line: string; /** Null when there's no photo: a drawn shirt with his number stands in. */ face: ReactNode | null; go?: string; got?: never }
  | { got: string[]; /** A last line under the list. */ line?: string; go?: string }
);

let show: ((c: Card | null) => void) | undefined;
// (A card asked for before the host is up waits for it.)
let waiting: Card | null = null;
export const pickCard = (c: Card) => (show ? show(c) : void (waiting = c));

export function Shirt({ c, c2, text, size = 120 }: { c: string; c2: string; text: string; size?: number }) {
  return (
    <svg width={size} height={(size * 112) / 120} viewBox="0 0 120 112" role="img" aria-label={`Number ${text}`}>
      <path d="M38 6 6 22l12 28 14-6v62h56V44l14 6 12-28L82 6c-4 8-12 13-22 13S42 14 38 6Z" fill={c} stroke={c2} strokeWidth="5" strokeLinejoin="round" />
      <text x="60" y="80" textAnchor="middle" className="font-display" fontSize="44" fill={readableOn(c)}>
        {text}
      </text>
    </svg>
  );
}

export function PickCardHost() {
  const [card, setCard] = useState<Card | null>(null);
  useEffect(() => {
    show = setCard;
    if (waiting) setCard(waiting), (waiting = null);
    return () => void (show = undefined);
  }, []);
  useEffect(() => {
    if (!card) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setCard(card.next ?? null);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [card]);
  if (!card) return null;
  const { c, c2 } = card.colors;
  const band: CSSProperties = { background: c, color: readableOn(c), borderBottom: `6px solid ${c2}` };
  return createPortal(
    <div className="rebuild gmd rx-sheet-back" role="dialog" aria-modal="true" aria-label={card.tag} style={{ zIndex: 80 }} onClick={() => setCard(card.next ?? null)} data-no-pull data-no-swipe-back>
      <div className="rx-sheet">
        <div className="-mx-4 px-4 py-2 text-center font-display text-xl leading-tight" style={band}>
          {card.tag}
        </div>
        {card.got ? (
          <>
            <ul className="mt-4 space-y-2">
              {card.got.map((g) => (
                <li key={g} className={`text-center font-display leading-tight ${g.length > 40 ? "text-lg" : "text-2xl"}`}>
                  {g}
                </li>
              ))}
            </ul>
            {card.line && <p className="mt-4 text-center text-[15px] leading-snug text-muted-foreground">{card.line}</p>}
          </>
        ) : (
          <div className="mt-3 text-center">
            <div className="flex items-center justify-center gap-4">
              {card.face ?? <Shirt c={c} c2={c2} text={card.number || card.name.split(" ").map((w) => w[0]).join("").slice(0, 2)} />}
              {card.face && card.number && <span className="font-display text-[4rem] leading-none">#{card.number}</span>}
            </div>
            <h2 className="mt-2 break-words font-display text-[2rem] leading-tight">{card.name}</h2>
            {card.sub && <p className="text-[15px] text-muted-foreground">{card.sub}</p>}
            <p className="mt-2 text-[16px] leading-snug">{card.line}</p>
          </div>
        )}
        <button type="button" autoFocus className="rx-cta mt-4 w-full">
          {card.go ?? (card.got ? "Got it" : "Welcome him")}
        </button>
      </div>
    </div>,
    document.body,
  );
}
