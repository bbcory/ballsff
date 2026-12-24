/**
 * Look Lab extras (Cards 3.0 test, site admin only): the pieces around the
 * cards — the store shelf, the binder, cases, die-cut inserts and the Moments
 * wall. Framework-free like break-table.ts (plain DOM and 2D canvas, the GPU
 * look for card faces), so each one can be built and checked headless; the
 * React side (look-extras-view.tsx) only mounts them. Made-up data only.
 */
import { CARD_H, CARD_W, drawMoment, MOMENT_H, MOMENT_W, type MomentArtSpec, type SetCardArtSpec } from "@/lib/card-art";
import { drawExpansionLab, drawFoilLab, expansionMode, type LabFinish } from "@/lib/card-gl";
import { drawFace, setCardFace } from "@/lib/card4";
import { BULBS_UV, shiftHue, typeArt, withFinishNames } from "@/lib/card-print-types";
import { drawSetPrint } from "@/lib/card-print";
import { BOX3_H, BOX3_W, drawBoxFace3, drawPackPrint3, drawSetBack3, drawSetPrint3, LOOK_NAME, PACK3_H, PACK3_W, SET_PATTERN, setMasks3 } from "@/lib/card-print3";
import { setMasks } from "@/lib/card-print";
import type { InsertType } from "@/lib/card-types";
import type { Finish, SetDesign } from "@/lib/packs";

export type ExtraFinish = LabFinish | "glass" | "nebula" | "molten";
export const LIVE_OF: Record<ExtraFinish, Finish> = { base: "base", chrome: "holo", prism: "refractor", etch: "ice", gold: "goldfoil", apex: "super", glass: "glass", nebula: "nebula", molten: "molten", black: "black" };
const RUN: Partial<Record<ExtraFinish, number>> = { etch: 250, glass: 150, nebula: 99, gold: 50, molten: 25, apex: 10, black: 1 };

/** The six sets as the lab shows them. */
export const LAB_SETS: Array<{ design: SetDesign; name: string; number: number; color: string }> = [
  { design: "pinstripe", name: "Genesis", number: 1, color: "#ff7a1a" },
  { design: "rings", name: "Meridian", number: 2, color: "#d9b45a" },
  { design: "circuit", name: "Circuit", number: 3, color: "#5ee7ff" },
  { design: "monolith", name: "Monolith", number: 4, color: "#9a9488" },
  { design: "halo", name: "Halo", number: 5, color: "#d8b766" },
  { design: "wave", name: "Tide", number: 6, color: "#c8102e" },
];

const ROSTER = [
  { name: "Ja'Marr Chase", position: "WR", team: "CIN", jersey: "1", teamColor: "#fb4f14", statLine: { rec: 11, rec_yd: 161, rec_td: 2 } },
  { name: "Josh Allen", position: "QB", team: "BUF", jersey: "17", teamColor: "#00338d", statLine: { pass_yd: 312, pass_td: 3, rush_yd: 54 } },
  { name: "Saquon Barkley", position: "RB", team: "PHI", jersey: "26", teamColor: "#004c54", statLine: { rush_yd: 176, rush_td: 2 } },
  { name: "Justin Jefferson", position: "WR", team: "MIN", jersey: "18", teamColor: "#4f2683", statLine: { rec: 9, rec_yd: 148, rec_td: 1 } },
  { name: "Lamar Jackson", position: "QB", team: "BAL", jersey: "8", teamColor: "#241773", statLine: { pass_yd: 290, pass_td: 3, rush_yd: 88 } },
  { name: "CeeDee Lamb", position: "WR", team: "DAL", jersey: "88", teamColor: "#003594", statLine: { rec: 10, rec_yd: 152, rec_td: 2 } },
  { name: "Derrick Henry", position: "RB", team: "BAL", jersey: "22", teamColor: "#241773", statLine: { rush_yd: 168, rush_td: 2 } },
  { name: "Travis Kelce", position: "TE", team: "KC", jersey: "87", teamColor: "#e31837", statLine: { rec: 9, rec_yd: 118, rec_td: 1 } },
  { name: "Patrick Mahomes", position: "QB", team: "KC", jersey: "15", teamColor: "#e31837", statLine: { pass_yd: 331, pass_td: 4 } },
  { name: "Puka Nacua", position: "WR", team: "LAR", jersey: "17", teamColor: "#003594", statLine: { rec: 12, rec_yd: 170, rec_td: 1 } },
  { name: "Bijan Robinson", position: "RB", team: "ATL", jersey: "7", teamColor: "#a71930", statLine: { rush_yd: 151, rush_td: 2 } },
  { name: "Amon-Ra St. Brown", position: "WR", team: "DET", jersey: "14", teamColor: "#0076b6", statLine: { rec: 11, rec_yd: 139, rec_td: 2 } },
  { name: "Joe Burrow", position: "QB", team: "CIN", jersey: "9", teamColor: "#fb4f14", statLine: { pass_yd: 356, pass_td: 4 } },
  { name: "Jahmyr Gibbs", position: "RB", team: "DET", jersey: "26", teamColor: "#0076b6", statLine: { rush_yd: 140, rush_td: 2 } },
  { name: "Tyreek Hill", position: "WR", team: "MIA", jersey: "10", teamColor: "#008e97", statLine: { rec: 8, rec_yd: 157, rec_td: 1 } },
  { name: "Jalen Hurts", position: "QB", team: "PHI", jersey: "1", teamColor: "#004c54", statLine: { pass_yd: 255, pass_td: 2, rush_yd: 61 } },
  { name: "Christian McCaffrey", position: "RB", team: "SF", jersey: "23", teamColor: "#aa0000", statLine: { rush_yd: 132, rush_td: 2 } },
  { name: "Brock Bowers", position: "TE", team: "LV", jersey: "89", teamColor: "#a5acaf", statLine: { rec: 10, rec_yd: 121, rec_td: 1 } },
] as const;

