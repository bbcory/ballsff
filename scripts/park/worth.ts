// Park: what each kind of shot is worth to each man, with nobody near and with a man on him (no release timing: the computer's own shot).
import { readShot } from "../../src/lib/rebuild/nba/play/shot";
import { PARK_TEAMS, testSquad } from "../../src/lib/park/game/teams";
const row = (n: string, p: any) => {
  const f = (x: number, y: number, open: number, sp = 0, tw = 0) => {
    const r = readShot(p.a, p.ht, x, y, open, sp, tw, false, undefined, 0.7);
    return `${r.kind[0]}${(r.base * (r.three ? 3 : 2)).toFixed(2)}`;
  };
  console.log(n.padEnd(10), "three open/ordinary/tight", f(25, 30, 0.8), f(25, 30, 0), f(25, 30, -0.6), " mid", f(25, 20, 0.8), f(25, 20, 0), f(25, 20, -0.6), " drive", f(25, 12, 0.5, 12, 1), f(25, 12, 0, 12, 1), f(25, 12, -0.6, 12, 1), " under", f(25, 8, 0.5), f(25, 8, -0.3));
};
for (const p of testSquad()) row(p.n, p);
for (const t of PARK_TEAMS) for (const p of t.players) row(p.n, p);
