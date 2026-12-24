/**
 * The lettering of every card (Cards 4). Three raised shapes (number, city or second
 * line, name) and a sheet of small print, drawn in the design's own type. Red print is
 * struck in metal, green is ink, blue is the accent colour. Plain 2D canvas, no colours of its own.
 */
import { heroText, multiplierText, type CardArtSpec, type MomentArtSpec, type MultiplierArtSpec, type SetCardArtSpec } from "../card-art";
import { gameParts, statPairs } from "../card-print";
import { LOOK_NAME } from "../card-print3";
import { CARD_PAY_MULT } from "../card-pay";
import { CARD_TYPE_LABEL, type InsertType } from "../card-types";
import { TIER_LABEL } from "../cards";
import { MATERIALS } from "../card-materials";
import { MULTIPLIER_STATS, STAMPS, type SetDesign } from "../packs";
import { drawSkyline, skylineFor } from "../skylines";
import { momentLook, multiplierLook, setLook, teamHex, tierLook, type Look, type PlateName } from "./looks";

type Ctx = CanvasRenderingContext2D;
const D = "'Bebas Neue', 'Archivo', 'Impact', sans-serif", B = "'Barlow', 'Inter', system-ui, sans-serif", C = "'Barlow Condensed', 'Barlow', sans-serif", M = "'JetBrains Mono', ui-monospace, monospace", S = "Georgia, 'Times New Roman', serif", K = "'Bangers', 'Bebas Neue', Impact, sans-serif";
export const FONTS4 = ["400 40px 'Bebas Neue'", "400 40px Bangers", "600 40px 'Barlow Condensed'", "700 40px 'Barlow Condensed'", "500 40px 'JetBrains Mono'", "600 40px 'JetBrains Mono'", "600 40px Barlow", "700 40px Barlow"];
const STRUCK = "#f00", INK = "#0f0", ACC = "#00f";

export interface Face {
  /** What the lettering depends on: two cards with the same key share it. */
  key: string;
  plate: PlateName;
  look: Look;
  team: string; team2: string;
  w: number; h: number;
  /** Middle of the number, as a share of the card's height. */
  numY: number;
  /** The number is small: cut its edge finer. */
  fine?: boolean;
  /** The second shape is raised words, not a skyline; "dark" when they sit on something white. */
  words?: boolean | "dark";
  /** Height of the number and of the second shape (0 = none), and how deep the window looks. */
  geo: [num: number, sky: number, depth: number];
  /** Top of the two team-colour stripes across the number; 0 = none. */
  band: number;
  num: (g: Ctx) => void;
  sky: ((g: Ctx) => void) | null;
  name: (g: Ctx) => void;
  ink: (g: Ctx) => void;
}