export function labSpec(setIdx: number, who: number, finish: ExtraFinish, cardType: SetCardArtSpec["cardType"] = "base"): SetCardArtSpec {
  const set = LAB_SETS[setIdx] ?? LAB_SETS[0]!;
  const p = ROSTER[who % ROSTER.length]!;
  const run = RUN[finish] ?? null;
  return {
    design: set.design, setName: set.name, setNumber: set.number, setColor: set.color, sport: "nfl",
    name: p.name, position: p.position, team: p.team, opponent: "BAL", jersey: p.jersey, teamColor: p.teamColor,
    gameDate: "2026-11-08", finalScore: "W 31-24", statLine: { ...p.statLine }, bbScore: 90 + (who % 9),
    finish: LIVE_OF[finish], serial: run ? 1 + ((who * 37 + 11) % run) : null, printRun: run, stamps: [], cardType,
  };
}

/** A still of a card face with the 3.0 look (GPU when it can, the 2D print otherwise), at `w` CSS px. */
export function stillCard(spec: SetCardArtSpec, finish: ExtraFinish, w: number, tilt: [number, number] = [0.25, -0.12]): HTMLCanvasElement {
  const d = Math.min(2, window.devicePixelRatio || 1);
  const pw = Math.round(w * d), ph = Math.round(pw * 1.4);
  const c = document.createElement("canvas"); c.width = pw; c.height = ph;
  if (drawFace(c, pw, ph, setCardFace(spec), { tilt, time: 1.2 }) === true) return c;
  const team = /^#[0-9a-f]{6}$/i.test(spec.teamColor ?? "") ? spec.teamColor! : "#2f6fd6";
  const insert = spec.cardType && spec.cardType !== "base" ? withFinishNames(LOOK_NAME, () => typeArt(spec)) : null;
  const old = finish === "black" && !insert;
  const key = `ex:${old ? "o" : "n"}:${JSON.stringify([spec.design, spec.name, spec.finish, spec.serial, spec.cardType])}`;
  const print = () => { if (insert) return insert.print; const k = document.createElement("canvas"); k.width = CARD_W; k.height = CARD_H; const g = k.getContext("2d"); if (g) (old ? drawSetPrint : drawSetPrint3)(g, spec); return k; };
  const masks = () => (insert ? insert.masks : old ? setMasks(spec) : setMasks3(spec));
  let ok = false;
  const art = insert ? expansionMode(spec.finish, spec.cardType) : ["glass", "nebula", "molten"].includes(finish) ? expansionMode(spec.finish, "base") : null;
  if (art) ok = drawExpansionLab(c, pw, ph, { ...art, tilt, time: 1.2, sweep: -1, team, team2: shiftHue(team, 35, -0.08), bulbs: BULBS_UV }, `${key}:p`, print, `${key}:m`, masks);
  else ok = drawFoilLab(c, pw, ph, { finish: finish as LabFinish, tilt, time: 1.2, team, pattern: SET_PATTERN[spec.design] }, `${key}:p`, print, `${key}:m`, masks);
  if (!ok) { const g = c.getContext("2d"); if (g) { g.setTransform(pw / CARD_W, 0, 0, ph / CARD_H, 0, 0); g.drawImage(print(), 0, 0); } }
  return c;
}

/* ------------------------------------------------------------- die-cuts */

