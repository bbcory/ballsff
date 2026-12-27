/** TWO ON TWO: who throws for you. Four faces, one tap. */
import { type PasserId, PASSERS } from "@/lib/park/football/lot-looks";
import { HOW } from "@/lib/park/football/two/how";

export function TwoPasser({ who, onPick }: { who: PasserId | null; onPick: (id: PasserId) => void }) {
  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex select-none flex-col items-center justify-center gap-3 overflow-y-auto bg-background px-[max(.75rem,var(--side-l,0px))] pb-[max(.75rem,var(--safe-bottom,0px))] pt-[max(.75rem,var(--safe-top,0px))]" role="group" aria-label="Who throws it to you?">
      <h2 className="font-display text-3xl leading-none text-foreground">Who throws it to you?</h2>
      {/* (Four in a row, always: the game is drawn turned on an upright phone, so what the phone itself measures says nothing here.) */}
      <div className="grid w-full max-w-3xl grid-cols-4 gap-2">
        {PASSERS.map((p) => (
          <button key={p.id} type="button" aria-pressed={who === p.id} onClick={() => onPick(p.id)} className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 bg-surface px-2 py-3 text-center ${who === p.id ? "border-warning" : "border-border"}`}>
            <img src={`/park/qb/${p.id}.webp`} alt="" width={96} height={96} className="h-24 w-24 rounded-xl bg-background" draggable={false} />
            <span className="font-display text-2xl leading-none text-foreground">{p.n}</span>
            <span className="text-balance text-[13px] font-semibold leading-tight text-muted-foreground">{HOW[p.id]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
