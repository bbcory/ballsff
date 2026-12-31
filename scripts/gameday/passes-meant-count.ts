/** Football by hand: how often does the man get it who was meant (PlaySim.aimAt)? bun scripts/gameday/passes-meant-count.ts. Real downs, nobody plays the passer; a man at random is meant, the pull points at him with a thumb error. */
import { readFileSync } from "node:fs";
import { makeRng } from "../../src/lib/games/rng";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { ALL_PLAYS } from "../../src/lib/rebuild/play/design";
import { cleanHeat, startOf } from "../../src/lib/rebuild/play/arcade";
import { PlaySim, slingshot } from "../../src/lib/rebuild/play/sim";
import { seeded } from "../../src/lib/rebuild/ratings";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";

const pack = JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), save = (newSave as (...a: unknown[]) => Parameters<typeof rosterOf>[0])(pack, 6, 0, 3), g = seeded(287), pick = <T,>(l: readonly T[]) => l[Math.floor(g.next() * l.length)]!;
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t))), passes = ALL_PLAYS.filter((p) => p.kind === "pass"), LOOKS = ["man", "zone", "deep", "blitz"] as const;
type Moment = { s: PlaySim; meant: PlaySim["targets"][number] };
const moments: Moment[] = [];
for (let n = 0; moments.length < 300 && n < 3000; n++) {
  const s = new PlaySim({ off: pick(L), def: pick(L), play: pick(passes), look: pick(LOOKS), los: 20 + Math.floor(g.next() * 55), rng: makeRng(n + 1), arcade: startOf(cleanHeat(undefined), 0, 1, 1, 40) } as unknown as ConstructorParameters<typeof PlaySim>[0]);
  s.snap();
  const at = 0.8 + g.next() * 1.9;
  for (let i = 0; i < 400 && !(s.phase === "live" && s.t >= at) && !s.result; i++) s.step();
  if (s.phase === "live" && s.targets.length > 2) moments.push({ s, meant: pick(s.targets) });
}
const deg = (a: number) => (a * 180) / Math.PI, turn = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
console.log(moments.length, "moments,", (moments.reduce((a, m) => a + m.s.targets.length, 0) / moments.length).toFixed(1), "men each");
for (const kind of ["lob", "bullet"] as const) for (const aim of ["where he is", "where he'll be"] as const) for (const err of [0, 5, 10, 20]) {
  let wrong = 0, spot = 0, none = 0;
  const why = { "two men within 8 degrees of each other": 0, "the pull was nearer to the other one": 0, "how far he pulled": 0 }, by = { short: [0, 0], middle: [0, 0], deep: [0, 0] };
  for (const { s, meant } of moments) {
    const q = s.qb, led = s as unknown as { meet(r: unknown, k: string): [number, number, number] }, to = aim === "where he is" ? [meant.x, meant.y] : led.meet(meant, kind === "bullet" ? "bullet" : "touch");
    const [dx, dy] = [to[0]! - q.x, to[1]! - q.y], far = Math.hypot(dx, dy), a = Math.atan2(dx, dy) + (g.next() < 0.5 ? -1 : 1) * (err * Math.PI) / 180, d = far * (1 + g.normal() * (err ? 0.2 : 0)), len = Math.min(150, Math.max(24, (d / s.armRange) * 150)), sl = slingshot(-Math.sin(a) * len, Math.cos(a) * len, 150);
    // (As the thumb gives it, play-field.tsx aimOf: 150 points are a full pull, under 24 is none, and clearly backwards is a run.)
    if (!sl) { none++; continue; }
    const go = Math.max(3, sl.power * s.armRange), r = s.aimAt(q.x + sl.dx * go, q.y + sl.dy * go, kind);
    const b = by[far < 8 ? "short" : far < 18 ? "middle" : "deep"];
    b[1]!++;
    if (r.to === meant && r.on) continue;
    if (!r.on) { spot++; if (r.to === meant) continue; }
    wrong++;
    b[0]!++;
    const off = (m: { x: number; y: number }) => Math.abs(deg(turn(Math.atan2(m.x - q.x, m.y - q.y) - a))), between = Math.abs(deg(turn(Math.atan2(r.to.x - q.x, r.to.y - q.y) - Math.atan2(meant.x - q.x, meant.y - q.y))));
    why[between < 8 ? "two men within 8 degrees of each other" : off(r.to) < off(meant) ? "the pull was nearer to the other one" : "how far he pulled"]++;
  }
  console.log(`${kind.padEnd(6)} ${aim.padEnd(14)} ${String(err).padStart(2)} deg | wrong ${wrong} (${Math.round((wrong / moments.length) * 100)}%) | at nobody ${spot} | no throw ${none} | ${Object.entries(why).map(([k, v]) => `${k} ${v}`).join(", ")} | short ${by.short.join("/")} middle ${by.middle.join("/")} deep ${by.deep.join("/")}`);
}