function poly(pts: Array<[number, number]>) { return `polygon(${pts.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`).join(",")})`; }

/**
 * The die-cut outline of each insert, as a CSS clip-path over the card. Cuts stay
 * inside the outer 4% so no print is lost: City Lights has a skyline top edge,
 * Boom has burst corners, Milestone an arched top, Rookie a shield point,
 * Duo a notch on both sides where the two halves meet, Holiday a scalloped edge.
 */
export function dieCut(type: InsertType): string {
  const pts: Array<[number, number]> = [];
  if (type === "city") {
    const roof = [0.03, 0.012, 0.03, 0.0, 0.018, 0.03, 0.008, 0.024, 0.0, 0.02, 0.03, 0.01];
    pts.push([0, 0.04]);
    roof.forEach((y, i) => { const x0 = i / roof.length, x1 = (i + 1) / roof.length; pts.push([x0, y], [x1, y]); });
    pts.push([1, 0.04], [1, 1], [0, 1]);
  } else if (type === "boom") {
    const k = 0.07;
    pts.push([k, 0], [k * 0.6, k * 0.35], [k * 1.2, k * 0.55], [0, k], [0, 1 - k], [k * 0.9, 1 - k * 0.5], [k * 0.5, 1 - k * 0.2], [k, 1], [1 - k, 1], [1 - k * 0.5, 1 - k * 0.35], [1 - k * 1.1, 1 - k * 0.6], [1, 1 - k], [1, k], [1 - k * 0.8, k * 0.55], [1 - k * 0.45, k * 0.25], [1 - k, 0]);
  } else if (type === "milestone") {
    for (let i = 0; i <= 24; i += 1) { const t = i / 24; const x = t; const y = 0.035 - Math.sin(t * Math.PI) * 0.035; pts.push([x, Math.max(0, y)]); }
    pts.push([1, 1], [0, 1]);
  } else if (type === "rookie") {
    pts.push([0, 0], [1, 0], [1, 0.965], [0.56, 0.985], [0.5, 1], [0.44, 0.985], [0, 0.965]);
  } else if (type === "duo") {
    pts.push([0, 0], [1, 0], [1, 0.46], [0.965, 0.5], [1, 0.54], [1, 1], [0, 1], [0, 0.54], [0.035, 0.5], [0, 0.46]);
  } else {
    const n = 18; const a = 0.012;
    for (let i = 0; i <= n; i += 1) pts.push([i / n, a * (1 - Math.cos((i / n) * n * Math.PI * 2)) / 2]);
    for (let i = 0; i <= n * 1.4; i += 1) { const t = i / (n * 1.4); pts.push([1 - (a * 0.7) * (1 - Math.cos(t * n * 1.4 * Math.PI * 2)) / 2, t]); }
    for (let i = n; i >= 0; i -= 1) pts.push([i / n, 1 - a * (1 - Math.cos((i / n) * n * Math.PI * 2)) / 2]);
    for (let i = Math.round(n * 1.4); i >= 0; i -= 1) { const t = i / (n * 1.4); pts.push([(a * 0.7) * (1 - Math.cos(t * n * 1.4 * Math.PI * 2)) / 2, t]); }
  }
  return poly(pts);
}

/* ---------------------------------------------------------------- cases */

export type CaseKind = "none" | "toploader" | "onetouch" | "slab";
export const CASE_LABEL: Record<CaseKind, string> = { none: "Raw", toploader: "Top loader", onetouch: "Magnetic one-touch", slab: "BB slab" };

function e(tag: "div" | "canvas", css: string, parent: HTMLElement) { const x = document.createElement(tag); x.style.cssText = css; parent.appendChild(x); return x; }

/** The grade label on a BB slab: set, player, finish, serial, a big grade and a hologram. */
function slabLabel(c: HTMLCanvasElement, spec: SetCardArtSpec, finishName: string) {
  const W = 1000, H = 230; c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "#fbfaf5"); gr.addColorStop(1, "#e9e5da"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.fillStyle = spec.setColor; g.fillRect(0, 0, W, 14); g.fillRect(0, H - 8, W, 8);
  g.fillStyle = "#14151a"; g.textBaseline = "alphabetic";
  g.font = "800 30px 'Barlow','Inter',sans-serif"; g.fillText(`2026 BB SPORTS · ${spec.setName.toUpperCase()} · #${(spec.jersey || "0").padStart(2, "0")}`, 34, 62);
  g.font = "64px 'Bebas Neue','Impact',sans-serif"; g.fillText(spec.name.toUpperCase(), 34, 128);
  g.font = "700 28px 'Barlow','Inter',sans-serif"; g.fillStyle = "#4a4c55";
  const serial = spec.finish === "black" ? "ONE OF ONE" : spec.serial && spec.printRun ? `${spec.serial}/${spec.printRun}` : "";
  g.fillText(`${finishName.toUpperCase()}${serial ? `  ·  ${serial}` : ""}  ·  ${spec.team}`, 34, 174);
  // grade
  g.textAlign = "right"; g.fillStyle = "#14151a"; g.font = "150px 'Bebas Neue','Impact',sans-serif"; g.fillText("10", W - 40, 168);
  g.font = "800 24px 'Barlow','Inter',sans-serif"; g.fillText("GEM MINT", W - 44, 206);
  g.textAlign = "left";
  // a code block and a small hologram
  const x0 = 640, y0 = 40; let s = 9;
  for (let y = 0; y < 8; y += 1) for (let x = 0; x < 8; x += 1) { s = (s * 1103515245 + 12345) >>> 0; if ((s >> 16) & 1 || x === 0 || y === 0 || x === 7 || y === 7) { g.fillStyle = "#14151a"; g.fillRect(x0 + x * 12, y0 + y * 12, 11, 11); } }
  const hg = g.createConicGradient(0.7, x0 + 48, 178);
  ["#ff9ad5", "#9ad7ff", "#b6ffcf", "#fff2a6", "#c9a6ff", "#ff9ad5"].forEach((col, i) => hg.addColorStop(i / 5, col));
  g.fillStyle = hg; g.beginPath(); g.arc(x0 + 48, 178, 30, 0, 7); g.fill();
  g.fillStyle = "rgba(20,24,40,0.7)"; g.font = "800 18px 'Barlow',sans-serif"; g.textAlign = "center"; g.fillText("BB", x0 + 48, 185);
}

/**
 * Put a holder around a card. `host` is the card's tilting element (it must
 * preserve 3D); the card face sits at z 0 and its body goes back to −depth px.
 * Returns the holder's elements so the caller can remove them.
 */
