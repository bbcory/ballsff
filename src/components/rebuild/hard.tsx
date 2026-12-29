/**
 * Rebuild's quiet "?" beside a hard word (lib/rebuild/words.ts). A tap opens a small sheet: what it is, what it means for his team
 * right now (the page hands that line in, with its number), what he can do. Nothing opens by itself; whoever knows it never notices.
 * Off with the Settings switch, and outside the arcade look.
 */
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { hardWordsOn, watchHardWords, WORDS, type WordKey } from "@/lib/rebuild/words";
import { Sheet } from "./kit";

export function useHardWords(): boolean {
  return useSyncExternalStore(watchHardWords, () => arcadeOn() && hardWordsOn(), () => false);
}

export function Hard({ w, now, children }: { w: WordKey; /** His own team's line, with its number. */ now?: string | undefined; children?: ReactNode }) {
  const on = useHardWords();
  const [open, setOpen] = useState(false);
  if (!on) return <>{children}</>;
  const word = WORDS[w];
  // (A span, so it can sit inside a row that is itself a button; its tap stops here.)
  const tap = (e: { preventDefault(): void; stopPropagation(): void }) => {
    e.preventDefault();
    e.stopPropagation();
    setOpen(true);
  };
  return (
    <>
      {children}
      <span role="button" tabIndex={0} aria-label={`What is ${word.t}?`} onClick={tap} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && tap(e)} className="-my-2 inline-grid h-8 w-7 shrink-0 cursor-pointer place-items-center align-middle">
        <span aria-hidden className="grid h-4 w-4 place-items-center rounded-full border border-muted-foreground/50 text-[10px] font-bold normal-case leading-none text-muted-foreground">
          ?
        </span>
      </span>
      {open &&
        createPortal(
          <div className="rebuild" data-no-pull data-no-swipe-back onClick={(e) => e.stopPropagation()}>
            <Sheet title={word.t} onClose={() => setOpen(false)}>
              <div className="space-y-2 pb-2 text-[15px] font-normal normal-case leading-snug tracking-normal">
                <p>{word.what}</p>
                {now && <p className="font-semibold">{now}</p>}
                <p className="text-muted-foreground">{word.can}</p>
              </div>
            </Sheet>
          </div>,
          document.body,
        )}
    </>
  );
}
