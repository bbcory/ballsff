/** The Old Gym, when a game of his was cut off: carry it on, or a new one. */
export function GymCarry({ score, wins, onCarry, onNew, onClose }: { score: readonly [number, number]; wins: number; onCarry: () => void; onNew: () => void; onClose: () => void }) {
  return (
    <div data-accent="gold" className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-background p-4 text-center">
      <div className="text-[11px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Your game was cut off</div>
      <div className="mt-2 font-display text-5xl leading-none tabular-nums">
        {score[0]} – {score[1]}
      </div>
      <div className="mt-2 text-sm font-semibold text-muted-foreground">
        The Old Gym, to 21{wins > 0 ? ` · ${wins} won in a row` : ""}
      </div>
      <button type="button" onClick={onCarry} className="mt-5 min-h-14 w-full max-w-xs rounded-xl bg-primary font-display text-xl uppercase tracking-wide text-primary-foreground">
        Carry on
      </button>
      <button type="button" onClick={onNew} className="mt-2 min-h-12 w-full max-w-xs rounded-xl border border-border bg-surface text-sm font-semibold">
        New game
      </button>
      <button type="button" onClick={onClose} className="mt-3 text-sm font-semibold text-primary">
        Close
      </button>
    </div>
  );
}
