/**
 * Cards 4: draws any card with the sculpted look. Every function returns true when
 * it drew the card, "wait" while its art is still loading (call again after ready()),
 * and false when this device can't, so the caller shows the earlier look.
 */
import type { CardArtSpec, MomentArtSpec, MultiplierArtSpec, PackArtSpec, SetCardArtSpec } from "../card-art";
import type { CardTier } from "../cards";
import { buildProgram, drawWith } from "../card-gl";
import { cards4On } from "../cards4";
import { shiftHue } from "../card-print-types";
import { momentFace, multiplierFace, playerFace, setFace, type Face } from "./faces";
import { distance } from "./distance";
import { BALLS, lin, lum, paint, type PlateName } from "./looks";
import { bitmap, loadPic, picKey, pics, pouch, release, teamsIn } from "./plates";
import { CARD4_FRAG, CARD4_UNIFORMS, PACK4_FRAG, PACK4_UNIFORMS } from "./shader";

export interface Frame4 {
  tilt: [number, number];
  time: number;
  sweep?: number;
  flash?: number; flashUV?: [number, number];
  level?: { charge: number; crack: number; shatter: number; burst: number; void: number; grow: number } | undefined;
}
export type Drawn = true | "wait" | false;
/** Cards drawn under 300 pixels wide use pictures a quarter of the size. */
const isSmall = (w: number) => w < 300;

function blank(w: number, h: number) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }

/** Number, second shape and name as distances to their outline: smooth at any size, from a small picture. */
function fields(f: Face, k: number) {
  const w = Math.round(f.w * k), h = Math.round(f.h * k), out = new Float32Array(w * h * 4), c = blank(w, h), g = c.getContext("2d", { willReadFrequently: true })!;
  [f.num, f.sky, f.name].forEach((fn, ch) => {
    if (!fn) return;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = "#fff"; fn(g);
    distance(g.getImageData(0, 0, w, h).data, w, h, k, 40, out, ch, ch === 1 && !f.words ? 0 : k < 0.5 ? 1 : 2);
  });
  c.width = 1; c.height = 1;
  return { width: w, height: h, data: out };
}
function print(f: Face, k: number) {
  const c = blank(Math.round(f.w * k), Math.round(f.h * k)), g = c.getContext("2d")!;
  g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.setTransform(k, 0, 0, k, 0, 0); g.globalCompositeOperation = "lighter"; f.ink(g);
  return c;
}

/** The card's outline: a corner radius (share of the width) or a straight cut. */
const CORNER: Partial<Record<PlateName, { r?: number; cut?: number }>> = { circuit: { cut: 0.046 }, monolith: { r: 0.03 }, wave: { r: 0.02 }, boom: { r: 0.026 }, metal: { cut: 0.058 }, gem: { cut: 0.058 }, diamond: { cut: 0.058 }, eclipse: { cut: 0.058 }, multiplier: { cut: 0.058 }, moment: { r: 0.0315 } };
export const corner = (p: PlateName) => CORNER[p] ?? { r: 0.044 };
/** The same outline for the page (shadows and the card's edge follow it). */
export function outlineCss(f: Face, width: number): { borderRadius: number; clipPath?: string } {
  const c = corner(f.plate); if (!c.cut) return { borderRadius: width * c.r! };
  const x = c.cut * 100, y = (c.cut * f.w * 100) / f.h; return { borderRadius: 0, clipPath: `polygon(${x}% 0,${100 - x}% 0,100% ${y}%,100% ${100 - y}%,${100 - x}% 100%,${x}% 100%,0 ${100 - y}%,0 ${y}%)` };
}
function trim(target: HTMLCanvasElement, f: Face) {
  const g = target.getContext("2d"), w = target.width, h = target.height, c = corner(f.plate); if (!g) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "destination-in"; g.fillStyle = "#000"; g.beginPath();
  if (c.cut) { const k = c.cut * w; g.moveTo(k, 0); g.lineTo(w - k, 0); g.lineTo(w, k); g.lineTo(w, h - k); g.lineTo(w - k, h); g.lineTo(k, h); g.lineTo(0, h - k); g.lineTo(0, k); g.closePath(); }
  else { const r = c.r! * w; g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.closePath(); }
  g.fill(); g.restore();
}

