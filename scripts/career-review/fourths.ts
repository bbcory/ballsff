/** Fourth down: what the computer's coach does, by yards to go, spot and time. bun scripts/career-review/fourths.ts [games 6000]   CARD=1: as in new games (rebuild/fourths.ts) */
import { readFileSync } from "node:fs";
import { Game } from "@/lib/rebuild/sim";
import { lineupFrom } from "@/lib/rebuild/depth";
import { depthOf, newSave, rosterOf } from "@/lib/rebuild/season";
import { sideCtx } from "@/lib/rebuild/staff";
import { makeRng } from "@/lib/games/rng";
/* eslint-disable @typescript-eslint/no-explicit-any */
const n = Number(process.argv[2] ?? 6000), save = newSave(JSON.parse(readFileSync("public/rebuild-data/nfl.v7.json", "utf8")), 6, 0, 3) as any, L = save.teams.map((_: any, t: number) => lineupFrom(depthOf(save, t), rosterOf(save, t))), C = save.teams.map((_: any, t: number) => sideCtx(save, t));
type Row = { go: number; fg: number; punt: number; made: number }; const F: Record<string, [number, number]> = {}; let seenNone = 0;
const T = new Map<string, Row>(), add = (k: string, c: "go" | "fg" | "punt", made: boolean) => { const r = T.get(k) ?? { go: 0, fg: 0, punt: 0, made: 0 }; r[c]++; if (made) r.made++; T.set(k, r); };
const spot = (y: number) => (y < 30 ? "own 1-29" : y < 40 ? "own 30-39" : y < 50 ? "own 40-49" : y < 60 ? "opp 50-41" : y < 67 ? "opp 40-34" : y < 80 ? "opp 33-21" : y < 90 ? "opp 20-11" : "opp 10-1"), dist = (t: number) => (t <= 1 ? "1" : t <= 2 ? "2" : t <= 3 ? "3" : t <= 5 ? "4-5" : t <= 9 ? "6-9" : "10+");
const real = { go: 0, one: 0, oneGo: 0, onePlus: 0, onePlusGo: 0, deep: 0, shortPunt: 0, made: 0 };
let pts = 0, home = 0, goes = 0, all = 0; const per: Record<number, [number, number]> = {}, odd: string[] = [];
for (let g = 0; g < n; g++) {
  const h = g % 32, a = (g * 7 + 9) % 32, game = new Game(L[h], L[a], makeRng(g * 13 + 1), { keepPlays: true, wise: true, card: true, ctx: [C[h], C[a]], ...(process.env["CARD"] ? { fourths: true } : {}) } as any) as any, f = game.fourthDown.bind(game);
  let ask: any = null; const snap = game.snapPlay.bind(game);
  game.fourthDown = () => { const c = f(); ask = { c, togo: game.togo, yl: game.yl, q: game.q, t: game.clock, d: game.deficit, off: game.off, half: game.halfLeft }; return c; };
  game.snapPlay = () => { ask = null; const k = game.plays.length; snap(); if (!ask) return; const x = ask, p = game.plays.slice(k).find((z: any) => !["pen"].includes(z.k)), made = x.c === "go" && !!p && (p.td || p.y >= x.togo);
    all++; if (x.c === "go") goes++; const t = (per[x.off === 0 ? h : a] ??= [0, 0]); t[0]++; if (x.c === "go") t[1]++;
    if (x.c === "go" && p) (real.go++, made && real.made++); if (x.togo <= 1) { real.one++; if (x.c === "go") real.oneGo++; if (x.yl >= 50) { real.onePlus++; if (x.c === "go") real.onePlusGo++; } } if (x.q < 4 && x.yl < 40 && x.c === "go") real.deep++; if (x.yl > 60 && x.c === "punt") real.shortPunt++;
    if (x.c === "go" && p) { const late = x.q >= 4 && x.d > 0 ? "late behind" : "else", D = dist(x.togo), kind = p ? (["run", "scr"].includes((p as any).k) ? "run" : "pass") : "none"; for (const kk of [`${late} ${D}`, `BY PLAY ${D} ${kind}`, `ALL ${D}`]) { const r = (F[kk] ??= [0, 0]); r[0]++; if (made) r[1]++; } if (!p && seenNone++ < 6) console.log("no play:", JSON.stringify(game.plays.slice(k).map((z: any) => [z.k, z.y, z.txt]))); }
    // (A normal game: not the last two minutes of a half, not the fourth quarter behind or far ahead.)
    const plain = x.half > 120 && !(x.q >= 4 && (x.d > 0 || x.d < -16)) && Math.abs(x.d) <= 16;
    if (plain) (add(`all ${dist(x.togo)}`, x.c, made), add(`at ${spot(x.yl)} ${dist(x.togo)}`, x.c, made), add("plain", x.c, made));
    else add(x.q >= 4 && x.d > 0 ? `late, behind by ${x.d <= 3 ? "1-3" : x.d <= 8 ? "4-8" : "9+"}, ${x.t < 300 ? "under 5:00" : "over 5:00"}` : "other", x.c, made);
    if (odd.length < 10 && x.q >= 4 && x.d > 0 && x.d <= 8 && x.t < 300 && x.t > 150 && x.c === "go" && x.yl < 35 && x.togo >= 8) odd.push(`Q4 ${Math.floor(x.t / 60)}:${String(Math.round(x.t % 60)).padStart(2, "0")}, ${x.d} behind, 4th and ${x.togo} on its own ${Math.round(x.yl)}: goes for it`); };
  game.run(); pts += game.score[0] + game.score[1]; home += game.score[0] > game.score[1] ? 1 : 0;
}
const say = (k: string, r: Row) => { const s = r.go + r.fg + r.punt; return `${k.padEnd(34)} n ${String(s).padStart(6)}  go ${((100 * r.go) / s).toFixed(0).padStart(3)}%  kick ${((100 * r.fg) / s).toFixed(0).padStart(3)}%  punt ${((100 * r.punt) / s).toFixed(0).padStart(3)}%  made ${r.go ? ((100 * r.made) / r.go).toFixed(0) : "-"}%`; };
console.log(`games ${n}: points ${(pts / n).toFixed(2)}, home wins ${((100 * home) / n).toFixed(1)}%; fourth downs a game ${(all / n).toFixed(1)}, goes ${(goes / n).toFixed(2)} (${((100 * goes) / all).toFixed(0)}% of them), a team ${(goes / n / 2).toFixed(2)}`);
const yr = (v: number) => ((v / n) * 272).toFixed(0);
console.log(`BY THE LEAGUE'S SEASON (272 games; the league in 2024): tries ${yr(real.go)} (766; 886 in 2025), made ${((100 * real.made) / real.go).toFixed(0)}% (57%), 4th and 1 ${((100 * real.oneGo) / real.one).toFixed(0)}% (71%), in the other half ${((100 * real.onePlusGo) / real.onePlus).toFixed(0)}% (88%), from inside his own 40 before the fourth quarter ${yr(real.deep)} (67), punts from inside their 40 ${yr(real.shortPunt)} (15)`);
for (const [k, r] of Object.entries(F).sort()) console.log("MADE", k.padEnd(24), r[0], `${((100 * r[1]) / r[0]).toFixed(0)}%`, `${((r[0] / n) * 272).toFixed(0)} a season`);
for (const [k, r] of [...T].sort((x, y) => x[0].localeCompare(y[0]))) console.log(say(k, r));
const teams = Object.entries(per).map(([t, [x, y]]) => [save.teams[Number(t)].ab, (100 * y) / x, C[Number(t)]?.aggr] as const).sort((x, y) => y[1] - x[1]); console.log("most:", teams.slice(0, 4).map((t) => `${t[0]} ${t[1].toFixed(0)}% (nerve ${t[2]})`).join(", "), "| least:", teams.slice(-4).map((t) => `${t[0]} ${t[1].toFixed(0)}% (nerve ${t[2]})`).join(", ")); console.log(odd.join("\n"));
