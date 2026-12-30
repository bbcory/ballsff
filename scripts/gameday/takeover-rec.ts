// A receiver's takeover over whole seasons, as it was before and as it is now: the same games, by a scripted thumb that uses the new thing (rec-thumb.ts).
//   bun scripts/gameday/takeover-rec.ts <double|...> <earned|always|none> <thumb 0-1> <seasons> [WR|TE] [first season]
import { readFileSync } from "node:fs";
import { blankBuild } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { openNorm, rolesOf, scratch, spendFor } from "@/lib/career/open";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { makeRng } from "@/lib/games/rng";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { REC_IDS as WR, TE_IDS as TE } from "@/lib/rebuild/play/takes/rec";
const REC_IDS = process.argv[6] === "TE" ? TE : WR;
import { recThumb } from "./rec-thumb";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [which, mode, skill, N] = [
  process.argv[2] ?? "double",
  process.argv[3] ?? "earned",
  Number(process.argv[4] ?? 0.55),
  Number(process.argv[5] ?? 2),
];
const POS = process.argv[6] ?? "WR", first = Number(process.argv[7] ?? 0), ids = { ...REC_IDS }, id = POS === "TE" && which === "go" ? "main.move" : Object.keys(ids).find((k) => ids[k] === which)!;
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const side = (t: number) => ({
  name: save.teams[t]!.nick,
  ab: save.teams[t]!.ab,
  c: "#111",
  c2: "#eee",
  ovr: 80,
  roster: rosterOf(save, t),
});
const t = (tables() as any)[POS] as any;
// RATED=real: a finished build out of the builder, cut for the skill his takeover belongs to, with every point spent on the role that makes him best. Otherwise that number in everything.
const RATED = process.env.RATED ?? "97", slice = id.split(".")[1]!, cut = RATED === "real" ? [...t.pies.sets.skill].sort((a: any, b: any) => share(b) - share(a))[0] : t.pies.sets.skill[0];
function share(s: any) { const p = pieOf(t, s, t.pies.sets.body[0]) as any; return p.skill?.[slice] ?? p[slice] ?? 0; }
const pie = pieOf(t, cut, t.pies.sets.body[0]), bare = scratch(t, blankBuild(t).body, pie);
const build = RATED === "real" ? rolesOf(t).map((r) => spendFor(t, bare, r)).sort((a, b) => t.overall(b.ceil) - t.overall(a.ceil))[Number(process.env.ROLE ?? 0)]! : bare;
const now = RATED === "real" ? { ...build.ceil } : Object.fromEntries(Object.keys(t.start(t.starters[0].build, 27)).map((k) => [k, Number(RATED)]));
// MORE={"acc":80}: that one changed by hand, to see what it does. ROLE=n: the n-th best role of the build in place of the best.
Object.assign(now, JSON.parse(process.env.MORE ?? "{}"));
// (He carries what a player out of the builder carries: the defense minds him by it, me.ts `worth`.)
const marks = RATED === "real" ? { open: true, norm: openNorm(t, build.ceil), base: Math.min(openNorm(t, t.start(build, 17)), openNorm(t, build.ceil) - 1) } : {};
console.log("PLAYER", RATED, JSON.stringify(marks), "overall", t.overall(now), JSON.stringify(now), JSON.stringify((build as any).pie ?? pie).slice(0, 200));
for (const off of [true, false]) {
  // (Before: the id without a rule is the takeover it was.)
  if (off) delete (REC_IDS as any)[id];
  else Object.assign(REC_IDS, ids);
  const seasons: Record<string, number>[] = [];
  for (let y = 0; y < N; y++) {
    const sum: Record<string, number> = { deepA: 0, deepC: 0, long: 0, lit: 0, downs: 0 };
    for (let i = 0; i < 17; i++) {
      const g = (first + y) * 17 + i;
      const player: any = {
        id: "me-1",
        first: "T",
        last: "P",
        num: "7",
        town: "",
        origin: "",
        sport: "nfl",
        pos: POS,
        age: 27,
        body: build.body,
        ceil: now,
        now,
        part: {},
        points: 0,
        breaks: 0,
        look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111" } },
        sig: null,
        badges: {},
        loadouts: [[]],
        loadout: 0,
        ...marks,
        pie: { ...(build as any).pie, open: true, main: id },
      };
      const s = new CareerSession({
        sport: "nfl",
        mode: "full",
        level: "pro",
        seed: 100 + g,
        player,
        us: side(g % 32),
        them: side((g * 7 + 5) % 32),
        home: true,
        role: { starter: true, share: 1 },
        trust: 70,
        chem: 70,
      } as any);
      s.arcade = [0, 0];
      if (s.sig?.id !== id) throw new Error(`takeover is ${s.sig?.id}, not ${id}`);
      const rng = makeRng(g + 9);
      for (let b = s.next() as any, n = 0; b && n < 300; b = s.next(), n++) {
        const me = s as any;
        if (mode === "always") [me.heat, me.hotLeft] = [1, 0];
        if (mode !== "none" && s.takeOver()) b = me.beat;
        if (b.down.sim.o.take) sum["lit"]!++;
        const report = recThumb(b.down, skill, rng, which, sum) as any;
        const res = b.down.sim.result;
        sum["downs"]!++;
        if (res?.kind === "int" && res.target === "me-1") sum["picked"] = (sum["picked"] ?? 0) + 1;
        s.done(report);
      }
      for (const [k, v] of Object.entries(s.result().stats)) sum[k] = (sum[k] ?? 0) + (v as number);
    }
    seasons.push(sum);
  }
  const avg = (k: string) => seasons.reduce((a, x) => a + (x[k] ?? 0), 0) / N,
    top = (k: string) => Math.max(...seasons.map((x) => x[k] ?? 0));
  const n = (x: number) => x.toFixed(0);
  const f = (k: string) => avg(k).toFixed(1);
  console.log(`${which.padEnd(7)} ${POS} ${mode.padEnd(6)} thumb ${skill} ${off ? "before" : "now   "} | rec ${n(avg("rec"))} (best ${n(top("rec"))}) yds ${n(avg("recyd"))} (best ${n(top("recyd"))}) td ${n(avg("rectd"))} (best ${n(top("rectd"))}) | caught ${((100 * avg("rec")) / Math.max(1, avg("tgt"))).toFixed(1)} of 100, ${f("tgt")} thrown to him, ${(avg("recyd") / Math.max(1, avg("rec"))).toFixed(1)} a catch, picked ${f("picked")} | lit ${n(avg("lit"))} of ${n(avg("downs"))} downs | fakes ${f("fakes")} bit ${f("bit")} paid ${f("paid")}`);
  console.log("ROW", JSON.stringify({ which, POS, mode, skill, off, seasons }));
}
