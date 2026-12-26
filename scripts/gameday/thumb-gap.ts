// How much does the thumb decide? The same team on both sides (his own copy, played by the computer, guards him), and only the thumb changes. Wins in 100.
//   bun scripts/gameday/thumb-gap.ts <career|park|five> <thumb> <first seed> <last>
// career: one man in a whole career game. park: one man of three, to 21. five: the whole team in the person's hands, a regular game.
// thumbs: average (good habits, an ordinary release, sees half of it on defense), good, masher; and the good one in parts: release (only his release is good), hands (only his defense is),
// attack (only his offense), lost (bad habits too), none (he touches nothing).
import { TRIAL } from "./ahead";
import { readFileSync } from "node:fs";
import { toGame } from "@/lib/career/nba/engine/player";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { begin, testKit } from "@/lib/career/nba/world/testkit";
import { overall } from "@/lib/career/nba/world/ratings";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { testSquad } from "@/lib/park/game/teams";
import { ParkThumb } from "@/lib/park/game/thumbs";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
const [mode = "career", thumb = "good", a = "1", b = "50"] = process.argv.slice(2);
const KIND: Record<string, [any, any]> = { average: ["slower", "ordinary"], good: ["sharp", "sharp"], masher: ["wild", "wild"], attack: ["sharp", "ordinary"], hands: ["slower", "sharp"], lost: ["ordinary", "ordinary"], none: ["still", "lazy"], /* good with the ball; on defense: */ hides: ["sharp", "lazy"], /* touches nothing */ chases: ["sharp", "chaser"], /* only moves */ counts: ["sharp", "timer"], /* presses by feel, not by a light */ presses: ["sharp", "mashBoth"] /* presses everything */ };
const [off, def] = KIND[thumb]!, P5 = ["PG", "SG", "SF", "PF", "C"];
const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
const ros = (t: number) => pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((p: any, q: any) => q.mpg - p.mpg).slice(0, 10).sort((p: any, q: any) => P5.indexOf(p.p) - P5.indexOf(q.p)).map(toPlayer);
const copy = (l: any[]) => l.map((p) => ({ ...p, id: `${p.id}x` }));
let [n, won, us, them, pts, fga, fgm, ast, tov, stops] = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; const k = mode === "career" ? testKit() : null;
for (let seed = Number(a); seed <= Number(b); seed++) {
  let score: [number, number], me: any = null;
  if (mode === "career") {
    const at = process.env["POS"] ? P5.indexOf(process.env["POS"]!) : seed % 5, pos = P5[at]!, s = begin(k!, { seed: seed * 31, pos: pos as any, build: seed % 6 }), t = k!.engine.tables[pos]!, bd = t.starters[seed % 6]!.build, p = s.player as any;
    p.open = true; p.age = 27; p.ceil = { ...p.ceil, ...bd.ceil }; p.now = { ...t.start(bd, 27) };
    for (let q = 0; q < 40 && Math.round(overall(p)) !== 82; q++) for (const x of Object.keys(p.now)) p.now[x] = Math.min(99, Math.max(30, p.now[x] + (overall(p) < 82 ? 1 : -1)));
    const mine = ros((seed * 7) % 30); mine[at] = toGame(p);
    const his = copy(mine), clone = his[at]; his[at] = { ...clone, cx: { ...clone.cx, feel: undefined, sig: undefined, also: undefined } };
    const side = (roster: any[], name: string) => ({ name, ab: name, c: "#112233", c2: "#ffffff", ovr: 78, roster });
    const g = new CareerGame({ sport: "nba", mode: "full", level: "pro", seed, player: p, us: side(mine, "US"), them: side(his, "TH"), home: seed % 2 === 0, role: { starter: true, share: 0.75 }, trust: 60, chem: 60 } as any, { ease: 0, cpu: 0, arcade: true, shifts: true, flow: true, plays: true, stunts: true } as any), rng = makeRng(seed + 5);
    while (g.carry()) { const h = g.hoop as any, th = new WholeThumb(h, h.career.team, rng, off, def); for (let i = 0; i < 32400; i++) { th.press(); if (g.tick()) break; } g.settle(); }
    const r = g.result(); score = r.score as any; const st: any = r.stats; me = { pts: st.pts, fga: st.fga, fgm: st.fgm, ast: st.ast, tov: st.tov };
  } else if (mode === "park") {
    const g = new ParkGame({ seed, squad: testSquad(), seats: [seed % 3], foe: "sunday", away: { squad: copy(testSquad()), seats: [] } } as any);
    const t = new ParkThumb(g, makeRng(seed + 1), "good"); (t as any).inner = new WholeThumb(g.sim, 0, makeRng(seed + 1), off, def); if (thumb === "masher") (t as any).skill = "masher";
    for (let i = 0; i < 60 * 60 * 25 && !g.over; i++) { t.press(); g.step(); }
    score = [...g.sim.score] as any; me = g.manOf(0)!.st;
  } else {
    const l = ros(seed % 30), s: any = new HoopSim({ seed, off: [], teams: [l, copy(l)], mode: "game", quarter: 4, human: [true, false], ease: 0, arcade: { flow: true, plays: true, stunts: true } } as any), t = new WholeThumb(s, 0, makeRng(seed + 1), off, def);
    while (s.phase !== "final") { t.press(); s.step(); }
    score = [...s.score] as any; me = { pts: 0, fga: 0, fgm: 0, ast: 0, tov: 0 };
  }
  n++; if (score[0] > score[1]) won++; else if (score[0] === score[1]) won += 0.5; us += score[0]; them += score[1]; pts += me.pts; fga += me.fga; fgm += me.fgm; ast += me.ast; tov += me.tov;
}
void stops; console.log(JSON.stringify({ mode: mode + (process.env["POS"] ? ` ${process.env["POS"]}` : "") + TRIAL, thumb, n, won, us, them, pts, fga, fgm, ast, tov }));