const sp = (g: Ctx, v: string) => { (g as unknown as { letterSpacing: string }).letterSpacing = v; };
interface T { x: number; y: number; f: (s: number) => string; s: number; max?: number; c?: string; al?: CanvasTextAlign; ls?: string; a?: number; sx?: number; rot?: number; mid?: boolean }
/** Writes one line, shrinking it to fit. Returns its width. */
function put(g: Ctx, t: string, o: T): number {
  g.save(); g.translate(o.x, o.y); if (o.rot) g.rotate(o.rot); g.scale(o.sx ?? 1, 1); sp(g, o.ls ?? "0em"); g.textAlign = o.al ?? "left"; g.textBaseline = o.mid ? "middle" : "alphabetic"; g.globalAlpha = o.a ?? 1; g.fillStyle = o.c ?? "#fff";
  let s = o.s; g.font = o.f(s); const max = (o.max ?? 1e5) / (o.sx ?? 1);
  while (s > 12 && g.measureText(t).width > max) { s -= Math.max(1, s * 0.03); g.font = o.f(s); }
  g.fillText(t, 0, 0); const w = g.measureText(t).width * (o.sx ?? 1); g.restore(); return w;
}
const disp = (s: number) => `${s}px ${D}`;
function split(name: string): [string, string] {
  const p = name.trim().split(/\s+/).filter(Boolean); if (p.length < 2) return ["", (p[0] ?? "PLAYER").toUpperCase()];
  let last = p.pop()!; if (/^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(last) && p.length > 1) last = `${p.pop()!} ${last}`;
  return [p.join(" ").toUpperCase(), last.toUpperCase()];
}
function day(d: string) { const t = new Date(`${d.slice(0, 10)}T12:00:00Z`); return Number.isNaN(t.getTime()) ? "" : t.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).toUpperCase(); }
function gameLine(s: SetCardArtSpec) { const g = gameParts(s.finalScore, s.opponent); return [[g.result === "W" ? "WIN" : g.result === "L" ? "LOSS" : g.result === "T" ? "TIE" : "", g.score].filter(Boolean).join(" "), g.where, day(s.gameDate)].filter(Boolean).join("  ·  "); }
function run(s: SetCardArtSpec) { return s.finish === "black" ? "ONE OF ONE" : s.serial != null && s.printRun != null ? `${String(s.serial).padStart(s.printRun >= 100 ? 3 : 2, "0")}/${s.printRun}` : s.printRun != null ? `1 OF ${s.printRun}` : ""; }
/** "11 REC   161 REC YDS": big values with their labels beside them, in one row that always fits. */
function statRow(g: Ctx, st: Array<{ value: string; label: string }>, o: { x0: number; x1: number; y: number; center?: boolean; vs: number; f?: (s: number) => string; lf?: (s: number) => string }) {
  const lf = o.lf ?? ((s: number) => `700 ${s}px ${C}`), f = o.f ?? disp; let k = 1; const gap = 40;
  const width = () => st.reduce((n, p) => { sp(g, "0em"); g.font = f(o.vs * k); const a = g.measureText(p.value).width; sp(g, "0.08em"); g.font = lf(o.vs * 0.44 * k); return n + a + 10 + g.measureText(p.label).width; }, 0) + gap * (st.length - 1);
  while (width() > o.x1 - o.x0 && k > 0.5) k -= 0.04;
  let x = o.center ? (o.x0 + o.x1 - width()) / 2 : o.x0;
  st.forEach((p, i) => { x += put(g, p.value, { x, y: o.y, f, s: o.vs * k, c: i === 0 ? ACC : INK }) + 10; x += put(g, p.label, { x, y: o.y, f: lf, s: o.vs * 0.44 * k, c: INK, a: 0.8, ls: "0.08em" }) + gap; });
}
/** The BB diamond, struck in metal. */
function mark(g: Ctx, x: number, y: number, r = 34, t = "BB") {
  g.save(); g.strokeStyle = STRUCK; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * 1.14, y); g.lineTo(x, y + r); g.lineTo(x - r * 1.14, y); g.closePath(); g.stroke(); g.restore();
  put(g, t, { x, y: y + 2, f: disp, s: r * 0.95, c: STRUCK, al: "center", mid: true });
}

/* ------------------------------------------------------------- Set Cards */

interface Type { al: "left" | "center"; name: (s: number) => string; ns: number; nls: string; small: (s: number) => string; sls: string; num: { y: number; s: number; max: number; sx?: number }; sky: { y: number; k: number; floor?: number }; geo: Face["geo"]; ny?: number }
const TYPE: Record<SetDesign, Type> = {
  pinstripe: { al: "left", name: disp, ns: 138, nls: "0.01em", small: (s) => `700 ${s}px ${C}`, sls: "0.24em", num: { y: 560, s: 760, max: 740 }, sky: { y: 1012, k: 0.80 }, geo: [0.80, 0.42, 0.10] },
  rings: { al: "center", name: (s) => `700 ${s}px ${S}`, ns: 92, nls: "0.10em", small: (s) => `700 ${s}px ${S}`, sls: "0.26em", num: { y: 590, s: 700, max: 540, sx: 0.74 }, sky: { y: 1006, k: 0.62 }, geo: [0.82, 0.46, 0.10] },
  circuit: { al: "left", name: (s) => `700 ${s}px ${C}`, ns: 122, nls: "0.03em", small: (s) => `600 ${s}px ${M}`, sls: "0.04em", num: { y: 560, s: 690, max: 700 }, sky: { y: 1036, k: 0.62 }, geo: [0.80, 0.34, 0.12] },
  monolith: { al: "center", name: disp, ns: 128, nls: "0.12em", small: (s) => `700 ${s}px ${B}`, sls: "0.30em", num: { y: 580, s: 740, max: 720 }, sky: { y: 1010, k: 0.66 }, geo: [0.88, 0.52, 0.10] },
  halo: { al: "center", name: (s) => `600 ${s}px ${B}`, ns: 74, nls: "0.24em", small: (s) => `600 ${s}px ${B}`, sls: "0.36em", ny: 1214, num: { y: 535, s: 600, max: 530 }, sky: { y: 880, k: 0.50, floor: 1000 }, geo: [0.84, 0.40, 0.12] },
  wave: { al: "left", name: disp, ns: 150, nls: "0em", small: (s) => `700 ${s}px ${B}`, sls: "0.20em", num: { y: 610, s: 780, max: 760 }, sky: { y: 770, k: 0.66 }, geo: [0.46, 0.12, 0.09] },
};

