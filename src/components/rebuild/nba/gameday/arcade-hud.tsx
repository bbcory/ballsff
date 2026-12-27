/**
 * The arcade basketball game's cues (rules: lib/rebuild/nba/play/arcade.ts, in plain words in
 * docs/arcade-gameplay-basketball.md): an arrow on the floor for the way the man with the ball is about to go, the two
 * defense buttons lighting (green = coming, gold = now, the same colors as a release), and each team's HEAT bar.
 * Everything is written straight onto the page every frame: nothing here makes React draw again, and nothing decides.
 */
import { forwardRef, useImperativeHandle, useRef, useState } from "react";
import { ARC, cueFor, onFire, type Light } from "@/lib/rebuild/nba/play/arcade";
import { HZ, type Ent, type HoopSim } from "@/lib/rebuild/nba/play/sim";
import { chaserOf, lobLeft, lobLight, STUNT } from "@/lib/rebuild/nba/play/stunts";
import { defends, readLearned } from "./teach";

/** The one thing it needs from the court: where a spot on the floor is on the screen. */
interface Floor {
  project(x: number, y: number, z: number): [number, number] | null;
  /** Where the ball is drawn. (The game only knows whose hands it is in; without this the ring goes round the man.) */
  ballOn?(): [number, number] | null;
}
export interface ArcadeHudHandle {
  frame(sim: HoopSim, me: Ent, floor: Floor | null, page: { big: HTMLElement | null; small: HTMLElement | null; /** Each team's HEAT bar, home first. */ heat: readonly (HTMLElement | null)[] }, tick: () => void): void;
}
const LIT: Record<Light, string> = { 0: "", 1: "good", 2: "best" };
/** Park has one rule, gold means now: what is only coming is a gray ring round the button that fills (styles.css, "soon"), and no green asks for a tap. (Two of two
 *  people new to it wanted to tap STEAL while it was green.) */
const LIT_PARK: Record<Light, string> = { 0: "", 1: "soon", 2: "best" };
/** How full the ring is, 0 to 1: `wait` steps to go of the `most` there were when this chance began. */
export const soonFill = (wait: number, most: number): number => (most > 0 ? Math.min(1, Math.max(0, 1 - wait / most)) : 1);
export function setSoon(b: HTMLElement | null, full: number) {
  b?.style.setProperty("--soon", full.toFixed(3));
}

/** Trying out "knowing what is coming" (`ArcadeRules.read`) against the computer: `?read=1`, on a test page only, never in the app. */
export const readOn = () => import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("read") === "1";

/** The game never stops (`ArcadeRules.flow`). On wherever the arcade game is; `?flow=0` on a test page shows it without. */
export const flowOn = () => !(import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("flow") === "0");

/** Ankle breakers and posters that put a man down (`ArcadeRules.plays`). `?plays=0` on a test page shows it without. */
export const playsOn = () => !(import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("plays") === "0");

/** Chase-downs, lobs finished in the air, off the glass, dives (`ArcadeRules.stunts`). `?stunts=0` on a test page shows it without. */
export const stuntsOn = () => !(import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("stunts") === "0");

/** Park's defense for his own man, and a gold that shrinks with a man on him (`ArcadeRules.guard`). `?guard=0` on a test page shows it without. */
export const guardOn = () => !(import.meta.env.DEV && typeof window !== "undefined" && new URLSearchParams(window.location.search).get("guard") === "0");

const TAUGHT = "bb-hoop-arcade";
const taught = () => {
  try {
    return !!localStorage.getItem(TAUGHT);
  } catch {
    return true;
  }
};

