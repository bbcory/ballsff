/**
 * What his play makes of him (src/lib/career/prospect.ts): careers from the first day to the draft with great, good, plain and poor play.
 *   bun scripts/career-review/prospect.ts <nba|nfl> <first> <many>
 * One line a career: thumb, his nights, stars and name after high school, offers, school, name at the draft, first and last mock, pick, overall as a rookie.
 */
import { readFileSync } from "node:fs";
import type { CareerSport, GameResult } from "../../src/lib/career/contract";
import { act, askFor, finishGame, newCareer, ovrOf, type Kit } from "../../src/lib/career/core";
import { openTo } from "../../src/lib/career/form";
import { attrsOf, place } from "../../src/lib/career/math";
import { openStyles } from "../../src/lib/career/open";
import { makeRng } from "../../src/lib/games/rng";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [sport, i0 = "0", n0 = "20"] = process.argv.slice(2) as [CareerSport, string, string];
const pack = (f: string) => JSON.parse(readFileSync(`public/rebuild-data/${f}`, "utf8"));
const engine = (await import(`../../src/lib/career/${sport}/engine/index.ts`)).engine, WM = await import(`../../src/lib/career/${sport}/world/index.ts`);
if (sport === "nfl") { await WM.ready().catch(() => undefined); (await import("../../src/lib/career/nfl/world/world")).setPack(pack("nfl.v7.json")); } else (await import("../../src/lib/career/nba/world/league")).givePack(pack("nba.v1.json"));
const SCH = (await import(`../../src/lib/career/${sport}/world/schools.ts`)) as any;
const k: Kit = { engine, world: WM.world, scenes: [] }, POS = sport === "nba" ? ["PG", "SG", "SF", "PF", "C"] : ["QB", "WR", "RB", "CB", "TE", "LB", "EDGE", "S"];
const THUMBS = { great: 0.92, good: 0.72, plain: 0.5, poor: 0.2 };
for (let i = Number(i0); i < Number(i0) + Number(n0); i++) {
  const who = Object.keys(THUMBS)[i % 4] as keyof typeof THUMBS, j = Math.floor(i / 4), pos = POS[j % POS.length]!, t = k.engine.tables[pos as "QB"]!, rng = makeRng(77 + i * 31), styles = openStyles(t);
  const build = styles[j % styles.length]!.build;
  let s = newCareer(k, sport, 0, { first: "Test", last: "Player", num: "7", town: "Akron", origin: k.world.origins[i % 4]!.id, build, look: { skin: "#8d5524", head: "a", face: {}, shape: {}, hair: { style: "short", color: "#111111" }, beard: { style: "none", color: "#111111" }, tattoos: {} } as any, gear: {} }, 2026, 9000 + i * 17, 0, true);
  const attrs = attrsOf(t), start = ovrOf(k, s.player), [lazy, good] = k.engine.growth.hand!.of[pos as "QB"]!, line: string[] = [], grades: number[] = [];
  let after = "", school = "", first: number | null | undefined, fans = 0;
  for (let n = 0; n < 1500; n++) {
    if (process.env["HS"] && school) break;
    const now = k.world.now(s.world, s.player), w = s.world as any, td = now.todos[0];
    if (now.stage === "college" && !school) (after = s.player.origin), (school = now.team!.name), (fans = s.story.followers);
    const mocks = (w.mocks ?? w.mock) as { pick: number | null }[];
    if (first === undefined && now.stage !== "hs" && mocks[sport === "nba" ? 1 : 0]) first = mocks[sport === "nba" ? 1 : 0]!.pick;
    if (now.stage === "pro" || !td) break;
    if (td.kind === "game") {
      const ask = askFor(k, s, td.id, "sim", {}), r = k.world.sim(ask) as GameResult, h = Math.max(0, Math.min(1, THUMBS[who] + rng.normal() * 0.16)), grade = Math.max(20, Math.min(99, Math.round(r.grade + (h - 0.5) * 24)));
      const o = finishGame(k, s, td.id, ask, { ...r, mode: "moments", hand: { v: lazy + (good - lazy) * h, n: 60 }, grade }, { show: true });
      s = o.save;
      if (now.stage === "hs") grades.push(grade), line.push(...(o.notes ?? []).filter((x) => /-star now\.$/.test(x)));
    } else {
      const op = td.options ?? [], want = op.find((x) => x.id === "declare" && !(x as any).locked) ?? op.find((x) => !(x as any).locked);
      const o = act(k, s, td.id, { option: want?.id, score: 40 + THUMBS[who] * 50 } as never, { show: true });
      if (/^(c:awards|review)$/.test(td.id)) line.push(...o.notes!.filter((x) => /The boards|No board/.test(x)));
      s = o.save;
    }
    let p = s.player;
    for (let g = 0; p.points > 0 && g < 60; g++) { const open = openTo(p, k.engine), c = attrs.filter((x) => p.now[x]! < open[x]!).sort((a, b) => open[b]! - p.now[b]! - (open[a]! - p.now[a]!))[0]; if (!c) break; p = place(p, c, open); }
    s = { ...s, player: { ...p, points: 0 } };
  }
  const big = (x: any): number => (typeof x === "string" ? SCH.school(x).p : SCH.SCHOOLS[x].pr);
  const w = s.world as any, hs = w.hs, off = hs.offers.map((x: any) => (typeof x === "string" ? x : x.s)), stars = sport === "nba" ? (hs.rs >= 82 ? 5 : hs.rs >= 60 ? 4 : hs.rs >= 36 ? 3 : 2) : Math.round(hs.stars), pick = s.facts.find((x) => x.k === "draft.pick")?.v ?? "none";
  console.log([i, pos, who, grades.join("/"), `${stars}*`, after, `off ${off.length} best ${Math.max(...off.map(big))} mid ${off.map(big).sort((a: number, b: number) => a - b)[off.length >> 1]}`, school, `fans ${fans}`, `-> ${s.player.origin}`, `mock ${first}`, `pick ${pick}`, `${start}->${ovrOf(k, s.player)}`, line.join(" | ")].join("; "));
}
process.exit(0);
