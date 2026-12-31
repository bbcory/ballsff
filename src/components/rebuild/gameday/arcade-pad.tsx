/**
 * Arcade football's buttons (docs/arcade-gameplay-football.md). One set for what the person is doing right now, the big
 * one always the likeliest press. The shape on a move is the shape over the tackler it beats.
 */
import { useEffect, useRef, useState } from "react";
import type { ReactNode, Ref } from "react";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import type { ArcadeNow } from "./arcade-hud";
import { CareerPad } from "./career-pad";
import { small } from "@/components/rebuild/gameday/small";

const round = "pointer-events-auto flex flex-col items-center justify-center rounded-full font-display leading-none active:scale-90 transition-transform duration-75";
const main = `${round} bg-primary text-primary-foreground`;
const second = `${round} border-2 border-primary/80 bg-background/80 text-primary`;
const glass = `${round} jp-glass text-foreground/90`;
const Sub = ({ children }: { children: ReactNode }) => <span className={`mt-0.5 max-w-[64px] text-center font-sans ${small("text-[9px]")} font-bold uppercase leading-[1.1] tracking-wide opacity-85`}>{children}</span>;
const Mark = ({ children }: { children: string }) => <span aria-hidden className="mb-0.5 text-[13px] leading-none">{children}</span>;

/** What the right thumb does, for the first few runs. */
function SwipeHint() {
  return (
    <div className="pointer-events-none jp-glass animate-in fade-in rounded-2xl px-3 py-2 font-display text-[13px] uppercase leading-[1.35] text-foreground duration-200">
      <div className="font-sans text-[11px] font-bold normal-case opacity-80">Swipe on this side</div>
      <div>↔ Juke · ↑ Hurdle · ↓ Brakes</div>
      <div>⟳ Spin · ● Tap: power</div>
    </div>
  );
}

export function ArcadePad({ now, tell, sim, ring, one, swipes, hint, air, inward }: { /** On defense: which way on the screen the ball is. */ inward: -1 | 1; /** The runner is played with swipes: no buttons. */ swipes: boolean; hint: boolean; /** The man the ball is going to is open. */ air: boolean; /** Career: he plays one man, so there is nobody to switch to. */ one: boolean; now: ArcadeNow; tell: 0 | 1 | 2; sim: () => PlaySim | null; ring: Ref<HTMLSpanElement> }) {
  const press = (f: (s: PlaySim) => unknown) => () => {
    const s = sim();
    if (s) f(s);
  };
  const swap = one ? null : (
    <button type="button" onPointerDown={press((s) => s.switchDef())} className={`${now.swap ? `${main} shadow-[0_0_16px_var(--primary)]` : glass} h-[54px] w-[54px] ${small("text-[10px]")}`}>
      SWITCH
      <Sub>{now.swap ? "closer" : "to the ball"}</Sub>
    </button>
  );
  if (now.mode === "run" && swipes) return hint ? <SwipeHint /> : null;
  if (now.mode === "run")
    return (
      <div className="grid grid-cols-3 grid-rows-3 place-items-center" style={{ width: 196, height: 172 }}>
        <button type="button" onPointerDown={press((s) => s.truck())} className={`${main} col-start-2 row-start-1 h-[60px] w-[60px] text-[13px]`}>
          <Mark>●</Mark>POWER
          <Sub>side</Sub>
        </button>
        <button type="button" onPointerDown={press((s) => s.juke(-1))} className={`${main} col-start-1 row-start-2 h-[62px] w-[62px] text-[13px]`} aria-label="Juke left">
          <Mark>■</Mark>‹ JUKE
          <Sub>ahead</Sub>
        </button>
        <button type="button" onPointerDown={press((s) => s.juke(1))} className={`${main} col-start-3 row-start-2 h-[62px] w-[62px] text-[13px]`} aria-label="Juke right">
          <Mark>■</Mark>JUKE ›
          <Sub>ahead</Sub>
        </button>
        <button type="button" onPointerDown={press((s) => s.spin())} className={`${second} col-start-2 row-start-2 h-[52px] w-[52px] text-[13px]`}>
          SPIN
        </button>
        <button type="button" onPointerDown={press((s) => (now.down === "hurdle" ? s.hurdle() : s.plunge()))} className={`${main} col-start-2 row-start-3 h-[60px] w-[60px] text-[12px]`}>
          <Mark>{now.down === "hurdle" ? "▲" : "▼"}</Mark>
          {now.down.toUpperCase()}
          <Sub>{now.down === "hurdle" ? "dives low" : now.down === "dive" ? "for the line" : "no hit"}</Sub>
        </button>
      </div>
    );
  if (now.mode === "catch") return <CareerPad mode="catch" tell={0} sim={sim} ring={ring} two={air ? 2 : 1} />;
  if (now.mode === "rush") return <CareerPad mode="rush" swipes={swipes ? { hint, inward } : undefined} tell={tell} sim={sim} />;
  if (now.mode === "cover")
    return (
      <div className="flex items-end gap-2">
        {swap}
        {now.jump && (
          <button type="button" onPointerDown={press((s) => s.jumpRoute())} className={`${main} h-[92px] w-[92px] text-xl`}>
            JUMP
            <Sub>the route</Sub>
          </button>
        )}
      </div>
    );
  if (now.mode === "ball")
    return (
      <div className="flex items-end gap-2">
        {/* (Somebody else is closer: that is the press. Otherwise the choice is how he goes for it.) */}
        {now.swap && swap ? swap : (
          <button type="button" onPointerDown={press((s) => s.playBall(1))} className={`${second} h-[72px] w-[72px] text-base`}>
            PICK
            <Sub>all or nothing</Sub>
          </button>
        )}
        <button type="button" onPointerDown={press((s) => s.playBall(0))} className={`${main} relative h-[92px] w-[92px] text-xl`}>
          <span ref={ring} className="pointer-events-none absolute inset-0 rounded-full border-[3px] border-white" />
          SWAT
          <Sub>as it lands</Sub>
        </button>
      </div>
    );
  if (now.mode === "tackle")
    return (
      <div className="flex items-end gap-2">
        {now.swap && swap ? swap : (
          <button type="button" onPointerDown={press((s) => s.wrap())} className={`${second} h-[76px] w-[76px] text-base`}>
            <Mark>■</Mark>WRAP
            <Sub>beats a cut</Sub>
          </button>
        )}
        <button type="button" onPointerDown={press((s) => s.lunge())} className={`${main} h-[92px] w-[92px] text-xl`}>
          <Mark>●</Mark>HIT
          <Sub>beats power</Sub>
        </button>
      </div>
    );
  return null;
}

