/** Football, after his own offense's touchdown: one point with the kick, or one down for two (rules: lib/rebuild/coach-clock.ts). */
import type { Lineup } from "@/lib/rebuild/depth";
import { goesForTwo, tryAdvice } from "@/lib/rebuild/coach-clock";
import type { Kit } from "./draw";
import { FourthBackdrop } from "./fourth-backdrop";

export function TwoChoice({ kit, who, lead, q, left, header, onKick, onGo }: { kit: Kit; who: { off: Lineup; def: Lineup }; /** His points more (or fewer) with the six up. */ lead: number; q: number; left: number; header: React.ReactNode; onKick: () => void; onGo: () => void }) {
  const go = goesForTwo(lead, q, left), big = "bg-primary text-primary-foreground", small = "border border-border bg-surface text-foreground";
  return (
    <>
      <FourthBackdrop kit={kit} yl={80} who={who} />
      <div className="relative z-10">{header}</div>
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
        <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-2xl border border-white/15 bg-background/80 p-4 backdrop-blur-md">
          <div className="font-display text-3xl uppercase leading-none">One or two?</div>
          <div className="text-sm text-muted-foreground">{tryAdvice(lead, q, left)}</div>
          <div className="grid w-full grid-cols-2 gap-2">
            <button type="button" onClick={onKick} className={`h-14 rounded-xl text-base font-semibold ${go ? small : big}`}>
              Kick
            </button>
            <button type="button" onClick={onGo} className={`h-14 rounded-xl text-base font-semibold ${go ? big : small}`}>
              Go for two
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