export function buildCase(host: HTMLElement, kind: CaseKind, w: number, spec: SetCardArtSpec, depth: number): HTMLElement[] {
  if (kind === "none") return [];
  const h = w * 1.4;
  const out: HTMLElement[] = [];
  const clear = "rgba(210,230,245,0.10)";
  const sheen = "linear-gradient(115deg,rgba(255,255,255,0.0) 20%,rgba(255,255,255,0.22) 32%,rgba(255,255,255,0.04) 40%,rgba(255,255,255,0.0) 55%,rgba(255,255,255,0.12) 76%,rgba(255,255,255,0) 84%)";
  if (kind === "toploader") {
    const ow = w * 1.07, oh = h * 1.05, top = h * 0.035;
    const box = (z: number, css: string) => out.push(e("div", `position:absolute;left:${(w - ow) / 2}px;top:${-top - (oh - h - top) / 2 + (oh - h) / 2 - (oh - h) / 2}px;width:${ow}px;height:${oh}px;border-radius:${w * 0.03}px;transform:translateZ(${z}px);pointer-events:none;${css}`, host));
    box(-depth - 3, `background:${clear};box-shadow:inset 0 0 0 1.5px rgba(255,255,255,0.35)`);
    for (let k = 1; k <= 3; k += 1) box(-depth - 3 + k * ((depth + 6) / 4), "background:transparent;box-shadow:inset 0 0 0 2px rgba(225,240,255,0.30)");
    box(3, `background:${sheen},${clear};box-shadow:inset 0 0 0 1.5px rgba(255,255,255,0.55),inset 0 ${h * 0.03}px 0 rgba(255,255,255,0.08)`);
    // the open top lip and its thumb notch
    out.push(e("div", `position:absolute;left:${(w - ow) / 2}px;top:${-top - 2}px;width:${ow}px;height:${top}px;transform:translateZ(3.5px);pointer-events:none;background:linear-gradient(180deg,rgba(255,255,255,0.45),rgba(255,255,255,0.08));border-radius:${w * 0.03}px ${w * 0.03}px 0 0;-webkit-mask:radial-gradient(circle at 50% 0,transparent ${w * 0.07}px,#000 ${w * 0.07 + 1}px);mask:radial-gradient(circle at 50% 0,transparent ${w * 0.07}px,#000 ${w * 0.07 + 1}px)`, host));
  } else if (kind === "onetouch") {
    const pad = w * 0.08, ow = w + pad * 2, oh = h + pad * 2, r = w * 0.06;
    const thick = depth + 18;
    for (let k = 0; k <= 9; k += 1) {
      const z = 9 - (k / 9) * thick;
      out.push(e("div", `position:absolute;left:${-pad}px;top:${-pad}px;width:${ow}px;height:${oh}px;border-radius:${r}px;transform:translateZ(${z.toFixed(1)}px);pointer-events:none;background:${k === 0 ? `${sheen},rgba(220,236,250,0.08)` : k === 9 ? "rgba(200,220,240,0.12)" : "transparent"};box-shadow:inset 0 0 0 ${k === 4 ? 2.5 : 1.5}px rgba(${k === 4 ? "60,70,85,0.55" : "225,240,255,0.32"})`, host));
    }
    // the black gasket that holds the card
    out.push(e("div", `position:absolute;left:${-w * 0.022}px;top:${-w * 0.022}px;width:${w * 1.044}px;height:${h + w * 0.044}px;border-radius:${w * 0.07}px;transform:translateZ(0.6px);pointer-events:none;box-shadow:inset 0 0 0 ${w * 0.022}px #0b0c10,0 0 0 1px rgba(255,255,255,0.12)`, host));
    out.push(e("div", `position:absolute;left:${-pad}px;top:${-pad}px;width:${ow}px;height:${oh}px;border-radius:${r}px;transform:translateZ(9.5px);pointer-events:none;background:radial-gradient(120% 60% at 30% 0%,rgba(255,255,255,0.18),transparent 60%);box-shadow:inset 0 0 0 2px rgba(255,255,255,0.5),inset 0 0 18px rgba(255,255,255,0.12)`, host));
  } else {
    const pad = w * 0.07, labelH = w * 0.26, ow = w + pad * 2, oh = h + pad * 2 + labelH, r = w * 0.04;
    const top = -pad - labelH;
    const thick = depth + 20;
    for (let k = 0; k <= 11; k += 1) {
      const z = 10 - (k / 11) * thick;
      out.push(e("div", `position:absolute;left:${-pad}px;top:${top}px;width:${ow}px;height:${oh}px;border-radius:${r}px;transform:translateZ(${z.toFixed(1)}px);pointer-events:none;background:${k === 11 ? "rgba(200,220,240,0.14)" : "transparent"};box-shadow:inset 0 0 0 1.5px rgba(225,240,255,${k === 0 || k === 11 ? 0.5 : 0.28})`, host));
    }
    // the label, sealed inside
    const lab = e("canvas", `position:absolute;left:${-pad + w * 0.04}px;top:${top + w * 0.04}px;width:${ow - w * 0.08}px;height:${labelH - w * 0.05}px;border-radius:${w * 0.015}px;transform:translateZ(2px);pointer-events:none;box-shadow:0 1px 3px rgba(0,0,0,0.35)`, host) as HTMLCanvasElement;
    slabLabel(lab, spec, LOOK_NAME[spec.finish]);
    out.push(lab);
    // inner well ridge around the card, front sheet, embossed marks at the bottom
    out.push(e("div", `position:absolute;left:${-w * 0.025}px;top:${-w * 0.025}px;width:${w * 1.05}px;height:${h + w * 0.05}px;border-radius:${w * 0.05}px;transform:translateZ(1px);pointer-events:none;box-shadow:inset 0 0 0 2px rgba(255,255,255,0.35),0 0 0 1px rgba(0,0,0,0.25)`, host));
    out.push(e("div", `position:absolute;left:${-pad}px;top:${top}px;width:${ow}px;height:${oh}px;border-radius:${r}px;transform:translateZ(10.5px);pointer-events:none;background:${sheen},rgba(220,236,250,0.06);box-shadow:inset 0 0 0 2px rgba(255,255,255,0.6),inset 0 -${pad * 0.5}px ${pad * 0.6}px rgba(255,255,255,0.06)`, host));
    const emb = e("div", `position:absolute;left:${-pad}px;top:${h + pad * 0.15}px;width:${ow}px;height:${pad * 0.7}px;transform:translateZ(10.6px);pointer-events:none;display:flex;justify-content:center;gap:${w * 0.18}px;font:800 ${Math.max(8, w * 0.035)}px/1 'Barlow',system-ui;letter-spacing:0.3em;color:rgba(255,255,255,0.22);text-shadow:0 1px 0 rgba(0,0,0,0.25)`, host);
    emb.textContent = "BB · BB · BB";
    out.push(emb);
  }
  return out;
}

/* ---------------------------------------------------------------- shelf */

export interface ShelfHit { set: number; kind: "pack" | "box"; x: number; y: number; w: number; h: number }

/**
 * The store wall, painted once: a pegboard with one pack of each set hanging
 * on hooks, and two shelves below holding each set's display box with its lid
 * folded back and the packs standing inside. Returns where each item is.
 */
