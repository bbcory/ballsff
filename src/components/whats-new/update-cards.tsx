import { useState } from "react";
import { Link } from "@tanstack/react-router";
import type { NewsCard } from "@/lib/whats-new-cards";
import { Button } from "@/components/ui/button";

/** The cards, one at a time. Skip is on every one of them. */
export function UpdateCards({ cards, onDone }: { cards: NewsCard[]; onDone: () => void }) {
  const [at, setAt] = useState(0);
  const three = cards.slice(0, 3);
  const card = three[at]!;
  const last = at === three.length - 1;
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/70 px-5 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="What's new">
      <div className="flex max-h-[calc(100dvh-2rem)] w-full max-w-sm flex-col overflow-y-auto [@media(max-height:500px)]:max-w-2xl rounded-2xl border border-border bg-surface-1 shadow-2xl">
        <div className="flex shrink-0 items-center justify-between py-1 pl-4 pr-2">
          <p className="text-xs font-bold uppercase tracking-wider text-primary">
            What's new · {at + 1} of {three.length}
          </p>
          <button type="button" onClick={onDone} className="h-11 px-3 text-sm font-semibold text-muted-foreground">
            Skip
          </button>
        </div>
        {/* (Sideways: the picture beside the words, so the button is on the screen without scrolling.) */}
        <div className="flex flex-col [@media(max-height:500px)]:flex-row [@media(max-height:500px)]:items-center">
        <img key={card.picture} src={card.picture} alt="" className="aspect-[3/2] max-h-[42dvh] w-full shrink-0 bg-surface-2 object-cover [@media(max-height:500px)]:max-h-[70dvh] [@media(max-height:500px)]:w-1/2" />
        <div className="min-w-0 flex-1 p-4">
          <h2 className="font-display text-2xl uppercase leading-none">{card.title}</h2>
          <p className="mt-2 text-sm leading-snug text-muted-foreground">{card.line}</p>
          <div className="my-3 flex justify-center gap-1.5" aria-hidden>
            {three.map((_, i) => (
              <i key={i} className={`h-1.5 rounded-full ${i === at ? "w-5 bg-primary" : "w-1.5 bg-muted-foreground/40"}`} />
            ))}
          </div>
          <Button className="h-11 w-full" onClick={() => (last ? onDone() : setAt(at + 1))}>
            {last ? "Done" : "Next"}
          </Button>
          {last && (
            <Link to="/whats-new" onClick={onDone} className="mt-2 block py-2 text-center text-sm font-semibold text-primary">
              All changes
            </Link>
          )}
        </div>
        </div>
      </div>
    </div>
  );
}
