/**
 * Arcade football, on the field: what the person has to read. The tackler's shape and word, the runner's cue, where the
 * quarterback is looking, the closing ring on a ball in the air. Only drawn for a down with `PlayOptions.arcade` on.
 * Words and shapes, never color alone. (docs/arcade-gameplay-football.md)
 */
import { SHAPE } from "@/lib/rebuild/play/arcade";
import { KO_WORDS, koText, type KoName } from "@/lib/rebuild/play/ko";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import type { Stage } from "./stage3d";

/** What the buttons need to know, worked out once a frame. */
export interface ArcadeNow {
  /** The big thing to do: which set of buttons is up. */
  mode: "" | "run" | "catch" | "pass" | "rush" | "cover" | "ball" | "tackle";
  dodge: boolean;
  /** Time to think about getting rid of it: held long enough, or somebody is close. */
  away: boolean;
  jump: boolean;
  /** Near the goal line the hurdle's button dives; a quarterback on the run slides. */
  down: "hurdle" | "dive" | "slide";
  /** Somebody else is clearly closer to the ball than the man you have. */
  swap: boolean;
  /** Meter in tenths, and whether this side is on fire. */
  heat: number;
  lit: boolean;
}
export const NOTHING: ArcadeNow = { mode: "", dodge: false, away: false, jump: false, down: "hurdle", swap: false, heat: 0, lit: false };

export function arcadeNow(s: PlaySim, side: "o" | "d", mine: boolean): ArcadeNow {
  const heat = Math.floor(s.heat[side] * 10 + 1e-6);
  const base = { ...NOTHING, heat, lit: s.lit[side] };
  if (s.result || s.phase === "pre" || s.phase === "motion") return base;
  if (side === "o") {
    if (s.phase === "live") return { ...base, mode: "pass", dodge: !!s.rusher, away: s.t > 2.3 || s.pressure > 0.55 };
    if (s.phase === "air") return { ...base, mode: mine ? "catch" : "" };
    const c = s.phase === "run" ? s.carrier() : undefined;
    if (!c || !mine) return base;
    const goal = 100 - s.o.los - c.y;
    return { ...base, mode: "run", down: s.scramble && c === s.qb ? "slide" : goal < 3.2 ? "dive" : "hurdle" };
  }
  const me = s.userDef ? s.byId.get(s.userDef) : undefined;
  if (!me || s.phase === "ret") return base;
  const at = s.ball.air ? { x: s.ball.air.x1, y: s.ball.air.y1 } : s.phase === "run" ? s.carrier() : undefined;
  let swap = false;
  if (at) {
    const d = Math.hypot(me.x - at.x, me.y - at.y);
    if (d > 5) swap = s.ents.some((e) => e.side === "d" && e !== me && e.stun <= 0 && !e.blk && !e.role.startsWith("DL") && Math.hypot(e.x - at.x, e.y - at.y) < d - 3);
  }
  if (s.lockedBy) return { ...base, mode: "rush", swap };
  if (s.phase === "live") return { ...base, mode: "cover", jump: s.canJump };
  return { ...base, mode: s.phase === "air" ? "ball" : "tackle", swap };
}
export const nowKey = (n: ArcadeNow) => `${n.mode}|${n.dodge}|${n.away}|${n.jump}|${n.down}|${n.swap}|${n.heat}|${n.lit}`;

/** The answer to each way a tackler comes, as a move of the thumb. */
const SWIPES = { low: { mark: "↑", word: "LOW" }, square: { mark: "↔", word: "SQUARE" }, side: { mark: "●", word: "SIDE: TAP" }, wrap: { mark: "●", word: "WRAP: TAP" } } as const;
const GOLD = "#ffd21f";
const WHITE = "#ffffff";
/** A tag over a man: a shape, a word, and a bar that runs out as he gets there. */
function tag(c: CanvasRenderingContext2D, x: number, y: number, mark: string, word: string, left: number, hot: boolean) {
  c.font = "italic 800 17px 'Barlow Condensed', Barlow, system-ui, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  const text = `${mark} ${word}`;
  const w = c.measureText(text).width + 18;
  c.fillStyle = hot ? GOLD : "rgba(8,12,24,0.9)";
  c.beginPath();
  c.moveTo(x - w / 2 + 5, y - 13);
  c.lineTo(x + w / 2 + 5, y - 13);
  c.lineTo(x + w / 2 - 5, y + 13);
  c.lineTo(x - w / 2 - 5, y + 13);
  c.closePath();
  c.fill();
  c.fillStyle = hot ? "#14100a" : WHITE;
  c.fillText(text, x, y + 1);
  // Time left: press as it runs out.
  c.fillStyle = hot ? "#14100a" : GOLD;
  c.fillRect(x - w / 2 + 2, y + 9, (w - 6) * Math.max(0, Math.min(1, left)), 3);
}