export function paintShelf(c: HTMLCanvasElement, w: number, h: number): ShelfHit[] {
  const d = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(w * d); c.height = Math.round(h * d);
  const g = c.getContext("2d");
  if (!g) return [];
  g.setTransform(d, 0, 0, d, 0, 0);
  const hits: ShelfHit[] = [];
  // pegboard wall
  const wall = g.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, "#1d1a17"); wall.addColorStop(1, "#0f0d0b"); g.fillStyle = wall; g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(0,0,0,0.55)"; for (let y = 14; y < h * 0.5; y += 18) for (let x = 10; x < w; x += 18) { g.beginPath(); g.arc(x, y, 2.1, 0, 7); g.fill(); }
  g.fillStyle = "rgba(255,255,255,0.04)"; for (let y = 14; y < h * 0.5; y += 18) for (let x = 10; x < w; x += 18) { g.beginPath(); g.arc(x + 0.6, y + 1.2, 1.2, 0, 7); g.fill(); }
  // packs on hooks, two rows of three
  const pw = Math.min(w * 0.3, 128), ph = pw * 1.6;
  const art = (i: number) => { const s = LAB_SETS[i]!; const k = document.createElement("canvas"); k.width = PACK3_W / 2; k.height = PACK3_H / 2; const kg = k.getContext("2d")!; kg.scale(0.5, 0.5); drawPackPrint3(kg, { design: s.design, setName: s.name, setNumber: s.number, setColor: s.color, tagline: "", sport: "nfl", kind: "nfl_off" }); return k; };
  for (let i = 0; i < 6; i += 1) {
    const col = i % 3, row = Math.floor(i / 3);
    const cx = w * (0.18 + col * 0.32), top = 26 + row * (ph * 0.58 + 22);
    const rot = (((i * 53) % 9) - 4) * 0.012;
    // hook
    g.strokeStyle = "#9aa0aa"; g.lineWidth = 2.4; g.lineCap = "round"; g.beginPath(); g.moveTo(cx, top - 14); g.lineTo(cx, top - 4); g.stroke();
    g.save(); g.translate(cx, top); g.rotate(rot);
    g.shadowColor = "rgba(0,0,0,0.65)"; g.shadowBlur = 16; g.shadowOffsetY = 8;
    // pack scaled to a hanging size (top part only shows in a row, the rest behind the next row)
    const s = pw * 0.8, sh = s * 1.6;
    g.drawImage(art(i), -s / 2, 0, s, sh); g.shadowColor = "transparent";
    // hang hole in the crimp and a film gloss
    g.fillStyle = "#14110e"; g.beginPath(); g.ellipse(0, sh * 0.03, s * 0.08, s * 0.03, 0, 0, 7); g.fill();
    const gl = g.createLinearGradient(-s / 2, 0, s / 2, sh); gl.addColorStop(0, "rgba(255,255,255,0.22)"); gl.addColorStop(0.4, "rgba(255,255,255,0)"); gl.addColorStop(0.7, "rgba(255,255,255,0.10)"); gl.addColorStop(1, "rgba(0,0,0,0.25)"); g.fillStyle = gl; g.fillRect(-s / 2, 0, s, sh);
    g.restore();
    hits.push({ set: i, kind: "pack", x: cx - s / 2, y: top, w: s, h: s * 1.6 });
  }
  // shelves
  const shelfY = [h * 0.66, h * 0.92];
  for (let row = 0; row < 2; row += 1) {
    const y = shelfY[row]!;
    for (let k = 0; k < 3; k += 1) {
      const i = row * 3 + k;
      const s = LAB_SETS[i]!;
      const bw = Math.min(w * 0.29, 120), bh = bw * (BOX3_H / BOX3_W);
      const x = w * (0.035 + k * 0.322);
      // packs standing in the open box, tops showing
      const pa = art(i); const pss = bw * 0.27;
      for (let n = 0; n < 4; n += 1) { const px = x + bw * 0.08 + n * bw * 0.215, py = y - bh - pss * 0.62 + ((n * 7) % 3); g.save(); g.shadowColor = "rgba(0,0,0,0.6)"; g.shadowBlur = 6; g.drawImage(pa, 0, 0, pa.width, pa.height * 0.45, px, py, pss, pss * 1.6 * 0.45); g.restore(); }
      // the box front
      const face = document.createElement("canvas"); face.width = BOX3_W / 2; face.height = BOX3_H / 2; const fg = face.getContext("2d")!; fg.scale(0.5, 0.5);
      drawBoxFace3(fg, { design: s.design, setName: s.name, setNumber: s.number, setColor: s.color, tagline: "", sport: "nfl", kind: "nfl_off", size: 10, hitLabel: "Gold or better" }, "front");
      g.save(); g.shadowColor = "rgba(0,0,0,0.7)"; g.shadowBlur = 14; g.shadowOffsetY = 6; g.drawImage(face, x, y - bh, bw, bh); g.restore();
      const bl = g.createLinearGradient(x, y - bh, x + bw, y); bl.addColorStop(0, "rgba(255,255,255,0.12)"); bl.addColorStop(0.5, "rgba(255,255,255,0)"); bl.addColorStop(1, "rgba(0,0,0,0.25)"); g.fillStyle = bl; g.fillRect(x, y - bh, bw, bh);
      // the lid folded back behind
      g.fillStyle = s.color; g.globalAlpha = 0.5; g.fillRect(x + 2, y - bh - pss * 0.85, bw - 4, 4); g.globalAlpha = 1;
      // shelf tag
      g.fillStyle = "#f2efe6"; g.fillRect(x + bw * 0.28, y + 3, bw * 0.44, 15);
      g.fillStyle = "#15161b"; g.font = "800 8px 'Barlow','Inter',sans-serif"; g.textAlign = "center"; g.fillText(`SET ${String(s.number).padStart(2, "0")} · ${s.name.toUpperCase()}`, x + bw / 2, y + 13.5); g.textAlign = "left";
      hits.push({ set: i, kind: "box", x, y: y - bh - pss, w: bw, h: bh + pss });
    }
    // the plank
    const pl = g.createLinearGradient(0, y, 0, y + 22); pl.addColorStop(0, "#6a4526"); pl.addColorStop(0.15, "#3d2716"); pl.addColorStop(1, "#1a110a"); g.fillStyle = pl; g.fillRect(0, y, w, 22);
    g.fillStyle = "rgba(255,220,170,0.25)"; g.fillRect(0, y, w, 1.5);
    g.fillStyle = "rgba(0,0,0,0.5)"; g.fillRect(0, y + 22, w, 6);
  }
  // overhead store lights and a vignette
  for (const lx of [0.22, 0.78]) { const lg = g.createRadialGradient(w * lx, -20, 10, w * lx, h * 0.2, h * 0.8); lg.addColorStop(0, "rgba(255,236,200,0.20)"); lg.addColorStop(1, "rgba(255,236,200,0)"); g.fillStyle = lg; g.fillRect(0, 0, w, h); }
  const vg = g.createRadialGradient(w / 2, h * 0.5, h * 0.3, w / 2, h * 0.5, h * 0.85); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.6)"); g.fillStyle = vg; g.fillRect(0, 0, w, h);
  return hits;
}

/* --------------------------------------------------------------- binder */

export interface BinderSlot { spec: SetCardArtSpec; finish: ExtraFinish; owned: boolean; no: number }

