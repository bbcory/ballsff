/** TWO ON TWO: catch it (who throws to you: four faces), throw it, or cover. One tap. */
import { Shield, User } from "lucide-react";
import { type PasserId, PASSERS } from "@/lib/park/football/lot-looks";
import { HOW } from "@/lib/park/football/two/how";

/** `me`: he can throw it himself. `onCover`: he can be one of the two who cover. Each only where its switch is on, and each a part of its own beside the four faces. */
export function TwoPasser({ who, onPick, me = false, onCover }: { who: PasserId | "me" | "cover" | null; onPick: (id: PasserId | "me") => void; me?: boolean; onCover?: (() => void) | undefined }) {
  const face = (id: PasserId | "me" | "cover") => `flex flex-col items-center gap-1.5 rounded-2xl border-2 bg-surface px-2 py-3 text-center ${who === id ? "border-warning" : "border-border"}`;
  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex select-none flex-col items-center justify-center gap-3 overflow-y-auto bg-background px-[max(.75rem,var(--side-l,0px))] pb-[max(.75rem,var(--safe-bottom,0px))] pt-[max(.75rem,var(--safe-top,0px))]" role="group" aria-label={onCover ? "Catch, throw or cover" : me ? "Catch or throw" : "Who throws it to you?"}>
      {/* Catch it, with who throws to him, or throw it, or cover. One tap each. */}
      <div className="flex w-full max-w-4xl items-stretch gap-2">
        <div className="flex min-w-0 flex-1 flex-col gap-2" role="group" aria-label={me || onCover ? "You catch: who throws it to you?" : undefined}>
          <h2 className="text-center font-display text-3xl leading-none text-foreground">{me || onCover ? "You catch" : "Who throws it to you?"}</h2>
          {/* (Four in a row, always: the game is drawn turned on an upright phone, so what the phone itself measures says nothing here.) */}
          <div className="grid flex-1 grid-cols-4 gap-2">
            {PASSERS.map((p) => (
              <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => onPick(p.id)} className={face(p.id)}>
                <img src={`/park/qb/${p.id}.webp`} alt="" width={96} height={96} className="aspect-square w-full max-w-24 rounded-xl bg-background" draggable={false} />
                <span className="font-display text-2xl leading-none text-foreground">{p.n}</span>
                <span className="text-balance text-[13px] font-semibold leading-tight text-muted-foreground">{HOW[p.id]}</span>
              </button>
            ))}
          </div>
        </div>
        {me && (
          <div className={`flex shrink-0 flex-col gap-2 border-l-2 border-border pl-2 ${onCover ? "w-[19%]" : "w-[22%]"}`}>
            <h2 className="text-center font-display text-3xl leading-none text-foreground">You throw</h2>
            <button type="button" aria-label="You throw it, then go and get it" aria-pressed={who === "me"} onClick={() => onPick("me")} className={`flex-1 justify-start ${face("me")}`}>
              <span className="grid aspect-square w-full max-w-24 place-items-center rounded-xl bg-background" aria-hidden>
                <User className="h-12 w-12 text-warning" />
              </span>
              <span className="font-display text-2xl leading-none text-foreground">You</span>
              <span className="text-balance text-[13px] font-semibold leading-tight text-muted-foreground">You throw it, then go and get it</span>
            </button>
          </div>
        )}
        {onCover && (
          <div className="flex w-[19%] shrink-0 flex-col gap-2 border-l-2 border-border pl-2">
            <h2 className="text-center font-display text-3xl leading-none text-foreground">You cover</h2>
            <button type="button" aria-label="You cover your man and keep them out" aria-pressed={who === "cover"} onClick={onCover} className={`flex-1 justify-start ${face("cover")}`}>
              <span className="grid aspect-square w-full max-w-24 place-items-center rounded-xl bg-background" aria-hidden>
                <Shield className="h-12 w-12 text-warning" />
              </span>
              <span className="font-display text-2xl leading-none text-foreground">You</span>
              <span className="text-balance text-[13px] font-semibold leading-tight text-muted-foreground">Stay on your man, keep them out</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