/** `teach` = a good moment for the one-time tip (he is on defense). */
export const ArcadeHud = forwardRef<ArcadeHudHandle, { teach: boolean }>(function ArcadeHud({ teach }, ref) {
  const [knows, setKnows] = useState(taught);
  const learned = () => {
    setKnows(true);
    try {
      localStorage.setItem(TAUGHT, "1");
    } catch {
      /* private mode */
    }
  };
  const arrow = useRef<SVGSVGElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLDivElement>(null);
  const chase = useRef<HTMLDivElement>(null);
  const was = useRef("");
  const told = useRef({ yes: false, at: -1e9 });
  /** This chance, and how many steps there were to go when it began. */
  const chance = useRef({ id: "", most: 0 });
  useImperativeHandle(ref, () => ({
    frame(sim, me, floor, page, tick) {
      const a = sim.arc;
      if (!a) return;
      const c = cueFor(sim, me);
      const park = !!sim.park, lit = park ? LIT_PARK : LIT;
      const fill = (id: string, wait: number) => {
        const q = chance.current;
        if (q.id !== id) (q.id = id), (q.most = wait);
        return soonFill(wait, (q.most = Math.max(q.most, wait)));
      };
      if (me.side === 1) {
        const put = (b: HTMLElement | null, l: Light) => {
          if (b && b.dataset["in"] !== lit[l]) b.dataset["in"] = lit[l];
        };
        if (park && (c.big === 1 || c.steal === 1)) setSoon(c.big === 1 ? page.big : page.small, fill(c.id, c.wait));
        put(page.big, c.big);
        put(page.small, c.steal);
      } else {
        if (page.small?.dataset["in"]) page.small.dataset["in"] = "";
        // A lob on its way up to him: SHOOT lights when it is there to be thrown down.
        const up = lobLight(sim, me), l = lit[up];
        if (park && up === 1) setSoon(page.big, fill(`lob${sim.n - Math.round(sim.ball.pt)}`, lobLeft(sim) - STUNT.lob));
        if (page.big && l) page.big.dataset["in"] = l;
      }
      // Somebody is running him down: a mark at that man's feet.
      const k = chase.current;
      if (k) {
        const him = me.side === 0 && sim.phase === "live" && (sim.ball.holder === me.i || me.shot) ? chaserOf(sim, me) : null;
        const p = him && floor ? floor.project(him.x, him.y, 0.1) : null;
        if (p) k.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -50%)`;
        k.style.opacity = p ? "1" : "0";
      }
      // A tick in the thumb the moment it turns gold.
      const gold = lobLight(sim, me) === 2 ? `lob${sim.n - Math.round(sim.ball.pt)}` : c.big === 2 || c.steal === 2 || c.lit === 2 ? c.id : "";
      if (gold && gold !== was.current) tick();
      was.current = gold;
      const el = arrow.current;
      if (el) {
        const p = c.go && floor ? floor.project(c.go[0], c.go[1], 0.1) : null;
        const q = c.go && floor ? floor.project(c.go[0] + c.go[2] * 5, c.go[1] + c.go[3] * 5, 0.1) : null;
        if (p && q) {
          const ang = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
          el.style.opacity = "1";
          el.style.transform = `translate(${q[0].toFixed(1)}px, ${q[1].toFixed(1)}px) translate(-50%, -50%) rotate(${ang.toFixed(1)}deg)`;
          el.style.color = c.steal === 2 || c.lit === 2 ? "var(--primary)" : c.lit && !park ? "var(--success)" : "var(--foreground)";
        } else el.style.opacity = "0";
      }
      // The ball lights when it is there to take (`read`: a crossover, or a man who has been shut down).
      const o = ball.current;
      if (o) {
        const b = sim.ball;
        const p = c.ask === "hands" && me.side === 1 && floor ? (floor.ballOn?.() ?? floor.project(b.x, b.y, 2)) : null;
        if (p) {
          o.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -50%)`;
          o.style.borderColor = c.lit === 2 ? "var(--primary)" : park ? "var(--foreground)" : "var(--success)";
        }
        o.style.opacity = p ? "1" : "0";
      }
      const h = hint.current;
      if (h) {
        // (Park, new to defending: one thing at a time, teach.ts. The button lights all the same. Looked up twice a second until he knows.)
        const lane = me.side === 1 && c.what === "lane";
        if (lane && !!sim.park && !told.current.yes && performance.now() - told.current.at > 500) told.current = { yes: defends(readLearned()), at: performance.now() };
        const say = lane && (!sim.park || told.current.yes) ? (c.steal === 2 ? "STEAL THE PASS" : "PASS COMING") : "";
        if (h.textContent !== say) h.textContent = say;
        if (park) h.style.color = c.steal === 2 ? "" : "var(--foreground)";
        h.style.opacity = say ? "1" : "0";
      }
      for (const t of [0, 1] as const) {
        const b = page.heat[t];
        if (!b) continue;
        const lit = onFire(sim, t);
        b.style.width = `${Math.round(lit ? ((a.fire[t] - sim.n) / (ARC.fire * HZ)) * 100 : a.heat[t])}%`;
        b.dataset["lit"] = lit ? "1" : "";
      }
    },
  }));
  return (
    <>
      <svg ref={arrow} viewBox="0 0 64 48" className="pointer-events-none absolute left-0 top-0 h-12 w-16 opacity-0 drop-shadow" aria-hidden>
        <path d="M4 16h28V4l28 20-28 20V32H4z" fill="currentColor" stroke="var(--background)" strokeWidth="4" strokeLinejoin="round" />
      </svg>
      <div ref={ball} className="pointer-events-none absolute left-0 top-0 h-11 w-11 rounded-full border-[5px] opacity-0" aria-hidden />
      <div ref={chase} className="pointer-events-none absolute left-0 top-0 h-7 w-20 rounded-[50%] border-[5px] border-destructive opacity-0" aria-hidden />
      <div ref={hint} className="pointer-events-none absolute inset-x-0 top-[22%] text-center font-display text-3xl leading-none text-primary opacity-0 drop-shadow" />
      {teach && !knows && (
        <button type="button" onClick={learned} className="absolute top-[58px] w-[220px] rounded-lg bg-background/85 px-2.5 py-2 text-left text-[12px] leading-snug" style={{ left: "calc(var(--side-l, 0px) + 140px)" }}>
          Watch the buttons. Green means it's coming, gold means now. When an arrow shows where he's going, push the stick the same way to shut him down.
          <span className="mt-1 block font-semibold text-primary">Got it</span>
        </button>
      )}
    </>
  );
});