function lower(g: Ctx, s: SetCardArtSpec, L: Pick<Type, "al" | "small" | "sls">) {
  const [first] = split(s.name), cen = L.al === "center", st = statPairs(s.sport, s.statLine, 4), sm = L.small, where = `${s.position.toUpperCase()} · ${s.team.toUpperCase()}`;
  put(g, first, { x: 84, y: 1095, f: sm, s: 28, max: 480, c: STRUCK, ls: L.sls });
  put(g, where, { x: 916, y: 1095, f: sm, s: 25, max: 320, c: INK, al: "right", ls: "0.12em", a: 0.85 });
  statRow(g, st.length ? st : [{ value: s.bbScore.toFixed(1), label: "BB SCORE" }], { x0: 84, x1: 916, y: 1312, vs: 72, center: cen });
  const r = run(s), stamps = s.stamps.slice(0, 2).map((k) => `★ ${STAMPS[k].toUpperCase()}`).join("   ");
  put(g, stamps || gameLine(s), { x: cen && !r ? 500 : 84, y: 1357, ...(cen && !r ? { al: "center" as const } : {}), f: sm, s: 23, max: r ? 640 : 832, c: stamps ? ACC : INK, a: stamps ? 1 : 0.78, ls: "0.10em" });
  if (r) put(g, r, { x: 916, y: 1355, f: (z) => `600 ${z}px ${M}`, s: 24, c: STRUCK, al: "right" });
}
function upper(g: Ctx, left: string, right: string, L: Pick<Type, "small" | "sls">, m = "BB") {
  put(g, left.toUpperCase(), { x: 84, y: 107, f: L.small, s: 27, max: 330, c: STRUCK, ls: L.sls }); put(g, right.toUpperCase(), { x: 920, y: 107, f: L.small, s: 27, max: 330, c: ACC, al: "right", ls: L.sls }); mark(g, 500, 97, 34, m);
}

