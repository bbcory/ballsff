// The coach's fourth down (career/nfl/engine/kicks.ts) over whole seasons, off and on: the same finished builder man, the same games, a scripted thumb.
//   bun scripts/gameday/fourth-count.ts <QB|RB|WR|TE|LB> <takeover id> <thumb 0-1> <seasons> [first season] [full|moments] [pro|college|hs]
import { readFileSync } from "node:fs";
import { openNorm, openRest, rolesOf, scratch, spendFor } from "@/lib/career/open";
import { blankBuild } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { KICKS } from "@/lib/career/nfl/engine/kicks";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { makeRng } from "@/lib/games/rng";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { REC_IDS, TE_IDS } from "@/lib/rebuild/play/takes/rec";
import { MINDED } from "@/lib/career/nfl/engine/me";
import { GOAL } from "@/lib/rebuild/play/goal";
import { DEEP, LANE } from "@/lib/rebuild/play/sight";
import { CATCH_CAP } from "@/lib/rebuild/play/takes/rec";
import { QB_RULES } from "@/lib/rebuild/play/takes/qb";
import { recThumb } from "./rec-thumb";
import { knows } from "./takeover-down";
import { thumbDown } from "./thumbs";
/* eslint-disable @typescript-eslint/no-explicit-any */
const [pos = "WR", id = "main.hands", thumb = "0.55", N0 = "2", first = "0", mode = "full", level = "pro"] = process.argv.slice(2), skill = Number(thumb), N = Number(N0), GAMES = 17;
const save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3), t = (tables() as any)[pos] as any;
const side = (n: number) => ({ name: save.teams[n]!.nick, ab: save.teams[n]!.ab, c: "#111", c2: "#eee", ovr: 80, roster: rosterOf(save, n) });
const slice = id.split(".")[1]!, share = (s: any) => { const p = pieOf(t, s, t.pies.sets.body[0]) as any; return p.skill?.[slice] ?? p[slice] ?? 0; };
const cut = [...t.pies.sets.skill].sort((a: any, b: any) => share(b) - share(a))[0], bare = scratch(t, blankBuild(t).body, pieOf(t, cut, t.pies.sets.body[0]));
// SPENT=1: as "Spend them for me" leaves him, from an empty sheet.
const build = process.env["SPENT"] ? openRest(t, bare) : rolesOf(t).map((r) => spendFor(t, bare, r)).sort((a, b) => t.overall(b.ceil) - t.overall(a.ceil))[0]!, young = t.start(build, 17);
const now = level === "pro" ? { ...build.ceil } : level === "hs" ? { ...young } : t.start(build, 20);
const marks = { open: true, norm: openNorm(t, build.ceil), base: Math.min(openNorm(t, young), openNorm(t, build.ceil) - 1) };
const what = pos === "WR" ? (REC_IDS as any)[id] : pos === "TE" ? (TE_IDS as any)[id] : null;
const SCRIM = new Set(["run", "pass", "inc", "sack", "int", "fum"]);
console.log("PLAYER", pos, id, mode, level, "thumb", skill, "overall", t.overall(now));
const RANGE = { QB: ["pyd", "ptd", "int", "ryd"], RB: ["ryd", "rtd", "car", "recyd"], WR: ["recyd", "rectd", "rec"], TE: ["recyd", "rectd", "rec"], LB: ["tkl", "sack", "dint", "ff"] } as Record<string, string[]>;
// FIVE=1: with the kicks on, the five changes that wait for Cory's word: none of them, each by itself, all.
const WAIT: Record<string, () => void> = { lane: () => void (LANE.honest = true), safety: () => void (DEEP.honest = true), goal: () => void (GOAL.honest = true), minded: () => void (MINDED.honest = true), cap: () => void (CATCH_CAP.on = true) };
const arms = process.env["ARMS"] ? process.env["ARMS"].split(",") : !process.env["FIVE"] ? ["today", "KICKS"] : pos === "RB" ? ["none", "lane", "safety", "goal", "minded", "all"] : ["none", "cap"];
for (const arm of arms) {
  KICKS.honest = arm !== "today";
  LANE.honest = DEEP.honest = GOAL.honest = MINDED.honest = CATCH_CAP.on = false;
  if (arm === "all") for (const f of Object.values(WAIT)) f();
  // (ARMS=none,lane+minded: several of them together.)
  else for (const x of arm.split("+")) WAIT[x]?.();
  Object.assign(QB_RULES.rocket, arm.includes("small") ? { speed: 1.09, range: 2 } : { speed: 1.18, range: 4 });
  Object.assign((QB_RULES.xray as any).ghosts, arm.includes("small") ? { secs: 0.8, room: 5 } : { secs: 1.1, room: 3 });
  const all: Record<string, number>[] = [];
  for (let y = 0; y < N; y++) {
    const sum: Record<string, number> = {}, add = (k: string, v = 1) => (sum[k] = (sum[k] ?? 0) + v);
    for (let i = 0; i < GAMES; i++) {
      const g = (Number(first) + y) * GAMES + i;
      const player: any = {
        id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos, age: 27, body: build.body, ceil: build.ceil, now, part: {}, points: 0, breaks: 0,
        look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#111" } }, sig: null, badges: {}, loadouts: [[]], loadout: 0, ...marks, pie: { ...(build as any).pie, open: true, main: id },
      };
      const s = new CareerSession({ sport: "nfl", mode, level, seed: 100 + g, player, us: side(g % 32), them: side((g * 7 + 5) % 32), home: i % 2 === 0, role: { starter: true, share: 1 }, trust: 70, chem: 70 } as any, { kicks: true }, { guess: true });
      s.arcade = [0, 0];
      // (A passer's arm takeovers: never tapped, or on for half as many downs, or a smaller rule.)
      if (arm.includes("half")) for (const x of (s as any).sigs) x.downs = Math.ceil(x.downs / 2);
      if (s.sig?.id !== id) throw new Error(`takeover is ${s.sig?.id}, not ${id}`);
      const rng = makeRng(g + 9), own = makeRng(g + 77);
      for (let b = s.next() as any, n = 0; b && n < 400; b = s.next(), n++) {
        if (arm !== "untapped" && s.takeOver()) b = (s as any).beat;
        add("his"), b.q.down === 4 && add("his4"), b.kick && add("seen");
        // (The back runs where the light is, and knows his takeover.)
        if (pos === "RB") knows(b.down.sim, "me-1", skill, own, id);
        s.done((what ? recThumb(b.down, skill, rng, what, {}) : thumbDown(b.down, skill, rng)) as any);
      }
      const r = s.result();
      for (const p of s.game.plays) SCRIM.has(p.k) ? (add("plays"), p.dn === 4 && add("go")) : p.k === "punt" ? add("punts") : p.k === "fg" ? (add("fg"), add("fga")) : p.k === "fgx" ? add("fga") : 0;
      add("wins", r.score[0] > r.score[1] ? 1 : r.score[0] === r.score[1] ? 0.5 : 0), add("us", r.score[0]), add("them", r.score[1]), add("grade", r.grade);
      for (const [k, v] of Object.entries(r.stats)) add(`s.${k}`, v as number);
    }
    all.push(sum);
  }
  const avg = (k: string) => all.reduce((a, x) => a + (x[k] ?? 0), 0) / N, per = (k: string, d = 1) => (avg(k) / GAMES).toFixed(d), top = (k: string) => Math.max(...all.map((x) => x[k] ?? 0));
  console.log(`COUNT ${pos} ${skill} ${level} ${mode} ${arm} ${id} | a game: his downs ${per("his")} (fourth ${per("his4")}), all plays ${per("plays")}, went for it ${per("go")}, punts ${per("punts")}, field goals ${per("fg")}/${per("fga")}, kicks seen ${per("seen")} | points ${per("us")}-${per("them")}, wins ${avg("wins").toFixed(1)} of ${GAMES}, grade ${per("grade")} | season ${RANGE[pos]!.map((k) => `${k} ${avg(`s.${k}`).toFixed(1)} best ${top(`s.${k}`)}`).join(", ")}`);
}
process.exit(0);
