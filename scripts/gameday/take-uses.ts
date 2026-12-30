// (A finished build; RATED=97: that in everything.)  Does a defender's takeover ever come up? A few games, how often each of its hooks changed something while it was lit.   bun scripts/gameday/take-uses.ts <EDGE|LB|CB|S> <games> [id …]
import { readFileSync } from "node:fs";
import { makeRng } from "@/lib/games/rng";
import { RULES, takeOf } from "@/lib/rebuild/play/takes";
import { SKILL } from "@/lib/career/nfl/engine/slices";
import { newSave } from "@/lib/rebuild/season";
import { backGame } from "./takeover-down";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const pos = (process.argv[2] ?? "EDGE") as "EDGE", G = Number(process.argv[3] ?? 2), only = process.argv.slice(4);
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), rows = SKILL[pos].map((r) => r.k);
const ids = only.length ? only : rows.flatMap((r) => [`main.${r}`, `hot.${r}`, `pure.${r}`]).filter((i) => takeOf(pos, i));
for (const id of ids) {
  const rule = RULES[takeOf(pos, id)!] as any, was = { ...rule }, n: Record<string, number> = {}, downs: Record<string, Set<string>> = {};
  let now = "", lit = 0;
  for (const [k, f] of Object.entries(was)) if (typeof f === "function" && k !== "moment") rule[k] = (...a: any[]) => { const q = (f as any)(...a); if (JSON.stringify(q) !== JSON.stringify(typeof a[0] === "object" && k === "swipe" ? { ...a[0] } : k === "reach" ? 0 : k === "walls" || k === "unseen" ? false : a[0])) (n[k] = (n[k] ?? 0) + 1), (downs[k] ??= new Set()).add(now); return q; };
  // (A plain number: on how many downs the engine asked for it.)
  for (const [k, f] of Object.entries(was)) if (typeof f !== "function") Object.defineProperty(rule, k, { configurable: true, enumerable: true, get: () => ((downs[k] ??= new Set()).add(now), f) });
  const st: Record<string, number> = {};
  for (let g = 0; g < G; g++) {
    const s = backGame(save, id, g + 5, Number(process.env["RATED"] ?? 0), pos) as any, rng = makeRng(g + 9);
    for (let b = s.next() as any, i = 0; b && i < 300; b = s.next(), i++) {
      if (s.takeOver()) b = s.beat;
      now = `${g}.${i}`;
      if (b.hot) lit++;
      s.done(thumbDown(b.down, 0.95, rng));
    }
    for (const [k, v] of Object.entries(s.result().stats)) st[k] = (st[k] ?? 0) + (v as number);
  }
  for (const k of Object.keys(was)) Object.defineProperty(rule, k, { configurable: true, enumerable: true, writable: true, value: was[k] });
  console.log(id.padEnd(11), takeOf(pos, id)!.padEnd(12), `lit ${lit} downs |`, Object.keys(was).filter((k) => k !== "moment").map((k) => (`${k}: ${typeof was[k] === "function" ? "on" : "asked on"} ${downs[k]?.size ?? 0} downs`)).join(", ") || "the ability itself", `| sacks ${st["sack"] ?? 0}, tackles ${st["tkl"] ?? 0}, picks ${st["dint"] ?? 0}, forced fumbles ${st["ff"] ?? 0}`);
}