/** The meter over the stick, and FIRE when it is full. */
export function ArcadeMeter({ now, defense, fire, under }: { now: ArcadeNow; defense: boolean; fire: () => void; under?: ((el: HTMLElement) => boolean) | undefined }) {
  // (The button sits over a corner of the field: with a player behind it, it goes see-through. It still presses.)
  const button = useRef<HTMLButtonElement>(null), [clear, setClear] = useState(false);
  const up = !now.lit && now.heat >= 10, look = useRef(under);
  look.current = under;
  useEffect(() => {
    if (!up) return setClear(false);
    const t = setInterval(() => setClear(!!button.current && !!look.current?.(button.current)), 200);
    return () => clearInterval(t);
  }, [up]);
  if (now.lit)
    return <span className="jp-first-down pointer-events-none mb-1.5 w-fit">ON FIRE · this play</span>;
  if (now.heat >= 10)
    return (
      <button ref={button} type="button" onPointerDown={fire} data-clear={clear ? "1" : undefined} className={`${clear ? "border-2 border-destructive-foreground bg-destructive/25 [text-shadow:0_1px_3px_var(--background)]" : "bg-destructive shadow-[0_0_22px_var(--destructive)]"} pointer-events-auto mb-1.5 flex h-[58px] w-[124px] flex-col items-center justify-center rounded-2xl font-display leading-none text-destructive-foreground transition-colors active:scale-95`}>
        <span className="text-xl">FIRE</span>
        <span className={`mt-0.5 font-sans ${small("text-[9px]")} font-bold uppercase leading-[1.15] tracking-wide`}>{defense ? "Faster rush, this play" : "Whole team, this play"}</span>
      </button>
    );
  // (It is only worth looking at when it is nearly there.)
  if (now.heat < 7) return null;
  return (
    <div className="pointer-events-none mb-1.5 w-[118px]" role="meter" aria-label="Fire" aria-valuemin={0} aria-valuemax={10} aria-valuenow={now.heat}>
      <div className={`mb-0.5 ${small("text-[9px]")} font-bold uppercase tracking-wide text-foreground`}>Team FIRE</div>
      <div className="flex gap-[2px]">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={`h-[7px] flex-1 -skew-x-12 ${i < now.heat ? "bg-destructive" : "bg-foreground/25"}`} />
        ))}
      </div>
    </div>
  );
}
const TOLD = "bb-fire-told";
const asked = new WeakMap<object, boolean>();
/** The card comes with the first two full meters he sees, and stays with that down until the snap. */
export function tellFire(down: object): boolean {
  let tell = asked.get(down);
  if (tell !== undefined) return tell;
  try {
    const n = Number(localStorage.getItem(TOLD)) || 0;
    tell = n < 2;
    if (tell) localStorage.setItem(TOLD, String(n + 1));
  } catch {
    tell = false;
  }
  asked.set(down, tell);
  return tell;
}

export function FireCard({ defense }: { defense: boolean }) {
  return (
    <div role="status" className="pointer-events-none mb-2 w-[250px] rounded-2xl border-2 border-destructive bg-background/95 px-3 py-2 text-left text-[13px] leading-snug text-foreground animate-in fade-in slide-in-from-bottom-2">
      <b className="block font-display text-lg uppercase leading-none">Your team's FIRE is full</b>
      <span className="mt-1 block">{defense ? "Sacks, stops and takeaways fill it." : "Big gains, touchdowns and beating tacklers fill it."}</span>
      <span className="block">{defense ? "Tap FIRE: a faster rush and quicker feet for this one play, then it's empty." : "Tap FIRE: your whole team plays better for this one play, then it's empty."}</span>
      <span className="block">{defense ? "Best on 3rd down or near your goal line." : "Best on 3rd down or near the goal line."}</span>
    </div>
  );
}

export const DodgeButton = ({ sim }: { sim: () => PlaySim | null }) => (
  <button type="button" onPointerDown={() => sim()?.dodge()} className={`${main} h-[84px] w-[84px] animate-in zoom-in-75 text-lg duration-100`}>
    DODGE
    <Sub>as he gets there</Sub>
  </button>
);