export function drawArcade(c: CanvasRenderingContext2D, st: Stage, sim: PlaySim, o: { /** The runner is played with swipes: the tag says which. */ swipe?: boolean; side: "o" | "d"; mine: boolean; w: number; h: number; clock: number }) {
  if (sim.result) return;
  const over = (id: string, up = 24): [number, number] | null => {
    const p = st.headOf(id);
    return p?.[3] ? [Math.max(52, Math.min(o.w - 52, p[0])), Math.max(70, p[1] - up)] : null;
  };
  if (o.side === "o") {
    const w = o.mine ? sim.duel : null;
    if (w) {
      const p = over(w.id);
      // (A person on defense shows nothing until he commits.)
      const s = o.swipe ? SWIPES[w.how] : w.how === "wrap" ? { mark: "●", word: "WRAP" } : SHAPE[w.how];
      // Off the runner's own head and name: out to the side the tackler is on.
      const run = sim.ball.held ? st.headOf(sim.ball.held) : null;
      if (p && run?.[3] && Math.abs(p[0] - run[0]) < 92 && p[1] > run[1] - 40 && p[1] < run[1] + 34) p[0] = Math.max(52, Math.min(o.w - 52, run[0] + (p[0] < run[0] ? -92 : 92)));
      if (p) tag(c, p[0], p[1], s.mark, s.word, w.eta / 0.62, w.eta < 0.24);
    }
    const r = sim.rusher;
    const p = r ? over(r.id) : null;
    if (r && p) tag(c, p[0], p[1], "!", "DODGE", r.eta / 0.62, r.eta < 0.24);
    return;
  }
  const me = sim.userDef ? sim.byId.get(sim.userDef) : undefined;
  if (!me) return;
  if (sim.phase === "live" && sim.eyes && !sim.rushes(me)) {
    // Where the quarterback is looking.
    const r = sim.byId.get(sim.eyes);
    const from = over(sim.qb.id, 4);
    const to = r ? st.project(r.x, r.y, 0) : null;
    if (from && to?.[3]) {
      c.strokeStyle = GOLD;
      c.globalAlpha = 0.75;
      c.lineWidth = 2.5;
      c.setLineDash([9, 7]);
      c.lineDashOffset = -o.clock * 60;
      c.beginPath();
      c.moveTo(from[0], from[1]);
      c.lineTo(to[0], to[1]);
      c.stroke();
      c.setLineDash([]);
      c.beginPath();
      c.ellipse(to[0], to[1], Math.max(12, to[2] * 1.1), Math.max(6, to[2] * 0.5), 0, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha = 1;
    }
  }
  const run = sim.phase === "run" ? sim.carrier() : undefined;
  if (run && sim.cue && sim.duel?.id === me.id) {
    // (Above his name, which stays over his helmet while he runs.)
    const p = over(run.id, 46);
    if (p) tag(c, p[0], p[1], sim.cue === "cut" ? "■" : "●", sim.cue === "cut" ? "CUT" : "POWER", sim.duel.eta / 0.62, sim.duel.eta < 0.24);
  }
}

/** Who has FIRE: flames round the feet of everybody on that side, and a streak behind a man who runs. Gone with the play. */
export function drawFire(c: CanvasRenderingContext2D, st: Stage, sim: PlaySim, clock: number) {
  if (sim.result || (!sim.lit.o && !sim.lit.d)) return;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  for (const e of sim.ents) {
    if (!sim.lit[e.side]) continue;
    const p = st.project(e.x, e.y, 0);
    if (!p[3]) continue;
    const flick = 1 + Math.sin(clock * 17 + e.x * 3 + e.y) * 0.12;
    const r = Math.max(9, p[2] * 0.95) * flick;
    const speed = Math.hypot(e.vx, e.vy);
    if (speed > 2.5) {
      const back = st.project(e.x - e.vx * 0.22, e.y - e.vy * 0.22, 0);
      if (back[3]) {
        c.strokeStyle = "rgba(255,106,20,0.55)";
        c.lineWidth = r * 0.55;
        c.beginPath();
        c.moveTo(p[0], p[1]);
        c.lineTo(back[0], back[1]);
        c.stroke();
      }
    }
    c.fillStyle = "rgba(255,110,20,0.28)";
    c.beginPath();
    c.ellipse(p[0], p[1], r, r * 0.45, 0, 0, Math.PI * 2);
    c.fill();
    // (The near half only, so it never crosses his legs.)
    c.strokeStyle = "rgba(255,150,40,0.95)";
    c.lineWidth = 3;
    c.beginPath();
    c.ellipse(p[0], p[1], r, r * 0.45, 0, 0, Math.PI);
    c.stroke();
  }
  c.restore();
}

/** The words for a thing that just happened, over the man it happened to. */
export function arcadeWord(e: string): { id: string; text: string; big: boolean } | null {
  const [k, a = "", b = "", c = "", how = ""] = e.split(":");
  if (k === "beat") return a === "dodge" ? { id: b, text: how === "2" ? "SLIPPED HIM!" : "GOT AWAY", big: how === "2" } : { id: c, text: how === "2" ? ({ juke: "BROKE HIS ANKLES!", spin: "SPUN HIM!", power: "GET OFF ME!", hurdle: "OVER HIM!" }[a] ?? "WHIFF!") : "GOT BY", big: how === "2" };
  // (Only when the dice say it was FIRE: sim.ts.)
  if (k === "fired") return { id: b, text: a === "broke" ? "FIRE: BROKE THE TACKLE" : a === "catch" ? "FIRE: HELD ON" : "FIRE: MADE THE TACKLE", big: true };
  if (k === "bighit") return { id: a, text: "BIG HIT!", big: true };
  return null;
}
/** A knockout's word (ko.ts), for the big letters across the top. */
export function koSays(e: string): string | null {
  const [k, name = "", by = "", on = ""] = e.split(":");
  return k === "ko" && name in KO_WORDS ? koText(name as KoName, by, on) : null;
}
/** The move whose beaten man a runner's takeover shows in its own way (stage3d.ts `made`): Ankle Breaker and Bulldozer. */
const OWN: Record<string, string> = { ankles: "juke", dozer: "power" };
/** The same event as the player models know it, until they have a move of their own for it. */
export const stageWord = (e: string, take?: { by: string; what: string }): string =>
  e.startsWith("beat:") && !e.startsWith("beat:dodge") && !(take && OWN[take.what] && e.startsWith(`beat:${OWN[take.what]}:${take.by}:`)) ? "ankles" : e;
