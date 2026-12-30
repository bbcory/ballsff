// A quarterback's deep takeover, over whole seasons: the same games with it and without, by a scripted thumb. "always" keeps it lit every down (how strong
// each throw is); "earned" fills and taps it as a person would; "none" never taps.   bun scripts/gameday/takeover-marks.ts <rocket|moon|xray> <earned|always|none> <thumb 0-1> <seasons>
import { readFileSync } from "node:fs";
import { blankBuild } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { scratch } from "@/lib/career/open";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { makeRng } from "@/lib/games/rng";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [which, mode, skill, N] = [
  process.argv[2] ?? "rocket",
  process.argv[3] ?? "earned",
  Number(process.argv[4] ?? 0.55),
  Number(process.argv[5] ?? 2),
];
const id = { rocket: "main.arm", moon: "pure.arm", xray: "hot.arm" }[which]!;
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3);
const side = (t: number) => ({
  name: save.teams[t]!.nick,
  ab: save.teams[t]!.ab,
  c: "#111",
  c2: "#eee",
  ovr: 80,
  roster: rosterOf(save, t),
});
const t = tables().QB as any;
const build = scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[0], t.pies.sets.body[0]));
const now = Object.fromEntries(Object.keys(t.start(t.starters[0].build, 27)).map((k) => [k, 97]));
for (const off of [true, false]) {
  const seasons: Record<string, number>[] = [];
  for (let y = 0; y < N; y++) {
    const sum: Record<string, number> = { deepA: 0, deepC: 0, long: 0, lit: 0, downs: 0 };
    for (let i = 0; i < 17; i++) {
      const g = y * 17 + i;
      const player: any = {
        id: "me-1",
        first: "T",
        last: "P",
        num: "7",
        town: "",
        origin: "",
        sport: "nfl",
        pos: "QB",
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
        if (off) b.down.sim.o.take = undefined; // (Before: the same takeover as it is today.)
        const report = thumbDown(b.down, skill, rng) as any;
        const res = b.down.sim.result;
        sum["downs"]!++;
        if (
          res &&
          res.air >= 20 &&
          (res.kind === "pass" || res.kind === "inc" || res.kind === "int")
        )
          (sum["deepA"]!++, res.kind === "pass" && sum["deepC"]!++);
        if (res?.kind === "pass" && res.yards >= 40) sum["long"]!++;
        s.done(report);
      }
      for (const [k, v] of Object.entries(s.result().stats)) sum[k] = (sum[k] ?? 0) + (v as number);
    }
    seasons.push(sum);
  }
  const avg = (k: string) => seasons.reduce((a, x) => a + (x[k] ?? 0), 0) / N,
    top = (k: string) => Math.max(...seasons.map((x) => x[k] ?? 0));
  const n = (x: number) => x.toFixed(0);
  console.log(
    `${which.padEnd(6)} ${mode.padEnd(6)} thumb ${skill} ${off ? "before" : "after "} | yds ${n(avg("pyd"))} (best ${n(top("pyd"))}) td ${n(avg("ptd"))} (best ${n(top("ptd"))}) int ${n(avg("int"))} | comp ${((100 * avg("cmp")) / Math.max(1, avg("att"))).toFixed(1)}% y/a ${(avg("pyd") / Math.max(1, avg("att"))).toFixed(1)} deep ${n(avg("deepC"))}/${n(avg("deepA"))} 40+ ${n(avg("long"))} | lit ${((100 * avg("lit")) / avg("downs")).toFixed(0)}% of downs`,
  );
}
