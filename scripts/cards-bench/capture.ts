// Pictures from the bench: the opening step by step, and the flat art the Blender and Unreal scenes use.
import { type PackArtSpec } from "@/lib/card-art";
import type { CardSetInfo } from "@/lib/packs";
import { BOX3_D, BOX3_H, BOX3_W, drawBoxFace3, drawPackPrint3, drawSetBack3, drawSetPrint3, packMasks3, PACK3_H, PACK3_W, setMasks3, type BoxFace3 } from "@/lib/card-print3";
import { LAB_SETS, labSpec, stillCard, type ExtraFinish } from "@/components/cards/look-extras";
import { packSpec } from "@/components/cards/set-card-art";
import type { OpeningStage } from "@/components/cards/stage/opening-stage";

type Ctx = CanvasRenderingContext2D;
export async function save(name: string, c: HTMLCanvasElement) {
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  if (b) await fetch(`/__save?name=${name}.png`, { method: "POST", body: b });
}
function paint(w: number, h: number, fn: (g: Ctx) => void) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; fn(c.getContext("2d")!); return c;
}
/** Mask channels as an opaque picture (r, g, b kept; the fourth channel gets its own file). */
function mask(m: { width: number; height: number; data: Uint8Array }, alpha: boolean) {
  return paint(m.width, m.height, (g) => {
    const d = g.createImageData(m.width, m.height);
    for (let i = 0; i < m.data.length; i += 4) { for (let k = 0; k < 3; k += 1) d.data[i + k] = m.data[i + (alpha ? 3 : k)]!; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
  });
}

export async function saveArt() {
  const jobs: Array<Promise<void>> = [];
  LAB_SETS.forEach((s, i) => {
    const set = { ...s, id: "x", startsOn: "2026-12-01", endsOn: "2026-12-31" } as unknown as CardSetInfo;
    const p: PackArtSpec = packSpec(set, "nfl_off");
    jobs.push(save(`art-pack-${i}`, paint(PACK3_W, PACK3_H, (g) => drawPackPrint3(g, p))), save(`art-packmask-${i}`, mask(packMasks3(p), false)));
    const dims: Record<BoxFace3, [number, number]> = { front: [BOX3_W, BOX3_H], back: [BOX3_W, BOX3_H], side: [BOX3_D, BOX3_H], lid: [BOX3_W, BOX3_D], inside: [BOX3_W, BOX3_D] };
    for (const f of ["front", "side", "lid"] as const) jobs.push(save(`art-box-${i}-${f}`, paint(...dims[f], (g) => drawBoxFace3(g, { ...p, size: 10, hitLabel: "" }, f))));
    (["base", "chrome", "prism", "gold", "black"] as ExtraFinish[]).forEach((f, k) => {
      const spec = labSpec(i, i * 3 + k, f);
      jobs.push(save(`art-card-${i}-${f}`, paint(1000, 1400, (g) => drawSetPrint3(g, spec))), save(`art-cardmask-${i}-${f}`, mask(setMasks3(spec), false)), save(`art-cardlive-${i}-${f}`, stillCard(spec, f, 500)));
      if (k === 0) jobs.push(save(`art-back-${i}`, paint(1000, 1400, (g) => drawSetBack3(g, spec))));
    });
  });
  await Promise.all(jobs);
  return jobs.length;
}

interface PackLike { debugTear(p: number): void; debugTap(): void }
interface BoxLike { tearWrap(): void; openLid(): void }
/** Steps the opening and saves one contact sheet. */
export async function saveSheet(name: string, stage: OpeningStage, thing: { pack?: PackLike; box?: BoxLike }, only?: number[]) {
  const cv = stage.openingHost().dom as HTMLCanvasElement;
  const shots: HTMLCanvasElement[] = [];
  const snap = (sec: number) => { stage.debugStep(sec); shots.push(paint(390, Math.round((390 * cv.height) / cv.width), (g) => g.drawImage(cv, 0, 0, g.canvas.width, g.canvas.height))); };
  const { pack, box } = thing;
  if (box) { snap(2); box.tearWrap(); snap(0.35); snap(0.6); box.openLid(); snap(0.8); snap(2); }
  if (pack) {
    snap(0.75); snap(2); pack.debugTear(0.5); snap(0.05); pack.debugTear(1); snap(0.35); snap(2.2);
    for (let i = 0; i < 3; i += 1) { pack.debugTap(); stage.debugStep(4); }
    snap(0.1); pack.debugTap(); snap(1.4); snap(1.4); snap(1.5); pack.debugTap(); snap(2.5);
  }
  if (only) for (const i of only) await save(`${name}-${i}`, shots[i]!);
  const cols = 5, w = 390, h = shots[0]!.height;
  await save(name, paint(cols * (w + 6), Math.ceil(shots.length / cols) * (h + 6), (g) => shots.forEach((s, i) => g.drawImage(s, (i % cols) * (w + 6), Math.floor(i / cols) * (h + 6)))));
  return shots.length;
}

/** An ordinary rip at phone sharpness: the pack, the burst, then every card tilted a little, as you'd hold it. Big frames, for judging. */
export async function saveRip(name: string, stage: OpeningStage, pack: PackLike & { debugTilt(x: number, y: number): void }, W = 780) {
  const cv = stage.openingHost().dom as HTMLCanvasElement, H = Math.round((W * cv.height) / cv.width), S: HTMLCanvasElement[] = [];
  const snap = (s: number) => { stage.debugStep(s); S.push(paint(W, H, (g) => g.drawImage(cv, 0, 0, W, H))); };
  snap(2.5); pack.debugTear(0.55); snap(0.1); pack.debugTear(1); snap(0.1); snap(0.3); stage.debugStep(3);
  for (let i = 0; i < 4; i += 1) { pack.debugTap(); stage.debugStep(4); pack.debugTilt(0.3, -0.2); snap(0.05); }
  const out = paint(3 * (W + 4), 2 * (H + 4), (g) => S.forEach((s, i) => g.drawImage(s, (i % 3) * (W + 4), Math.floor(i / 3) * (H + 4))));
  const b = await new Promise<Blob | null>((r) => out.toBlob(r, "image/jpeg", 0.9)); if (b) await fetch(`/__save?name=${name}.jpg`, { method: "POST", body: b });
  return S.length;
}