export function setFace(s: SetCardArtSpec, shift: (hex: string) => string): Face {
  const team = teamHex(s.teamColor), team2 = shift(team), t = (s.cardType ?? "base") as InsertType | "base", [, last] = split(s.name), hero = heroText(s);
  const look = setLook(s.design, t, s.finish, team), finishName = LOOK_NAME[s.finish];
  const base = { key: JSON.stringify([t === "base" ? s.design : t, s.name, s.jersey, s.team, s.position, s.sport, s.finish, s.serial, s.printRun, s.statLine, s.finalScore, s.opponent, s.gameDate, s.stamps, s.setName, s.bigValue, s.bigLabel, s.headline, s.partnerName, s.partnerJersey, s.partnerStatLine]), look, team, team2, w: 1000, h: 1400, band: 0, numY: 0.4 };
  const city = skylineFor(s.sport, s.team);
  if (t === "base") {
    const L = TYPE[s.design];
    return { ...base, plate: s.design, geo: L.geo, numY: L.num.y / 1400,
      num: (g) => put(g, hero, { x: 500, y: L.num.y + L.num.s * 0.045, f: disp, s: L.num.s, max: L.num.max, al: "center", mid: true, ...(L.num.sx ? { sx: L.num.sx } : {}) }),
      sky: (g) => { drawSkyline(g, city, 0, L.sky.y, 1000, L.sky.k, "#fff"); if (L.sky.floor) g.fillRect(0, L.sky.y - 1, 1000, L.sky.floor - L.sky.y); },
      name: (g) => put(g, last, { x: L.al === "center" ? 500 : 82, y: L.ny ?? 1230, f: L.name, s: L.ns, max: 836, al: L.al, ls: L.nls }),
      ink: (g) => { upper(g, s.setName, finishName, L); lower(g, s, L); } };
  }
  const L = { al: "center" as const, small: (z: number) => `700 ${z}px ${C}`, sls: "0.22em" };
  const std = (over: Partial<Face> & Pick<Face, "num" | "geo">, m = "BB"): Face => ({ ...base, plate: t, words: true, sky: null, name: (g) => put(g, last, { x: 500, y: 1236, f: disp, s: 136, max: 836, al: "center", ls: "0.03em" }), ink: (g) => { upper(g, CARD_TYPE_LABEL[t], finishName, L, m); lower(g, s, L); }, ...over });
  const line = (txt: string, y: number, z: number, max = 760, f = disp, ls = "0.08em") => (g: Ctx) => { put(g, txt.toUpperCase(), { x: 500, y, f, s: z, max, al: "center", ls }); };
  const best = statPairs(s.sport, s.statLine, 1)[0], big = s.bigValue || best?.value || hero, bigLabel = s.bigLabel || (s.bigValue ? "" : best?.label ?? "");
  switch (t) {
    case "city": return std({ numY: 0.335, geo: [0.86, 0.80, 0.12], num: (g) => put(g, hero, { x: 500, y: 470, f: disp, s: 520, max: 620, al: "center", mid: true }), sky: line(city.city, 812, 62, 500, (z) => `700 ${z}px ${B}`, "0.22em") });
    case "boom": return std({ fine: true, geo: [0.94, 0.90, 0.10], num: (g) => { put(g, big, { x: 500, y: 560, f: (z) => `${z}px ${K}`, s: 350, max: 430, al: "center", mid: true, rot: -0.08 }); },
      words: s.finish === "base" ? "dark" : true, sky: (g) => { if (bigLabel) put(g, bigLabel.toUpperCase(), { x: 512, y: 748, f: (z) => `${z}px ${K}`, s: 84, max: 330, al: "center", rot: -0.08, ls: "0.04em" }); put(g, "BOOM!", { x: 262, y: 236, f: (z) => `${z}px ${K}`, s: 170, al: "center", rot: -0.2, ls: "0.03em" }); }, name: (g) => put(g, last, { x: 500, y: 1236, f: (z) => `${z}px ${K}`, s: 140, max: 830, al: "center", ls: "0.05em" }), ink: (g) => { lower(g, s, L); put(g, finishName.toUpperCase(), { x: 500, y: 1095, f: L.small, s: 24, c: ACC, al: "center", ls: "0.2em" }); } });
    case "milestone": return std({ fine: true, geo: [0.72, 0.60, 0.10], num: (g) => put(g, big, { x: 500, y: 560, f: disp, s: 300, max: 430, al: "center", mid: true }), sky: (g) => { line(bigLabel || "MILESTONE", 742, 66, 380)(g); if (s.headline) line(s.headline, 412, 60, 350, disp, "0.08em")(g); } });
    case "rookie": return std({ numY: 0.457, geo: [0.86, 0.72, 0.10], num: (g) => put(g, hero, { x: 500, y: 660, f: disp, s: 520, max: 540, al: "center", mid: true }), sky: line("ROOKIE", 384, 112, 520, disp, "0.10em") }, "RC");
    case "duo": { const [f2, l2] = split(s.partnerName ?? ""), [f1] = split(s.name), st = (v: Record<string, number>) => statPairs(s.sport, v, 2).map((p) => `${p.value} ${p.label}`).join(" · ");
      return std({ geo: [0.86, 0, 0.10], num: (g) => { put(g, hero, { x: 285, y: 430, f: disp, s: 440, max: 380, al: "center", mid: true }); put(g, s.partnerJersey || "0", { x: 715, y: 780, f: disp, s: 440, max: 380, al: "center", mid: true }); },
        name: (g) => { put(g, last, { x: 84, y: 1226, f: disp, s: 104, max: 400 }); put(g, l2 || last, { x: 916, y: 1226, f: disp, s: 104, max: 400, al: "right" }); },
        ink: (g) => { upper(g, "Duo", finishName, L); put(g, f1, { x: 84, y: 1095, f: L.small, s: 28, max: 380, c: STRUCK, ls: "0.2em" }); put(g, f2, { x: 916, y: 1095, f: L.small, s: 28, max: 380, c: STRUCK, al: "right", ls: "0.2em" }); put(g, st(s.statLine), { x: 84, y: 1284, f: L.small, s: 34, max: 400, c: INK }); put(g, st(s.partnerStatLine ?? {}), { x: 916, y: 1284, f: L.small, s: 34, max: 400, c: INK, al: "right" }); const r = run(s); put(g, gameLine(s), { x: 84, y: 1348, f: L.small, s: 21, max: 620, c: INK, a: 0.78, ls: "0.1em" }); if (r) put(g, r, { x: 916, y: 1348, f: (z) => `600 ${z}px ${M}`, s: 24, c: STRUCK, al: "right" }); } }); }
    case "holiday": return std({ words: s.finish === "base" ? "dark" : true, geo: [0.84, s.headline ? 0.80 : 0, 0.10], num: (g) => put(g, hero, { x: 500, y: 560, f: disp, s: 620, max: 660, al: "center", mid: true }), sky: s.headline ? line(s.headline, 1008, 58, 800) : null });
  }
}

