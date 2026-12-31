/**
 * Halftime, for a game one plays by hand (new look): the score, three rows of numbers, the best man of the half, one button.
 * A tap anywhere goes on. It says nothing of its own: the horn or whistle is the game's.
 */
export interface Half {
  /** You first, them second. */
  abs: [string, string];
  /** Their colors, in the same order. */
  colors: [string, string];
  score: [number, number];
  rows: [label: string, you: string, them: string][];
  best: { name: string; line: string } | null;
}

/** A team color that reads on black: a dark one is mixed toward white. */
export const onBlack = (c: string) => `color-mix(in oklab, ${c} 55%, white)`;

export function HalfCard({ half, onGo }: { half: Half; onGo: () => void }) {
  const small = "text-[11px] font-semibold text-muted-foreground";
  return (
    <div role="dialog" aria-label="Halftime" className="rx-half absolute inset-0 z-[75] flex items-center justify-center bg-background/60 p-3" style={{ touchAction: "none" }} onClick={onGo}>
      <div className="max-h-full w-[min(360px,100%)] overflow-y-auto rounded-2xl border-2 border-border bg-background px-4 py-3 text-center">
        <div className="font-display text-3xl leading-none">Halftime</div>
        <div className="mt-2 flex items-baseline justify-center gap-3 font-display leading-none tabular-nums">
          <span className="text-2xl" style={{ color: onBlack(half.colors[0]) }}>{half.abs[0]}</span>
          <span className="text-5xl">{half.score[0]}</span>
          <span className="text-2xl text-muted-foreground">to</span>
          <span className="text-5xl">{half.score[1]}</span>
          <span className="text-2xl" style={{ color: onBlack(half.colors[1]) }}>{half.abs[1]}</span>
        </div>
        <dl className="mt-3">
          {half.rows.map(([label, you, them]) => (
            <div key={label} className="flex items-center border-t border-border py-1 text-sm tabular-nums">
              <dd className="w-16 text-left font-bold">{you}</dd>
              <dt className={`flex-1 ${small}`}>{label}</dt>
              <dd className="w-16 text-right font-bold">{them}</dd>
            </div>
          ))}
        </dl>
        {half.best && (
          <div className="border-t border-border pt-2">
            <div className={small}>Best of the half</div>
            <div className="text-[15px] font-bold leading-tight">{half.best.name}</div>
            <div className="text-[13px] text-muted-foreground">{half.best.line}</div>
          </div>
        )}
        <button type="button" onClick={onGo} className="mt-3 h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
          Second half
        </button>
      </div>
    </div>
  );
}
