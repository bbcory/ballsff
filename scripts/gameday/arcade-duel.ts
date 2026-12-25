/**
 * Person against person: whole online-style matches between modeled people (play/people.ts), same team on both sides, every
 * match played twice with the seats swapped.
 *   bun scripts/gameday/arcade-duel.ts <pairs> <matches> [lag ms for the first person] [worse|even] [salt for fresh matches] [share: ms of delay the other person is given too] [two-point tries: yes|never|always]
 *   pairs: good-masher,good-average,average-masher,good-good ...     worse = the first person gets the weaker team
 */
import { readFileSync } from "node:fs";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
import { playMatch, type Kind } from "../../src/lib/rebuild/play/people";

const share = Number(process.argv[7] ?? 0);
const [pairs, N, lagMs, teamsArg, salt] = [process.argv[2] ?? "good-masher", Number(process.argv[3] ?? 200), Number(process.argv[4] ?? 0), process.argv[5] ?? "even", process.argv[6] ?? ""];
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const L = Array.from({ length: 32 }, (_, t) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)));
const rate = (t: number) => (Object.values(L[t]!).flat() as { ovr?: number }[]).reduce((s, p) => s + (p?.ovr ?? 0), 0);
const order = Array.from({ length: 32 }, (_, t) => t).sort((a, b) => rate(a) - rate(b));
const pct = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(1)}%`;
const MOVES = ["beat:juke", "beat:power", "beat:hurdle", "beat:spin", "beat:dodge", "bighit", "jumpgo", "burned", "play"];

for (const pair of pairs.split(",")) {
  const [a, b] = pair.split("-") as [Kind, Kind];
  const c = { win: 0, draw: 0, first: 0, leads: 0, close: 0, secs: 0, downs: 0, fires: 0, tries: 0, two: 0 };
  // [the first person's offense, the other's]
  const S = [0, 1].map(() => ({ pts: 0, n: 0, y: 0, td: 0, int: 0, sack: 0, inc: 0, ru: 0, ry: 0, ev: {} as Record<string, number> }));
  const big = new Map<string, number>();
  const t0 = performance.now();
  for (let g = 0; g < N; g++) {
    const teams = teamsArg === "worse" ? ([L[order[8]!]!, L[order[23]!]!] as const) : ([L[g % 32]!, L[g % 32]!] as const);
    let [lead, late] = [0, false];
    const { m, seat } = playMatch(a, b, g, teams, {
      lag: lagMs / 1000, share: share / 1000, two: (process.argv[8] ?? "yes") as "yes" | "never" | "always", salt, onFire: () => c.fires++,
      onDown: ({ sim, result: r, play, mine, m: now }) => {
        const s = S[mine ? 0 : 1]!;
        if (now.log[now.log.length - 1]?.match(/Two points|No good|Taken back/)) (c.tries++, (c.two += +now.log[now.log.length - 1]!.startsWith("Two")));
        const y = ["run", "pass", "sack"].includes(r.kind) ? r.yards : 0;
        s.n++, (s.y += y), (s.td += +r.td), (s.int += +(r.kind === "int")), (s.sack += +(r.kind === "sack")), (s.inc += +(r.kind === "inc"));
        if (r.kind === "run") (s.ru++, (s.ry += y));
        if (mine && (r.td || y >= 15)) big.set(play.id, (big.get(play.id) ?? 0) + 1);
        for (const e of new Set(sim.events.map((x) => (x.startsWith("beat") ? x.split(":").slice(0, 2).join(":") : x.split(":")[0]!)))) s.ev[e] = (s.ev[e] ?? 0) + 1;
        c.secs += sim.t;
        c.downs++;
        const seatA = (g & 1) as 0 | 1;
        const d = Math.sign(now.score[seatA] - now.score[seatA ? 0 : 1]);
        if (d && lead && d !== lead) c.leads++;
        if (d) lead = d;
        if (now.drive >= 4 && !now.over) late ||= Math.abs(now.score[0] - now.score[1]) <= 7;
      },
    });
    const [x, z] = [m.score[seat], m.score[seat ? 0 : 1]];
    c.win += x > z ? 1 : x === z ? 0.5 : 0;
    c.draw += +(x === z);
    const f = m.seed & 1;
    c.first += m.score[f]! > m.score[f ? 0 : 1]! ? 1 : x === z ? 0.5 : 0;
    S[0]!.pts += x;
    S[1]!.pts += z;
    c.close += +late;
  }
  const w = c.win / N;
  console.log(`${pair.padEnd(15)} ${pct(c.win, N)} won (±${(Math.sqrt((w * (1 - w)) / N) * 100).toFixed(1)}) ${lagMs ? `lag ${lagMs} ms ${share ? `(the other ${share}) ` : ""}` : ""}${teamsArg === "worse" ? "with the weaker team " : ""}| draws ${pct(c.draw, N)}, ball first won ${pct(c.first, N)}, lead changes ${(c.leads / N).toFixed(2)}, close late ${pct(c.close, N)}, ${(c.downs / N).toFixed(0)} downs of ${(c.secs / c.downs).toFixed(1)}s, fires ${(c.fires / N).toFixed(1)}, tries for two ${(c.tries / N).toFixed(2)} (${pct(c.two, c.tries)} good), ${big.size} plays made a big gain [${((performance.now() - t0) / 1000).toFixed(0)}s]`);
  for (const [i, s] of S.entries()) console.log(`   ${(i ? b : a).padEnd(8)} ${(s.pts / N).toFixed(1)} pts, ${(s.y / s.n).toFixed(2)} a play, ypc ${(s.ry / Math.max(1, s.ru)).toFixed(1)}, td ${pct(s.td, s.n)} int ${pct(s.int, s.n)} sack ${pct(s.sack, s.n)} inc ${pct(s.inc, s.n)} | on his downs: ${MOVES.map((k) => `${k.replace("beat:", "")} ${pct(s.ev[k] ?? 0, s.n)}`).join(" ")}`);
}