/* ------------------------------------------- Player Cards, the rest */

export function playerFace(s: CardArtSpec, tier = s.tier): Face {
  const { plate, look } = tierLook(tier), team = teamHex(s.teamColor, MATERIALS[tier].glow), [first, last] = split(s.name), hero = heroText(s), sm = (z: number) => `700 ${z}px ${C}`;
  return { key: JSON.stringify([tier, s.name, s.jersey, s.position, s.team, s.mint, s.minted, s.season, s.games, s.bestScore, Math.floor(s.xp), Math.round(s.progress * 100), s.owner, s.setCards]), plate, look, team, team2: team, w: 1000, h: 1400, geo: [0.86, 0, 0.11], band: 604, numY: 0.407,
    num: (g) => put(g, hero, { x: 500, y: 570, f: disp, s: 640, max: 600, al: "center", mid: true }), sky: null,
    name: (g) => put(g, last, { x: 500, y: 1136, f: disp, s: 142, max: 800, al: "center", ls: "0.03em" }),
    ink: (g) => {
      put(g, TIER_LABEL[tier].toUpperCase(), { x: 92, y: 98, f: disp, s: 54, c: STRUCK, ls: "0.08em", max: 340 }); put(g, `EARNS ${CARD_PAY_MULT[tier]}X`, { x: 94, y: 124, f: sm, s: 19, c: INK, ls: "0.2em", a: 0.85 });
      const no = `Nº ${s.mint.toLocaleString("en-US")}`; put(g, no, { x: 908, y: 98, f: disp, s: 54, c: STRUCK, al: "right", ls: "0.03em", max: 340 }); put(g, `${s.minted > 1 ? `OF ${s.minted.toLocaleString("en-US")}` : ""}${s.owner ? `  ·  ${s.owner.toUpperCase()}` : ""}`.trim() || "BB SPORTS", { x: 908, y: 124, f: sm, s: 19, c: INK, al: "right", ls: "0.2em", a: 0.85, max: 400 }); mark(g, 500, 94, 32);
      put(g, first, { x: 500, y: 1010, f: sm, s: 32, c: STRUCK, al: "center", ls: "0.34em", max: 700 });
      const num = (s.jersey ?? "").replace(/[^0-9]/g, ""); put(g, [s.position.toUpperCase(), s.team.toUpperCase(), num ? `#${num}` : s.season].filter(Boolean).join("   ·   "), { x: 500, y: 1176, f: sm, s: 26, c: INK, al: "center", ls: "0.12em" });
      const st: Array<[string, string]> = [["BEST GAME", s.bestScore ? s.bestScore.toFixed(1) : "—"], ["CARD XP", Math.floor(s.xp).toLocaleString("en-US")], [s.setCards != null ? "SET CARDS" : "GAMES", String(s.setCards ?? s.games)]];
      st.forEach(([k, v], i) => { const x = 500 + (i - 1) * 268; put(g, v, { x, y: 1262, f: disp, s: 66, c: i === 1 ? ACC : INK, al: "center", max: 240 }); put(g, k, { x, y: 1290, f: sm, s: 19, c: INK, al: "center", ls: "0.18em", a: 0.8 }); if (i) { g.fillStyle = "#060"; g.fillRect(x - 135, 1212, 2, 74); } });
      // how far to the next level
      g.fillStyle = "#020"; g.fillRect(230, 1322, 540, 8); g.fillStyle = ACC; g.fillRect(230, 1322, 540 * Math.max(0, Math.min(1, s.progress)), 8);
      put(g, `BB SPORTS  ·  ${s.season || "2026"}`, { x: 500, y: 1358, f: sm, s: 17, c: INK, al: "center", ls: "0.3em", a: 0.6 });
    } };
}