/** A made-up checklist for a set: 18 cards, about two thirds owned, a few in better finishes. */
export function binderSlots(setIdx: number): BinderSlot[] {
  const fins: ExtraFinish[] = ["base", "base", "base", "chrome", "base", "prism", "base", "chrome", "etch", "base", "gold", "chrome", "base", "glass", "base", "prism", "apex", "base"];
  return ROSTER.map((_, i) => {
    const h = Math.sin((i + 1) * 12.9898 + (setIdx + 1) * 78.233) * 43758.5453; const owned = h - Math.floor(h) < 0.68;
    const finish = fins[(i + setIdx * 5) % fins.length]!;
    return { spec: labSpec(setIdx, i, finish), finish, owned, no: i + 1 };
  });
}

/**
 * The binder: nine-pocket pages in a padded cover with rings down the left.
 * Swipe or use the arrows to turn a page; the page swings round the rings with
 * light moving across it. Tap a card to open it.
 */
export class BinderView {
  private root: HTMLElement;
  private slots: BinderSlot[];
  private onOpen: (slot: BinderSlot) => void;
  private pages: HTMLDivElement[] = [];
  private page = 0;
  private turning = false;
  private x0 = 0;
  private down = false;
  private label: HTMLDivElement;
  private book: HTMLDivElement;
  private pw: number;

  constructor(root: HTMLElement, slots: BinderSlot[], setColor: string, onOpen: (slot: BinderSlot) => void) {
    this.root = root; this.slots = slots; this.onOpen = onOpen;
    root.style.userSelect = "none";
    const r = root.getBoundingClientRect();
    const W = Math.max(280, r.width), H = Math.max(420, r.height);
    const pw = Math.min(W - 54, (H - 120) / 1.42, 420); this.pw = pw;
    const ph = pw * 1.42;
    // the cover: padded leatherette with set-color stitching, open behind the page
    const cover = e("div", `position:absolute;left:50%;top:50%;width:${pw + 46}px;height:${ph + 28}px;margin:${-(ph + 28) / 2 - 14}px 0 0 ${-(pw + 46) / 2 + 6}px;border-radius:14px;background:radial-gradient(120% 80% at 30% 20%,#2b2a30,#141418 70%);box-shadow:0 30px 60px rgba(0,0,0,0.7),inset 0 0 0 1px rgba(255,255,255,0.06)`, root) as HTMLDivElement;
    e("div", `position:absolute;inset:7px;border-radius:10px;border:1.5px dashed ${setColor};opacity:0.55`, cover);
    this.book = e("div", `position:absolute;left:50%;top:50%;width:${pw}px;height:${ph}px;margin:${-ph / 2 - 14}px 0 0 ${-pw / 2 + 18}px;perspective:${Math.round(pw * 3)}px;transform-style:preserve-3d`, root) as HTMLDivElement;
    // rings
    for (let k = 0; k < 3; k += 1) {
      e("div", `position:absolute;left:-30px;top:${ph * (0.18 + k * 0.32)}px;width:34px;height:${ph * 0.07}px;border-radius:999px;border:4px solid transparent;border-top-color:#d8dde4;border-bottom-color:#7f8791;background:linear-gradient(90deg,rgba(255,255,255,0.0),rgba(255,255,255,0.0));box-shadow:0 2px 3px rgba(0,0,0,0.5);transform:translateZ(6px);z-index:5`, this.book);
    }
    const n = Math.ceil(slots.length / 9);
    for (let p = n - 1; p >= 0; p -= 1) this.pages.unshift(this.buildPage(p, pw, ph));
    this.label = e("div", `position:absolute;left:0;right:0;bottom:calc(max(14px,var(--safe-bottom,0px)) + 8px);text-align:center;color:rgba(255,255,255,0.8);font:700 12px/1 var(--font-sans,system-ui);letter-spacing:0.12em;text-transform:uppercase;pointer-events:none`, root) as HTMLDivElement;
    this.setLabel();
    root.addEventListener("pointerdown", this.onDown);
    root.addEventListener("pointerup", this.onUp);
  }

