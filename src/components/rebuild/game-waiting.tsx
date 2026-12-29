/** Over the franchise when a game was left in the middle: go on with it, or let the coaches finish. Nothing behind it can be pressed. */
export function GameWaiting({ coaches, onGo, onFinish }: { coaches: string; onGo: () => void; onFinish: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Your game is waiting" className="fixed inset-0 z-[80] flex items-center justify-center bg-background/85 p-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-background p-5 text-center">
        <p className="font-display text-3xl leading-none">Your game is waiting</p>
        <p className="mt-2 text-[15px] leading-snug">What you played stands.</p>
        <button type="button" onClick={onGo} className="mt-4 min-h-12 w-full rounded-2xl bg-primary px-4 font-bold text-primary-foreground">
          Go on
        </button>
        <button type="button" onClick={onFinish} className="mt-2 min-h-12 w-full rounded-2xl border border-border bg-surface px-4 font-bold">
          Let the {coaches} finish
        </button>
      </div>
    </div>
  );
}
