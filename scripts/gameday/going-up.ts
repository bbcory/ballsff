// Rebounds, career, by a center: how many balls come off near him, and what going up for one gives him today, by when he goes.   bun scripts/gameday/going-up.ts <games>
import { TRIAL } from "./ahead";
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
const N = Number(process.argv[2] ?? 40), P5 = ["PG", "SG", "SF", "PF", "C"], pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8"));
const ros = (t: number) => pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((p: any, q: any) => q.mpg - p.mpg).slice(0, 10).sort((p: any, q: any) => P5.indexOf(p.p) - P5.indexOf(q.p)).map(toPlayer);
for (const how of ["never goes up", "at once", "late", "in time"] as const) {
  let [near, got, inside, gotIn] = [0, 0, 0, 0];
  for (let seed = 1; seed <= N; seed++) {
    const us: any[] = ros(seed % 30); us[4] = { ...us[4], id: "me", cx: { f: { ...fineOf(us[4]) }, feel: true } };
    const s: any = new HoopSim({ seed, off: [], teams: [us, ros((seed + 11) % 30)], mode: "game", quarter: 4, human: [true, false], ease: 0.3, arcade: { flow: true, plays: true, stunts: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60, level: "pro" } } as any), t: any = new WholeThumb(s, 0, makeRng(seed + 1), "ordinary", "lazy");
    const real = s.contest.bind(s), shoot = s.shootDown.bind(s); let mine = false; s.contest = (w: any) => { if (mine || !s.loose()) real(w); }; s.shootDown = (w: any) => { if (mine || !s.loose()) shoot(w); };
    let seen = 0, had = false, pressed = false, close = false, box = false;
    while (s.phase !== "final") {
      const me = s.me(), b = s.ball; t.press();
      if (me && b.state === "loose") {
        const d = Math.hypot(me.x - b.x, me.y - b.y); if (!had) (had = true), (pressed = false), (close = false); if (d < 6 && !close) { close = true; const foe = s.ents.filter((e: any) => e.side !== me.side).sort((p: any, q: any) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0]; box = !!foe && Math.hypot(me.x - 25, me.y - 5.25) < Math.hypot(foe.x - 25, foe.y - 5.25); near++; if (box) inside++; }
        const falls = b.vz === undefined ? 0 : b.vz, go = how === "at once" ? close : how === "in time" ? close && b.z < 11.5 && falls < 0 && d < 4 : how === "late" ? close && b.z < 8.2 && falls < 0 : false;
        if (go && !pressed && me.jump <= 0) { pressed = true; mine = true; me.side === 1 ? real(0) : shoot(0); mine = false; }
      } else had = false;
      s.step(); for (; seen < s.events.length; seen++) { const e = s.events[seen]; if (e.k === "reb" && close) { if (me && s.ents[e.e] === me) { got++; if (box) gotIn++; } close = false; } }
    }
  }
  console.log(`${TRIAL.trim()}: ${how.padEnd(14)} ${(near / N).toFixed(1)} come off within six feet of him a game, he gets ${Math.round((100 * got) / near)}% · nearer the rim than their nearest man ${Math.round((100 * inside) / near)}% of the time: then ${Math.round((100 * gotIn) / Math.max(1, inside))}%, else ${Math.round((100 * (got - gotIn)) / Math.max(1, near - inside))}%`);
}
