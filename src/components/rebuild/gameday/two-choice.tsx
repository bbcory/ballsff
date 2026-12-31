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
      {/* (Low, and right under the score: the man who waits for it stands in the middle of the picture.) */}
      <div className="relative z-10 mt-2 flex justify-center px-3">
        <div className="flex w-full max-w-xl items-center gap-3 rounded-xl border border-white/15 bg-background/85 py-2 pl-4 pr-2 backdrop-blur-md">
          <div className="min-w-0 flex-1 text-left">
            <div className="font-display text-2xl uppercase leading-none">One or two?</div>
            <div className="mt-1 text-[13px] leading-tight text-muted-foreground">{tryAdvice(lead, q, left)}</div>
          </div>
          <button type="button" onClick={onKick} className={`h-12 shrink-0 rounded-lg px-6 text-[15px] font-semibold ${go ? small : big}`}>
            Kick
          </button>
          <button type="button" onClick={onGo} className={`h-12 shrink-0 rounded-lg px-4 text-[15px] font-semibold ${go ? big : small}`}>
            Go for two
          </button>
        </div>
      </div>
    </>
  );
}