  private buildPage(p: number, pw: number, ph: number): HTMLDivElement {
    const sheet = e("div", `position:absolute;inset:0;transform-origin:0% 50%;transform-style:preserve-3d;transition:transform 0ms;z-index:${100 - p}`, this.book) as HTMLDivElement;
    const front = e("div", `position:absolute;inset:0;border-radius:6px 10px 10px 6px;background:linear-gradient(90deg,#0a0a0c,#141418 6%,#101013);box-shadow:inset 6px 0 10px rgba(0,0,0,0.6),0 2px 0 rgba(255,255,255,0.03);backface-visibility:hidden;-webkit-backface-visibility:hidden;overflow:hidden`, sheet);
    // punched holes along the spine
    for (let k = 0; k < 3; k += 1) e("div", `position:absolute;left:7px;top:${ph * (0.18 + k * 0.32) + ph * 0.017}px;width:9px;height:${ph * 0.035}px;border-radius:999px;background:#050506;box-shadow:inset 0 1px 2px rgba(0,0,0,0.9),0 0 0 1px rgba(255,255,255,0.06)`, front);
    const gx = 26, gy = 12, gap = 6;
    const cw = (pw - gx - 10 - gap * 2) / 3, ch = cw * 1.4;
    const top = (ph - (ch * 3 + gap * 2)) / 2;
    for (let i = 0; i < 9; i += 1) {
      const slot = this.slots[p * 9 + i];
      const x = gx + (i % 3) * (cw + gap), y = top + Math.floor(i / 3) * (ch + gap);
      const pocket = e("div", `position:absolute;left:${x}px;top:${y}px;width:${cw}px;height:${ch}px;border-radius:4px;overflow:hidden;background:#0d0d10;box-shadow:inset 0 0 0 1px rgba(255,255,255,0.05)`, front);
      if (slot?.owned) {
        const c = stillCard(slot.spec, slot.finish, cw, [0.18 + (i % 3) * 0.12, -0.1 + Math.floor(i / 3) * 0.08]);
        c.style.cssText = "position:absolute;inset:3px;width:calc(100% - 6px);height:calc(100% - 6px);border-radius:3px";
        pocket.appendChild(c);
        pocket.dataset["slot"] = String(p * 9 + i);
      } else if (slot) {
        const m = e("div", `position:absolute;inset:4px;border-radius:4px;border:1.5px dashed rgba(255,255,255,0.18);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;color:rgba(255,255,255,0.35);font:700 ${Math.max(8, cw * 0.08)}px/1.1 var(--font-sans,system-ui);text-align:center;padding:4px`, pocket);
        const sil = e("div", `width:${cw * 0.34}px;height:${cw * 0.42}px;border-radius:${cw * 0.17}px ${cw * 0.17}px 4px 4px;background:rgba(255,255,255,0.07)`, m);
        sil.setAttribute("aria-hidden", "true");
        const t = document.createElement("div"); t.textContent = `#${String(slot.no).padStart(2, "0")}`; t.style.cssText = `font:400 ${Math.max(12, cw * 0.16)}px/1 var(--font-display,system-ui);color:rgba(255,255,255,0.45)`; m.appendChild(t);
        const nm = document.createElement("div"); nm.textContent = slot.spec.name; m.appendChild(nm);
      }
      // the sleeve: welded seams and a sheen
      e("div", "position:absolute;inset:0;pointer-events:none;background:linear-gradient(118deg,rgba(255,255,255,0.10),rgba(255,255,255,0) 30%,rgba(255,255,255,0.06) 52%,rgba(255,255,255,0) 64%);box-shadow:inset 0 0 0 1.5px rgba(255,255,255,0.10),inset 0 3px 0 rgba(255,255,255,0.05)", pocket);
    }
    e("div", "position:absolute;inset:0;pointer-events:none;background:linear-gradient(100deg,rgba(255,255,255,0.08),rgba(255,255,255,0) 35%,rgba(255,255,255,0.04) 62%,rgba(0,0,0,0) 80%)", front);
    const shade = e("div", "position:absolute;inset:0;pointer-events:none;opacity:0;background:linear-gradient(90deg,rgba(0,0,0,0.8),rgba(0,0,0,0.1))", front);
    shade.dataset["shade"] = "1";
    // the back of the sheet: the card backs seen through the pockets
    const back = e("div", `position:absolute;inset:0;border-radius:10px 6px 6px 10px;background:#101013;transform:rotateY(180deg);backface-visibility:hidden;-webkit-backface-visibility:hidden;box-shadow:inset -6px 0 10px rgba(0,0,0,0.6)`, sheet);
    e("div", "position:absolute;inset:0;background:repeating-linear-gradient(90deg,transparent 0 31%,rgba(255,255,255,0.05) 31% 32%),repeating-linear-gradient(0deg,transparent 0 31%,rgba(255,255,255,0.05) 31% 32%)", back);
    return sheet;
  }

  private setLabel() { const owned = this.slots.filter((s) => s.owned).length; this.label.textContent = `Page ${this.page + 1} of ${this.pages.length} · ${owned} of ${this.slots.length} collected`; }

  /** Turn a page: +1 forward, −1 back. */
  turn(dir: 1 | -1) {
    if (this.turning) return;
    const target = this.page + dir;
    if (target < 0 || target >= this.pages.length) return;
    this.turning = true;
    const sheet = dir > 0 ? this.pages[this.page]! : this.pages[target]!;
    const shade = sheet.querySelector<HTMLElement>("[data-shade]");
    sheet.style.transition = "transform 700ms cubic-bezier(.45,.05,.2,1)";
    if (shade) { shade.style.transition = "opacity 700ms"; shade.style.opacity = dir > 0 ? "0.9" : "0"; }
    requestAnimationFrame(() => { sheet.style.transform = dir > 0 ? "rotateY(-178deg)" : "rotateY(0deg)"; });
    window.setTimeout(() => { this.page = target; this.turning = false; this.setLabel(); }, 720);
  }

  private onDown = (ev: PointerEvent) => { this.down = true; this.x0 = ev.clientX; };
  private onUp = (ev: PointerEvent) => {
    if (!this.down) return;
    this.down = false;
    const dx = ev.clientX - this.x0;
    if (Math.abs(dx) > 40) { this.turn(dx < 0 ? 1 : -1); return; }
    const hit = (ev.target as HTMLElement | null)?.closest<HTMLElement>("[data-slot]");
    const idx = Number(hit?.dataset["slot"] ?? -1);
    const slot = this.slots[idx];
    if (slot) this.onOpen(slot);
  };

  /** Test hook: jump the page turn to its end state. */
  debugTurn(dir: 1 | -1) { const sheet = dir > 0 ? this.pages[this.page] : this.pages[this.page - 1]; if (!sheet) return; sheet.style.transform = dir > 0 ? "rotateY(-178deg)" : "rotateY(0deg)"; this.page += dir; this.setLabel(); }
  /** Test hook: hold a page mid-turn (0…1). */
  debugHold(p: number) { const sheet = this.pages[this.page]; if (sheet) sheet.style.transform = `rotateY(${(-178 * p).toFixed(1)}deg)`; const sh = sheet?.querySelector<HTMLElement>("[data-shade]"); if (sh) sh.style.opacity = String(p * 0.9); }

  destroy() {
    this.root.removeEventListener("pointerdown", this.onDown);
    this.root.removeEventListener("pointerup", this.onUp);
    this.root.querySelectorAll("canvas").forEach((c) => { c.width = 1; c.height = 1; });
    this.root.textContent = "";
  }
  get pageWidth() { return this.pw; }
}

/* --------------------------------------------------------- moments wall */

