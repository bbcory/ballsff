/** Step 1 of slice E counted at the Lot, by team: one ball to the person's receiver, what becomes of it for each of the four thumbs against each of the eight teams, and every
 *  pick looked at: where the ball was on the corner's body when he took it, and what that same ball asked of our man.   bun scripts/air/lot-count.ts <team id> [downs]
 *  A count, nothing else: the engine is asked exactly as scripts/air/down.ts asks it. `--strict`: the corner can't put a hand on a ball our man has to leap or dive for. */
import { makeRng } from "../../src/lib/games/rng";
import { setParkField } from "../../src/lib/park/field";
import { footballLineup } from "../../src/lib/park/football/brain/men";
import { lineupOf, ParkDown } from "../../src/lib/park/football/down";
import { crew } from "../../src/lib/park/football/people";
import { PARK_PLAYS } from "../../src/lib/park/football/plays";
import { FOOTBALL_TEAMS, footballTeam } from "../../src/lib/park/football/teams";
import { THUMBS } from "./goals";
setParkField("lot");
type Who = keyof typeof THUMBS | "off";
const WHO: Who[] = ["perfect", "good", "first", "off"];
// His four and him, in the order the Lot hands them to a down when he is the receiver (lot/game.ts): who throws, who snaps, two more, then him.
const mates = crew("Mate", 5).slice(0, 4), me0 = crew("You", 5)[4]!;
const US = lineupOf([...mates, me0]), passes = PARK_PLAYS.filter((p) => p.play.kind === "pass" && p.id !== "pitch");
interface Pick { needs: string; thrown: string; z: number; flat: number; front: number; apart: number; speed: number }
function down(team: string, n: number, who: Who, look: "man" | "zone", strict: boolean) {
  const d = new ParkDown({ off: US, def: footballLineup(footballTeam(team), 5), play: passes[n % passes.length]!, look, men: 5, count: 2, los: 60, rng: makeRng(n + 1), heat: { o: 0, d: 0 } }), s = d.sim, r = makeRng(n * 31 + 5);
  s.o.air = 1;
  const me = s.byId.get(me0.id)!, t = who === "off" ? { sd: 0, short: 0.3, off: 0 } : THUMBS[who], press = 0.26 + r.normal() * t.sd, short = t.short + r.normal() * t.off, side = r.normal() * t.off;
  s.takeOff(me.id, 0); s.snap();
  let up = false, pick: Pick | null = null, needs = "", thrown = "", line = 0;
  for (let i = 0; i < 900 && !s.result; i++) {
    const w = s.free, b = w?.ball, foe = w?.men[1];
    if (s.phase === "live" && s.t > 1.3 + (n % 3) * 0.3) s.throwTo(me.id, 0, [0, 0], (["touch", "lob", "bullet", "touch"] as const)[n % 4]!);
    if (b && w) {
      needs = b.needs ?? ""; thrown = String((s as unknown as { inAir: { thrown: string } }).inAir.thrown);
      if (who !== "off") {
        const left = b.aim.t - w.t, dx = b.aim.x + side - me.x, dy = b.aim.y - short - me.y, q = Math.min(1, Math.hypot(dx, dy) / Math.max(0.1, left) / 8.5 + 0.03), dist = Math.hypot(dx, dy) || 1;
        if (dist > 0.12) s.moveMe((dx / dist) * q, (dy / dist) * q); else s.moveMe(0, 0);
        if (!up && left <= press && b.needs !== "feet") (up = true), b.needs === "dive" ? s.leapOut() : s.leapUp();
      }
      if (strict && foe && !foe.leap && b.needs !== "feet" && !w.held) foe.spent = Math.max(foe.spent, 0.05);
    }
    const [bx, by, bz] = b ? [b.x, b.y, b.z] : [0, 0, 0];
    d.step();
    const f = s.free?.men[1], w2 = s.free, m = w2?.men[0];
    // He has it with his feet held at a line (air.ts keeps a man 0.4 inside every line): 1. And he was still going outward there, so without the wall he'd be over it: 2.
    if (!line && w2 && m && w2.held === m.id) {
      const gaps: [number, number][] = [[m.x - w2.left, -m.vx], [w2.right - m.x, m.vx], [w2.far - m.y, m.vy]], at = gaps.filter(([g]) => g <= 0.47);
      line = at.some(([, v]) => v > 0.5) ? 2 : at.length ? 1 : 0;
    }
    if (!pick && f && s.free!.held === f.id) {
      const [dx, dy] = [bx - f.x, by - f.y], flat = Math.hypot(dx, dy);
      pick = { needs, thrown, z: bz / f.tall, flat: flat / f.tall, front: flat > 0.01 ? (dx * Math.sin(f.dir) + dy * Math.cos(f.dir)) / flat : 1, apart: Math.hypot(me.x - f.x, me.y - f.y), speed: Math.hypot(f.vx, f.vy) / f.top };
    }
  }
  const res = s.result, kind = !res ? "none" : res.kind === "pass" ? "caught" : res.kind === "int" ? "picked" : res.kind === "inc" && res.by ? "knocked" : res.kind === "inc" ? "grass" : res.kind;
  return { kind, pick, needs, thrown, line, yards: res?.kind === "pass" ? res.yards : 0, td: !!res?.td };
}
const N = Number(process.argv[3]) || 200, strict = process.argv.includes("--strict"), ids = process.argv[2] && process.argv[2] !== "all" ? [process.argv[2]] : FOOTBALL_TEAMS.map((t) => t.id);
const med = (a: number[]) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1]! : 0), f2 = (x: number) => x.toFixed(2);
for (const id of ids) {
  const team = footballTeam(id);
  for (const look of ["man", "zone"] as const) for (const who of WHO) {
    const K: Record<string, number> = {}, picks: Pick[] = [], Y: number[] = [], byNeed: Record<string, [number, number]> = {}, L = [0, 0, 0];
    for (let n = 0; n < N; n++) {
      const x = down(id, n, who, look, strict);
      K[x.kind] = (K[x.kind] ?? 0) + 1;
      if (x.pick) picks.push(x.pick);
      if (x.kind === "caught") Y.push(x.yards), L[x.line]!++;
      const e = (byNeed[x.needs || "no ball"] ??= [0, 0]); e[0]++; if (x.kind === "caught") e[1]++;
    }
    const pn: Record<string, number> = {}, pt: Record<string, number> = {};
    for (const p of picks) { pn[p.needs] = (pn[p.needs] ?? 0) + 1; pt[p.thrown] = (pt[p.thrown] ?? 0) + 1; }
    const chest = picks.filter((p) => p.z <= 0.86).length, behind = picks.filter((p) => p.front < -0.35).length, run = picks.filter((p) => p.speed > 0.5).length;
    console.log([`L${team.level} ${id}`.padEnd(10), look.padEnd(4), who.padEnd(7), strict ? "STRICT" : "as built",
      `caught ${String(K.caught ?? 0).padStart(3)} picked ${String(K.picked ?? 0).padStart(2)} knocked ${String(K.knocked ?? 0).padStart(2)} grass ${String(K.grass ?? 0).padStart(3)} none ${K.none ?? 0}`,
      `| gain mid ${med(Y)} | caught with his feet held at a line ${L[1]! + L[2]!}, of those still going outward ${L[2]}`, `| caught of thrown by what it asks: ${Object.entries(byNeed).map(([k, v]) => `${k} ${v[1]}/${v[0]}`).join(" ")}`,
      `| picks by what it asked of our man: ${JSON.stringify(pn)} by throw: ${JSON.stringify(pt)}`,
      picks.length ? `| at the pick: ball at chest height ${chest}/${picks.length}, above it ${picks.length - chest}; behind him ${behind}; he was running ${run}; height mid ${f2(med(picks.map((p) => p.z)))} of his own, arm mid ${f2(med(picks.map((p) => p.flat)))}, our man mid ${f2(med(picks.map((p) => p.apart)))} yd away, nearest ${f2(Math.min(...picks.map((p) => p.apart)))}` : ""].join(" "));
  }
}
