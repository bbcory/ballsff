// Contact sheets of every kind of card. window.G.sheet(name, [...canvases], columns) saves one picture.
import "@/styles.css";
import { setCards4Admin } from "@/lib/cards4";
import { CARD_H, CARD_W, drawMultiplierCard, drawPlayerCardFace, paintMoment, type CardArtSpec, type MomentArtSpec, type SetCardArtSpec } from "@/lib/card-art";
import { CARD_TIERS } from "@/lib/cards";
import { CARD_TYPES } from "@/lib/card-types";
import { labSpec, LAB_SETS, stillCard, type ExtraFinish } from "@/components/cards/look-extras";
import { momentCardFace, multiplierCardFace, playerCardFace, ready, setCardFace, drawFace } from "@/lib/card4";
import type { Face } from "@/lib/card4/faces";
import { save } from "./capture";

setCards4Admin(!new URLSearchParams(location.search).has("member"));
await Promise.all(["400 40px 'Bebas Neue'", "400 40px Bangers", "600 40px 'Barlow Condensed'", "700 40px 'Barlow Condensed'", "500 40px 'JetBrains Mono'", "600 40px 'JetBrains Mono'", "400 40px Barlow", "600 40px Barlow", "700 40px Barlow", "800 40px Barlow"].map((f) => document.fonts.load(f)));
export const FINISHES: ExtraFinish[] = ["base", "chrome", "prism", "etch", "glass", "nebula", "gold", "molten", "apex", "black"];
export function playerSpec(i: number, over: Partial<CardArtSpec> = {}): CardArtSpec {
  const who = [["Justin Jefferson", "WR", "MIN", "18", "#4f2683"], ["Josh Allen", "QB", "BUF", "17", "#00338d"], ["Ja'Marr Chase", "WR", "CIN", "1", "#fb4f14"], ["Saquon Barkley", "RB", "PHI", "26", "#004c54"], ["Patrick Mahomes", "QB", "KC", "15", "#e31837"], ["CeeDee Lamb", "WR", "DAL", "88", "#003594"], ["Lamar Jackson", "QB", "BAL", "8", "#241773"], ["Derrick Henry", "RB", "BAL", "22", "#241773"]][i % 8]!;
  return { sport: "nfl", name: who[0]!, position: who[1]!, team: who[2]!, jersey: who[3]!, teamColor: who[4]!, tier: CARD_TIERS[i % 8]!, progress: 0.62, xp: 180 + i * 640, mint: i === 7 ? 1 : 12 + i, minted: 240, season: "2026", games: 14, bestScore: 94.2, moments: i > 3 ? ["highlight", "signature"] : [], ...over };
}
export function insertSpec(type: string, i: number, finish: ExtraFinish = "base"): SetCardArtSpec {
  const s = labSpec(i % 6, i, finish, type as never);
  return { ...s, partnerName: "Josh Allen", partnerJersey: "17", partnerStatLine: { pass_yd: 312, pass_td: 3 }, headline: type === "milestone" ? "Career high" : "161 receiving yards", bigValue: type === "milestone" ? "161" : "", bigLabel: type === "milestone" ? "REC YDS" : "" } as SetCardArtSpec;
}
export const momentSpec = (r: "highlight" | "signature" | "historic", i = 0): MomentArtSpec => ({ sport: "nfl", name: "Ja'Marr Chase", position: "WR", team: "CIN", opponent: "BAL", gameDate: "2026-11-08", finalScore: "W 34-27", rarity: r, bbScore: 97.4, milestone: "161 receiving yards", headline: "Chase takes over in the fourth", statLine: { rec: 11, rec_yd: 161, rec_td: 2 }, copyNo: 3 + i, copies: 25 });
function canvas(w: number, h: number, fn: (g: CanvasRenderingContext2D) => void) { const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d")!); return c; }
async function sheet(name: string, list: HTMLCanvasElement[], cols: number, w = 300) {
  const hs = list.map((c) => Math.round((w * c.height) / c.width)), h = Math.max(...hs), rows = Math.ceil(list.length / cols);
  await save(name, canvas(cols * (w + 14) + 14, rows * (h + 14) + 14, (g) => { g.fillStyle = "#15151a"; g.fillRect(0, 0, 9999, 9999); g.imageSmoothingQuality = "high"; list.forEach((c, i) => g.drawImage(c, 14 + (i % cols) * (w + 14), 14 + Math.floor(i / cols) * (h + 14), w, hs[i]!)); }));
  return list.length;
}
const old = {
  players: () => CARD_TIERS.map((_, i) => canvas(CARD_W, CARD_H, (g) => drawPlayerCardFace(g, playerSpec(i)))),
  inserts: () => CARD_TYPES.filter((t) => t !== "base").map((t, i) => stillCard(insertSpec(t, i), "base", 300)),
  sets: () => LAB_SETS.flatMap((_, s) => FINISHES.map((f, k) => stillCard(labSpec(s, s * 3 + k, f), f, 300))),
  others: async () => {
    const m = await Promise.all((["highlight", "signature", "historic"] as const).map(async (r) => { const c = document.createElement("canvas"); await paintMoment(c, momentSpec(r), 420); return c; }));
    return [...m, ...LAB_SETS.map((s, i) => canvas(CARD_W, CARD_H, (g) => drawMultiplierCard(g, { sport: "nfl", stat: "rec_yd", finish: (["base", "holo", "goldfoil"] as const)[i % 3]!, strength: [1.25, 1.5, 2][i % 3]!, setColor: s.color, design: s.design })))];
  },
};
async function one(f: Face, w = 640, tilt: [number, number] = [0.22, -0.12], time = 1.5) { const c = document.createElement("canvas"); let r: ReturnType<typeof drawFace> = "wait"; for (let k = 0; k < 40 && r === "wait"; k += 1) { if (!(await ready(f, w))) break; r = drawFace(c, w, Math.round((w * f.h) / f.w), f, { tilt, time }); } if (r !== true) throw new Error(`${f.plate}: ${r}`); return c; }
const now = {
  one,
  players: (w = 640) => Promise.all(CARD_TIERS.map((_, i) => one(playerCardFace(playerSpec(i)), w))),
  inserts: (f: ExtraFinish = "base", w = 640) => Promise.all(CARD_TYPES.filter((t) => t !== "base").map((t, i) => one(setCardFace(insertSpec(t, i, f)), w))),
  sets: (w = 400, only?: ExtraFinish[]) => Promise.all(LAB_SETS.flatMap((_, s) => (only ?? FINISHES).map((f, k) => one(setCardFace(labSpec(s, s * 3 + k, f)), w)))),
  others: (w = 640) => Promise.all([...(["highlight", "signature", "historic"] as const).map((r) => one(momentCardFace(momentSpec(r), r), w)), ...LAB_SETS.map((s, i) => one(multiplierCardFace({ sport: "nfl", stat: "rec_yd", finish: (["base", "holo", "goldfoil"] as const)[i % 3]!, strength: [1.25, 1.5, 2][i % 3]!, setColor: s.color, design: s.design }), w))]),
};
/** The cards people really pull, big: two teams of every design in one finish. */
async function pulls(name: string, f: ExtraFinish[] = ["base"], sets = [0, 1, 2, 3, 4, 5], w = 560) { const c = await Promise.all(f.flatMap((k, j) => sets.map((s) => one(setCardFace(labSpec(s, s + j * 2, k)), w)))); return sheet(name, c, Math.min(4, c.length), w); }
async function all(tag = "new", what = "sets,players,inserts,others") {
  const t0 = performance.now(), bad: string[] = [], G = window as unknown as { done?: unknown }; G.done = "working";
  const jobs: Record<string, () => Promise<unknown>> = { sets: async () => sheet(`${tag}-sets`, await now.sets(400), 10, 230), sets1: async () => sheet(`${tag}-sets1`, await now.sets(520, ["base", "chrome", "prism", "etch", "glass"]), 5, 380), sets2: async () => sheet(`${tag}-sets2`, await now.sets(520, ["nebula", "gold", "molten", "apex", "black"]), 5, 380), players: async () => sheet(`${tag}-players`, await now.players(), 4, 460), inserts: async () => sheet(`${tag}-inserts`, await now.inserts(), 3, 500), others: async () => sheet(`${tag}-others`, await now.others(), 3, 440) };
  for (const k of what.split(",")) try { await jobs[k]!(); } catch (e) { bad.push(`${k}: ${(e as Error).message}`); }
  G.done = { ms: Math.round(performance.now() - t0), bad };
}
(window as unknown as Record<string, unknown>)["G"] = { all, pulls, sheet, old, now, playerSpec, insertSpec, momentSpec, labSpec, playerCardFace, setCardFace };