/** The pictures a face is made from: its scene, the shape of that scene, and the lettering's materials. */
const parts = (f: Face) => [f.look.art, `geo-${f.plate}`, "balls"];
/** How the scene's picture is laid out (beauty.py `layers`): the whole card, then the window from here to there. */
const LAY: [number, number, number] = [1120 / 1870, 106 / 1120, 856 / 1120], LAY_WIDE: [number, number, number] = [800 / 1312, 24 / 800, 536 / 800];

export function drawFace(target: HTMLCanvasElement, w: number, h: number, f: Face, o: Frame4): Drawn {
  if (!cards4On()) return false;
  const small = isSmall(w), l = f.look, need = parts(f), have = pics(need, small);
  if (have === "loading") return "wait";
  if (have === "failed") return false;
  const s = small ? ":s" : "", lv = o.level, [art, geo] = need as [string, string, string], n = teamsIn(art), wide = f.w > f.h;
  const ok = drawWith(target, w, h, "card4", CARD4_FRAG, CARD4_UNIFORMS, [
    { name: "uArt", key: picKey(art, small), make: () => bitmap(art, small), mip: true },
    { name: "uGeom", key: picKey(geo, small), make: () => bitmap(geo, small), mip: true, grey: true },
    { name: "uBalls", key: picKey("balls", small), make: () => bitmap("balls", small), mip: true },
    { name: "uField", key: `f4:${f.key}${s}`, make: () => fields(f, small ? 0.25 : 0.5) },
    { name: "uInk", key: `i4:${f.key}${s}`, make: () => print(f, small ? 0.4 : 0.8), mip: true, once: true },
    // a scene without team light still needs something in this place
    n ? { name: "uTeamArt", key: picKey(art, small, "t"), make: () => bitmap(art, small, "t"), mip: true, grey: true } : { name: "uTeamArt", key: picKey(geo, small), make: () => bitmap(geo, small), mip: true, grey: true },
  ], (gl, u) => {
    gl.uniform2f(u("uRes"), w, h); gl.uniform2f(u("uCard"), f.w, f.h); gl.uniform2f(u("uTilt"), o.tilt[0], o.tilt[1]); gl.uniform1f(u("uTime"), o.time); gl.uniform1f(u("uSweep"), o.sweep ?? -1);
    gl.uniform3fv(u("uLay"), wide ? LAY_WIDE : LAY); gl.uniform1i(u("uTeams"), n); gl.uniform3f(u("uMade"), BALLS.indexOf(l.face), BALLS.indexOf(l.edge), BALLS.indexOf(l.name));
    gl.uniform3fv(u("uGlow"), lin(l.glow)); gl.uniform3fv(u("uInkC"), lin(l.ink)); gl.uniform3fv(u("uAccent"), lin(l.accent)); gl.uniform3fv(u("uTeam"), lin(paint(f.team))); gl.uniform3fv(u("uTeam2"), lin(paint(f.team2)));
    gl.uniform3f(u("uGeo"), f.geo[0], f.geo[1], f.geo[2]); gl.uniform1i(u("uFx"), l.fx); gl.uniform1i(u("uCut"), l.cut && !f.fine ? 1 : f.fine ? 2 : 0); gl.uniform1f(u("uSheen"), l.sheen);
    gl.uniform4f(u("uLv"), lv?.charge ?? 0, lv?.crack ?? 0, lv?.shatter ?? 0, lv?.burst ?? 0); gl.uniform2f(u("uLv2"), lv?.void ?? 0, lv?.grow ?? -1);
    gl.uniform3f(u("uFlash"), o.flashUV?.[0] ?? 0.5, o.flashUV?.[1] ?? 0.5, o.flash ?? 0); gl.uniform3f(u("uBand"), f.band, f.words === "dark" ? 2 : f.words ? 1 : 0, f.numY);
  });
  if (ok === true) { release(need, small); trim(target, f); }
  return ok;
}