const MOMENT_SAMPLES: MomentArtSpec[] = [
  { sport: "nfl", name: "Ja'Marr Chase", position: "WR", team: "CIN", opponent: "BAL", gameDate: "2026-11-08", finalScore: "W 34-27", rarity: "historic", bbScore: 98.4, milestone: "Career high", headline: "The 70-yard walk-off", statLine: { rec: 11, rec_yd: 161, rec_td: 2 }, copyNo: 1, copies: 5 },
  { sport: "nfl", name: "Josh Allen", position: "QB", team: "BUF", opponent: "MIA", gameDate: "2026-10-26", finalScore: "W 31-20", rarity: "signature", bbScore: 95.1, milestone: "4 total TDs", headline: "Hurdle at the goal line", statLine: { pass_yd: 312, pass_td: 3, rush_yd: 54 }, copyNo: 3, copies: 5 },
  { sport: "nba", name: "Shai Gilgeous-Alexander", position: "G", team: "OKC", opponent: "DEN", gameDate: "2026-11-12", finalScore: "W 121-112", rarity: "signature", bbScore: 96.0, milestone: "41 points", headline: "Thirteen straight in the fourth", statLine: { pts: 41, reb: 6, ast: 9 }, copyNo: 2, copies: 5 },
  { sport: "nfl", name: "Saquon Barkley", position: "RB", team: "PHI", opponent: "DAL", gameDate: "2026-11-02", finalScore: "W 27-17", rarity: "highlight", bbScore: 92.3, milestone: "176 rushing yards", headline: "The reverse hurdle", statLine: { rush_yd: 176, rush_td: 2 }, copyNo: 4, copies: 5 },
];

/**
 * The Moments wall: framed Moments under picture lights, each with a brass
 * plaque, on a dark plaster wall. Tap a frame to bring it forward.
 */
export function buildMomentsWall(root: HTMLElement, onOpen: (spec: MomentArtSpec, canvas: HTMLCanvasElement) => void): () => void {
  const r = root.getBoundingClientRect();
  const W = Math.max(280, r.width);
  const wall = e("div", "position:absolute;inset:0;background:radial-gradient(90% 60% at 50% 30%,#24201c,#0f0d0b 80%)", root);
  e("div", "position:absolute;left:0;right:0;bottom:0;height:22%;background:linear-gradient(180deg,#2a1a0f,#140c07);box-shadow:0 -2px 0 #3d2716", root);
  const grid = e("div", `position:absolute;left:0;right:0;top:calc(max(64px,var(--safe-top,0px)) + 52px);display:grid;grid-template-columns:1fr 1fr;gap:${Math.round(W * 0.07)}px ${Math.round(W * 0.05)}px;padding:0 ${Math.round(W * 0.06)}px`, root);
  const fw = (W - W * 0.12 - W * 0.05) / 2;
  const canvases: HTMLCanvasElement[] = [];
  MOMENT_SAMPLES.forEach((m) => {
    const cell = e("div", "position:relative;display:flex;flex-direction:column;align-items:center", grid);
    // picture light
    e("div", `position:absolute;top:${-fw * 0.12}px;left:50%;width:${fw * 0.5}px;height:${fw * 0.05}px;margin-left:${-fw * 0.25}px;border-radius:999px;background:linear-gradient(180deg,#f1d48a,#7a5a1e);box-shadow:0 2px 3px rgba(0,0,0,0.6)`, cell);
    e("div", `position:absolute;top:${-fw * 0.06}px;left:50%;width:${fw * 1.3}px;height:${fw * 0.95}px;margin-left:${-fw * 0.65}px;pointer-events:none;background:radial-gradient(50% 60% at 50% 0%,rgba(255,226,170,0.28),transparent 70%)`, cell);
    const frame = e("div", `position:relative;width:${fw}px;padding:${fw * 0.06}px;border-radius:3px;background:linear-gradient(135deg,#2a1d12,#0c0805 45%,#3a2716);box-shadow:0 14px 26px rgba(0,0,0,0.75),inset 0 0 0 1px rgba(255,255,255,0.08);cursor:pointer`, cell);
    const mat = e("div", `position:relative;padding:${fw * 0.07}px;background:#efebe2;box-shadow:inset 0 2px 5px rgba(0,0,0,0.35)`, frame);
    const c = e("canvas", `display:block;width:100%;aspect-ratio:${MOMENT_W} / ${MOMENT_H};box-shadow:0 0 0 1px rgba(0,0,0,0.25)`, mat) as HTMLCanvasElement;
    const d = Math.min(2, window.devicePixelRatio || 1);
    c.width = Math.round(fw * 0.74 * d); c.height = Math.round(c.width * (MOMENT_H / MOMENT_W));
    const g = c.getContext("2d");
    if (g) { g.setTransform(c.width / MOMENT_W, 0, 0, c.height / MOMENT_H, 0, 0); drawMoment(g, m); }
    canvases.push(c);
    e("div", "position:absolute;inset:0;pointer-events:none;background:linear-gradient(120deg,rgba(255,255,255,0.14),rgba(255,255,255,0) 30%,rgba(255,255,255,0.05) 55%,rgba(255,255,255,0) 70%)", frame);
    const plaque = e("div", `margin-top:${fw * 0.07}px;padding:${fw * 0.025}px ${fw * 0.06}px;border-radius:2px;background:linear-gradient(90deg,#7a5a1e,#f1d48a 45%,#b8913a 70%,#7a5a1e);color:#2a1c06;font:800 ${Math.max(8, fw * 0.05)}px/1.2 var(--font-sans,system-ui);letter-spacing:0.06em;text-align:center;box-shadow:0 2px 4px rgba(0,0,0,0.6)`, cell);
    plaque.textContent = `${m.name.toUpperCase()} · ${m.headline}`;
    frame.addEventListener("click", () => onOpen(m, c));
  });
  return () => { canvases.forEach((c) => { c.width = 1; c.height = 1; }); wall.remove(); root.textContent = ""; };
}

/** Card back still, for the binder zoom and cases. */
export function backStill(spec: SetCardArtSpec, w: number): HTMLCanvasElement {
  const d = Math.min(2, window.devicePixelRatio || 1);
  const c = document.createElement("canvas"); c.width = Math.round(w * d); c.height = Math.round(w * 1.4 * d);
  const g = c.getContext("2d");
  if (g) { g.setTransform(c.width / CARD_W, 0, 0, c.height / CARD_H, 0, 0); drawSetBack3(g, spec); }
  return c;
}
