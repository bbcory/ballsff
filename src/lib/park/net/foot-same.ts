/**
 * Park online, a measuring tool (never shipped in a screen): is football Park the same game on two different kinds of
 * phone? Football for two runs the game on both phones from the same calls (foot-kit.ts). That only holds if the
 * engine's arithmetic comes out the same on both, and sin, cos and the like may round differently between an iPhone's
 * engine and Android's.
 *
 * `record` plays games with made-up thumbs and writes each down out: the game as the down began, every call with its
 * step, a mark of where every man and the ball were every few steps, and the game as the down ended. `replay` plays
 * one such down again from that and says where, if anywhere, it parted. Run the two on different engines
 * (scripts/park/foot-same.ts: bun is the iPhone's engine, Chrome is Android's).
 */
import { makeRng } from "@/lib/games/rng";
import { LotDoor, type LotSave } from "@/lib/park/football/lot/door";
import { crew } from "@/lib/park/football/people";

type Call = [step: number, what: string, k: number, ...args: (number | string | boolean)[]];
export interface SameDown {
  seed: number;
  snaps: number;
  save: LotSave;
  calls: Call[];
  /** A mark of every man and the ball, every `EVERY` steps. */
  marks: number[];
  steps: number;
  /** The game as the next choice began, as text. */
  end: string;
}
const EVERY = 10;
const guest = () => ({ ...crew("Guest", 5)[4]!, id: "guest", n: "Guest" });
const isTop = (s: string) => s === "call" || s === "try" || s === "over";

const bits = new DataView(new ArrayBuffer(8));
/** Every digit of where the men and the ball are: two games with the same mark are the same to the last bit. */
function mark(door: LotDoor): number {
  let h = 2166136261;
  const eat = (v: number) => {
    bits.setFloat64(0, v);
    h = Math.imul(h ^ bits.getUint32(0), 16777619);
    h = Math.imul(h ^ bits.getUint32(4), 16777619);
  };
  const sim = door.game.now?.down.sim;
  if (!sim) return 0;
  for (const e of sim.ents) for (const v of [e.x, e.y, e.dir]) eat(v);
  for (const v of [sim.ball.x, sim.ball.y, sim.ball.z]) eat(v);
  return h >>> 0;
}
function make(door: LotDoor, [, what, k, ...a]: Call) {
  if (what === "call") door.call(k, a[0] as never, a[1] as boolean);
  else if (what === "snap") door.snap(k);
  else if (what === "tryFor") door.tryFor(k, a[0] as 1 | 2);
  else if (what === "stick") door.stick(k, a[0] as number, a[1] as number);
  else door.press(k, what, ...(a as (number | string)[]));
}

const PLAYS = ["cross", "deep", "flood", "pitch"] as const;
const BUTTONS: Record<string, (string | [string, number])[]> = {
  qb: ["throwAway", "dodge"],
  skill: ["cut", "callBall", ["juke", 1], ["juke", -1], "spin", "truck", "plunge", ["grab", 0]],
  def: ["lunge", "wrap", "swat", "jumpRoute", "plunge", ["playBall", 0], "strip"],
};

/** Play `downs` downs of one game for two people with made-up thumbs, and write each one out. */
export function record(team: string, seed: number, downs: number): SameDown[] {
  const door = new LotDoor(team, seed, undefined, 0, undefined, undefined, false, guest());
  door.seat(0, true);
  door.seat(1, true);
  const rng = makeRng(seed * 7919 + 13);
  const out: SameDown[] = [];
  let now: SameDown | null = null;
  let stage = "";
  for (let guard = 0; guard < 2_000_000; guard++) {
    const p = door.picture();
    if (p.stage !== stage && isTop(p.stage)) {
      if (now) {
        now.end = JSON.stringify(door.save());
        out.push(now);
      }
      if (p.stage === "over" || out.length >= downs) return out;
      now = {
        seed,
        snaps: door.game.g.snaps,
        save: JSON.parse(JSON.stringify(door.save())),
        calls: [],
        marks: [],
        steps: 0,
        end: "",
      };
    }
    stage = p.stage;
    const d = now!;
    const call = (c: Call) => (d.calls.push(c), make(door, c));
    const k = p.turn;
    if (p.stage === "call" && k >= 0 && rng.next() < 0.04)
      call([d.steps, "call", k, rng.pick(PLAYS), rng.next() < 0.5]);
    else if (p.stage === "try" && k >= 0 && rng.next() < 0.04)
      call([d.steps, "tryFor", k, rng.next() < 0.5 ? 1 : 2]);
    else if (p.stage === "line" && k >= 0 && p.job[k as 0 | 1] === "qb" && rng.next() < 0.03)
      call([d.steps, "snap", k]);
    else if (p.stage === "play")
      for (const s of [0, 1] as const) {
        if (d.steps % 6 === s * 3)
          call([d.steps, "stick", s, (rng.int(33) - 16) / 16, (rng.int(33) - 16) / 16]);
        const job = p.job[s];
        if (job && rng.next() < 0.03) {
          const b = rng.pick(BUTTONS[job]!);
          call(typeof b === "string" ? [d.steps, b, s] : [d.steps, b[0], s, b[1]]);
        }
      }
    if (d.steps % EVERY === 0) d.marks.push(mark(door));
    door.step();
    d.steps++;
  }
  return out;
}

export interface SameResult {
  /** The first step at which a man or the ball was somewhere else (to the last bit), or -1: never. */
  parted: number;
  /** What the game was doing then. */
  when: string;
  /** The down ended in the same game (same score, spot, down, everything the next choice starts from). */
  sameEnd: boolean;
}
/** Play one written-out down again, here. */
export function replay(d: SameDown): SameResult {
  const door = LotDoor.load(JSON.parse(JSON.stringify(d.save)), undefined, guest());
  let [at, parted, when] = [0, -1, ""];
  for (let s = 0; s < d.steps; s++) {
    while (at < d.calls.length && d.calls[at]![0] === s) make(door, d.calls[at++]!);
    if (parted < 0 && s % EVERY === 0 && mark(door) !== d.marks[s / EVERY]) {
      parted = s;
      const sim = door.game.now?.down.sim;
      when = `${door.stage}${sim ? ` ${sim.phase}${sim.ball.air ? " ball in the air" : ""}` : ""}`;
    }
    door.step();
  }
  return { parted, when, sameEnd: JSON.stringify(door.save()) === d.end };
}

/** Many downs, counted. */
export function replayAll(all: SameDown[]) {
  const r = all.map(replay);
  const parted = r.filter((x) => x.parted >= 0);
  const when: Record<string, number> = {};
  for (const x of parted) when[x.when] = (when[x.when] ?? 0) + 1;
  return {
    downs: all.length,
    parted: parted.length,
    otherEnd: r.filter((x) => !x.sameEnd).length,
    partedButSameEnd: parted.filter((x) => x.sameEnd).length,
    when,
    first: parted.slice(0, 5).map((x) => x.parted),
  };
}