/** The sealed pack in its foil, cut to its own outline. */
export function drawPack4(target: HTMLCanvasElement, w: number, h: number, spec: PackArtSpec, printKey: string, paint: () => HTMLCanvasElement, tilt: [number, number], time: number): Drawn {
  if (!cards4On()) return false;
  const small = isSmall(w), have = pics(["pack"], small);
  if (have === "loading") return "wait";
  if (have === "failed") return false;
  const ok = drawWith(target, w, h, "pack4", PACK4_FRAG, PACK4_UNIFORMS, [
    { name: "uPlate", key: picKey("pack", small), make: () => bitmap("pack", small), mip: true, grey: true },
    { name: "uPrint", key: `${printKey}:4`, make: paint, mip: true, once: true },
  ], (gl, u) => { gl.uniform2f(u("uRes"), w, h); gl.uniform2f(u("uTilt"), tilt[0], tilt[1]); gl.uniform1f(u("uTime"), time); gl.uniform3fv(u("uGlow"), lin(spec.setColor)); });
  if (ok !== true) return ok;
  release(["pack"], small);
  const g = target.getContext("2d"); if (g && pouch) { g.save(); g.globalCompositeOperation = "destination-in"; g.imageSmoothingQuality = "high"; g.drawImage(pouch, 0, 0, w, h); g.restore(); }
  return true;
}

const faces = new Map<string, Face>();
function face(key: string, make: () => Face): Face {
  const hit = faces.get(key); if (hit) { faces.delete(key); faces.set(key, hit); return hit; }
  const f = make(); faces.set(key, f); if (faces.size > 90) faces.delete(faces.keys().next().value!); return f;
}
const second = (c: string) => shiftHue(c, lum(c) > 0.6 ? -40 : 35, lum(c) > 0.6 ? -0.12 : 0.08);
export const setCardFace = (s: SetCardArtSpec) => face(`s${JSON.stringify(s)}`, () => setFace(s, second));
export const playerCardFace = (s: CardArtSpec, tier?: CardTier) => face(`p${tier ?? ""}${JSON.stringify(s)}`, () => playerFace(s, tier));
export const multiplierCardFace = (s: MultiplierArtSpec) => face(`m${JSON.stringify(s)}`, () => multiplierFace(s));
export const momentCardFace = (s: MomentArtSpec, label: string) => face(`o${JSON.stringify(s)}`, () => momentFace(s, label));

const building = new Map<string, Promise<boolean>>();
function built(id: string, frag: string, names: string[]): Promise<boolean> {
  const hit = building.get(id); if (hit) return hit;
  const p = (async () => { for (;;) { const r = buildProgram(id, frag, names); if (r !== "wait") return r; await new Promise((d) => setTimeout(d, 40)); } })();
  building.set(id, p);
  // a lost graphics context is built again the next time it's asked for
  void p.then(() => building.delete(id)); return p;
}
/** Get the lighting programs ready ahead of the first card. Safe to call any time; never holds up the page. */
export function warmCards(): Promise<boolean> { if (!cards4On()) return Promise.resolve(false); void built("pack4", PACK4_FRAG, PACK4_UNIFORMS); return built("card4", CARD4_FRAG, CARD4_UNIFORMS); }
/** Resolves when this card can be drawn `w` pixels wide (true) or never will be (false). */
export async function ready(f: Face, w = 640): Promise<boolean> {
  if (!cards4On()) return false;
  // a picture can be pushed out by another card's while this one's last piece arrives: check they're all still here
  for (let i = 0; i < 6; i += 1) {
    const got = await Promise.all([...parts(f).map((p) => loadPic(p, isSmall(w))), built("card4", CARD4_FRAG, CARD4_UNIFORMS)]);
    if (!got.every(Boolean)) return false;
    if (pics(parts(f), isSmall(w)) === "ready") return true;
  }
  return false;
}
/** The same for the sealed pack. */
export const packReady = (w = 640): Promise<boolean> => !cards4On() ? Promise.resolve(false) : Promise.all([loadPic("pack", isSmall(w)), built("pack4", PACK4_FRAG, PACK4_UNIFORMS)]).then((a) => a[0] && a[1]);

/** A finished picture of a card, for saved images and anywhere that draws once. Null when it can't be made. */
export async function still(f: Face, w: number, tilt: [number, number] = [0.22, -0.12]): Promise<HTMLCanvasElement | null> {
  if (!(await ready(f, w))) return null;
  const c = document.createElement("canvas"); return drawFace(c, w, Math.round((w * f.h) / f.w), f, { tilt, time: 1.5 }) === true ? c : null;
}
/** Fetch the scene most cards of a design use, before one is asked for. */
export const warmDesign = (d: PlateName) => Promise.all([loadPic(`art-${d}-base`, true), loadPic(`geo-${d}`, true), loadPic("balls", true)]);
export type { Face };
