/**
 * Career · Football: the buttons for a man who isn't the one with the ball. What they are changes with what he is
 * doing right now (`padOf`), and the biggest one is always the thing to press next.
 */
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { small } from "@/components/rebuild/gameday/small";

export type PadMode = "route" | "catch" | "block" | "drive" | "rush" | "cover" | "read" | "down" | "watch";

/** What the person's man is doing, or null when the ordinary buttons are the right ones. */
export function padOf(sim: PlaySim, me: string, job: "qb" | "skill" | "def"): PadMode | null {
  const e = sim.byId.get(me);
  if (!e || sim.result || sim.phase === "pre" || sim.phase === "motion" || sim.phase === "ret") return null;
  if (job === "qb") return sim.canKeep ? "read" : null;
  if (job === "def") {
    if (sim.lockedBy) return "rush";
    return sim.phase === "live" && !sim.rushes(e) ? "cover" : null;
  }
  if (sim.phase === "air") return sim.ball.air?.to === me ? "catch" : "watch";
  if (sim.blocking) return e.eng && sim.byId.get(e.eng)?.blk === me ? "drive" : e.pose === "down" ? "down" : "block";
  return sim.phase === "live" ? "route" : "watch";
}

/** How the man blocking him is set, in words. Reading it is the skill, so the buttons never light up the answer. */
export const TELL = ["Back on his heels", "Overset outside", "Square and leaning"] as const;

const round = "pointer-events-auto flex flex-col items-center justify-center rounded-full font-display leading-none active:scale-95";
const main = `${round} h-[92px] w-[92px] bg-primary text-xl text-primary-foreground`;
const second = `${round} h-[68px] w-[68px] border-2 border-primary/80 bg-background/80 text-sm text-primary`;
const Sub = ({ children }: { children: string }) => <span className={`mt-1 max-w-[60px] text-center font-sans ${small("text-[9px]")} font-bold uppercase leading-[1.1] tracking-wide opacity-85`}>{children}</span>;

export function CareerPad({ mode, tell, sim, ring, two, swipes }: { /** Arcade: he gets past a blocker with swipes, not buttons. The hint is for the first few times. */ swipes?: { hint: boolean; inward: -1 | 1 } | undefined; /** Arcade: only the one other way to catch it that fits (1 = go up, 2 = in stride). */ two?: 1 | 2 | undefined; mode: PadMode; tell: 0 | 1 | 2; sim: () => PlaySim | null; ring?: React.Ref<HTMLSpanElement> | undefined }) {
  const press = (f: (s: PlaySim) => unknown) => () => {
    const s = sim();
    if (s) f(s);
  };
  if (mode === "watch" || mode === "down") return null;
  if (mode === "route")
    return (
      <div className="flex items-end gap-2.5">
        <button type="button" onPointerDown={press((s) => s.callBall())} className={second}>
          CALL
          <Sub>for it</Sub>
        </button>
        <button type="button" onPointerDown={press((s) => s.cut())} className={main}>
          CUT
          <Sub>where you steer</Sub>
        </button>
      </div>
    );
  if (mode === "catch")
    return (
      <div className="flex items-end gap-2">
        <div className="flex flex-col gap-2">
          {two !== 2 && (
            <button type="button" onPointerDown={press((s) => s.grab(1))} className={second}>
              GO UP
              <Sub>win it</Sub>
            </button>
          )}
          {two !== 1 && (
            <button type="button" onPointerDown={press((s) => s.grab(2))} className={second}>
              RUN
              <Sub>in stride</Sub>
            </button>
          )}
        </div>
        <button type="button" onPointerDown={press((s) => s.grab(0))} className={`${main} relative`}>
          <span ref={ring} className="pointer-events-none absolute inset-0 rounded-full border-[3px] border-white" />
          CATCH
          <Sub>secure it</Sub>
        </button>
      </div>
    );
  if (mode === "block")
    return (
      <div className="flex items-end gap-2.5">
        <button type="button" onPointerDown={press((s) => s.chop())} className={second}>
          LOW
          <Sub>cut block</Sub>
        </button>
        <button type="button" onPointerDown={press((s) => s.block())} className={main}>
          BLOCK
          <Sub>as he gets there</Sub>
        </button>
      </div>
    );
  if (mode === "drive")
    return (
      <button type="button" onPointerDown={press((s) => s.block())} className={main}>
        DRIVE
        <Sub>tap in rhythm</Sub>
      </button>
    );
  if (mode === "read")
    return (
      <button type="button" onPointerDown={press((s) => s.keep())} className={main}>
        KEEP
        <Sub>if he crashes</Sub>
      </button>
    );
  if (mode === "cover")
    return (
      <button type="button" onPointerDown={press((s) => s.jumpRoute())} className={main}>
        JUMP
        <Sub>the route</Sub>
      </button>
    );
  if (swipes)
    return (
      <div className="pointer-events-none flex flex-col items-end gap-2">
        <span className="jp-chip">He&apos;s {TELL[tell].toLowerCase()}</span>
        {swipes.hint && (
          <div className="jp-glass rounded-2xl px-3 py-2 font-display text-[13px] uppercase leading-[1.35] text-foreground">
            <div>↑ Bull: he&apos;s off balance</div>
            <div>{swipes.inward === 1 ? "→" : "←"} Inside: he&apos;s too wide</div>
            <div>{swipes.inward === 1 ? "←" : "→"} Speed: he&apos;s leaning in</div>
          </div>
        )}
      </div>
    );
  return (
    <div className="flex flex-col items-end gap-2">
      <span className="pointer-events-none jp-chip">He&apos;s {TELL[tell].toLowerCase()}</span>
      <div className="flex items-end gap-2">
        <button type="button" onPointerDown={press((s) => s.rushMove(1))} className={`${round} h-[76px] w-[76px] bg-primary text-[15px] text-primary-foreground`}>
          INSIDE
          <Sub>he&apos;s too wide</Sub>
        </button>
        <button type="button" onPointerDown={press((s) => s.rushMove(0))} className={`${round} h-[76px] w-[76px] bg-primary text-[15px] text-primary-foreground`}>
          BULL
          <Sub>he&apos;s off balance</Sub>
        </button>
        <button type="button" onPointerDown={press((s) => s.rushMove(2))} className={`${round} h-[76px] w-[76px] bg-primary text-[15px] text-primary-foreground`}>
          SPEED
          <Sub>he&apos;s leaning in</Sub>
        </button>
      </div>
    </div>
  );
}