export function multiplierFace(s: MultiplierArtSpec): Face {
  const stat = MULTIPLIER_STATS[s.sport].find((x) => x.key === s.stat) ?? MULTIPLIER_STATS[s.sport][0]!, set = s.finish === "holo" ? "#8fa8c4" : teamHex(s.setColor, "#ff7a1a"), look = multiplierLook(s.finish, set), sm = (z: number) => `700 ${z}px ${C}`;
  return { key: JSON.stringify(["m", s.sport, s.stat, s.finish, s.strength, set]), plate: "multiplier", look, team: set, team2: set, w: 1000, h: 1400, geo: [0.90, 0, 0.11], band: 0, numY: 0.437, fine: true,
    num: (g) => { const t = multiplierText(s.strength); put(g, t, { x: 500, y: 612, f: disp, s: 400, max: 470, al: "center", mid: true }); }, sky: null,
    name: (g) => put(g, stat.short, { x: 500, y: 1140, f: disp, s: 170, max: 800, al: "center", ls: "0.02em" }),
    ink: (g) => { put(g, "MULTIPLIER", { x: 92, y: 124, f: disp, s: 58, c: STRUCK, ls: "0.06em" }); put(g, LOOK_NAME[s.finish].toUpperCase(), { x: 908, y: 124, f: disp, s: 58, c: ACC, al: "right", ls: "0.06em" }); put(g, `${s.sport.toUpperCase()}  ·  NEXT GAME ONLY`, { x: 94, y: 154, f: sm, s: 22, c: INK, ls: "0.16em", a: 0.85 });
      put(g, `${stat.label.toUpperCase()} MULTIPLIER`, { x: 500, y: 1196, f: sm, s: 34, c: STRUCK, al: "center", ls: "0.12em", max: 800 }); put(g, `Put it on a Player Card. His ${stat.label.toLowerCase()}`, { x: 500, y: 1256, f: (z) => `600 ${z}px ${B}`, s: 28, c: INK, al: "center", max: 800 }); put(g, `next game earn ${multiplierText(s.strength)} bonus XP.`, { x: 500, y: 1294, f: (z) => `600 ${z}px ${B}`, s: 28, c: INK, al: "center", max: 800 }); put(g, "BB SPORTS", { x: 500, y: 1354, f: sm, s: 19, c: INK, al: "center", ls: "0.34em", a: 0.6 }); } };
}

export function momentFace(s: MomentArtSpec, label: string): Face {
  const look = momentLook(s.rarity), sm = (z: number) => `700 ${z}px ${C}`, st = statPairs(s.sport, s.statLine, 5);
  return { key: JSON.stringify(["mo", s.rarity, s.name, s.position, s.team, s.opponent, s.gameDate, s.finalScore, s.bbScore, s.milestone, s.statLine, s.copyNo, s.copies]), plate: "moment", look, team: look.glow, team2: look.glow, w: 1400, h: 1000, geo: [0.80, 0.62, 0.09], band: 0, numY: 0.428, words: true, fine: true,
    num: (g) => put(g, s.bbScore.toFixed(1), { x: 1140, y: 428, f: disp, s: 150, max: 236, al: "center", mid: true }),
    sky: (g) => { const [f, l] = split(s.name); put(g, f, { x: 92, y: 262, f: disp, s: 92, max: 800, ls: "0.04em" }); put(g, l, { x: 88, y: 468, f: disp, s: 250, max: 840 }); if (s.milestone) put(g, s.milestone.toUpperCase(), { x: 92, y: 562, f: disp, s: 70, max: 830, ls: "0.03em" }); },
    name: () => undefined,
    ink: (g) => { put(g, `${label.toUpperCase()} MOMENT`, { x: 72, y: 730, f: disp, s: 62, max: 760, ls: "0.05em", c: ACC }); put(g, s.copyNo ? `#${s.copyNo} OF ${s.copies}` : `${s.copies} COPIES`, { x: 1328, y: 730, f: disp, s: 62, c: STRUCK, al: "right" });
      const w = 1256 / Math.max(1, st.length); st.forEach((p, i) => { const x = 72 + w * (i + 0.5); put(g, p.value, { x, y: 856, f: disp, s: 104, c: i ? INK : ACC, al: "center", max: w - 30 }); put(g, p.label, { x, y: 892, f: sm, s: 25, c: INK, al: "center", ls: "0.14em", a: 0.8 }); if (i) { g.fillStyle = "#060"; g.fillRect(72 + w * i, 776, 2, 112); } });
      put(g, [s.position, s.team, s.opponent ? `VS ${s.opponent}` : "", day(s.gameDate), s.finalScore].filter(Boolean).join("  ·  ").toUpperCase(), { x: 700, y: 948, f: sm, s: 25, c: INK, al: "center", ls: "0.1em", a: 0.85, max: 1200 }); } };
}
