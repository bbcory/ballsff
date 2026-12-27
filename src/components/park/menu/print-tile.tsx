/**
 * A drawing or a pattern as a little flat piece of cloth, in the colors it would have on him: read at thumb size, and no picture of him has to be
 * taken for it. The drawings come from the same sheet his clothes are painted from (clothes/art.ts), three layers of color each.
 */
import { type CSSProperties, useEffect, useState } from "react";
import { ART_COLS, cellOf, CLOTH_FILE, TILE } from "@/components/park/clothes/art";

const CELL = 128;
const SIZE = 96;
let sheet: Promise<HTMLImageElement> | null = null;
const theSheet = () =>
  (sheet ??= (async () => {
    const im = new Image();
    im.src = `/rebuild-data/arcade/${CLOTH_FILE}`;
    await im.decode();
    return im;
  })().catch((e: unknown) => {
    sheet = null;
    throw e;
  }));
const rgb = (hex: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const mix = (a: readonly number[], b: readonly number[], k: number) => a.map((v, i) => v + (b[i]! - v) * k) as [number, number, number];
const light = (c: readonly number[]) => (c[0]! * 0.3 + c[1]! * 0.59 + c[2]! * 0.11) / 255;
const WHITE = [255, 255, 255];
/** The three colors of a drawing's layers, by the same rule as on him (wear.ts `printed`). */
function inks(id: string, a: string, b: string, c: string): [number, number, number][] {
  const [ca, cb, cc] = [rgb(a), rgb(b), rgb(c)];
  const how = TILE[id];
  if (!how) return [cc, b.toLowerCase() === c.toLowerCase() ? (light(cc) > 0.8 ? rgb("#8b92a3") : rgb("#f4f4f2")) : cb, rgb("#14161b")];
  return how.ink.map((x) => (x === "a-" ? (light(ca) > 0.2 ? mix(ca, [0, 0, 0], 0.42) : mix(ca, WHITE, 0.12)) : x === "m" ? mix(ca, cb, 0.45) : x === "p" ? mix(ca, WHITE, 0.78) : x === "p-" ? mix(ca, WHITE, 0.45) : x === "d" ? rgb("#1b1e26") : x === "c" ? cc : x === "a" ? ca : cb));
}
const done = new Map<string, string>();
async function draw(id: string, a: string, b: string, c: string): Promise<string> {
  const key = `${id}|${a}|${b}|${c}`;
  const had = done.get(key);
  if (had) return had;
  const im = await theSheet();
  const cell = cellOf(id);
  const cv = document.createElement("canvas");
  cv.width = cv.height = SIZE;
  const g = cv.getContext("2d", { willReadFrequently: true });
  if (!g || cell < 0) return "";
  g.imageSmoothingQuality = "high";
  // (A pattern has a rim of itself round it on the sheet.)
  const rim = TILE[id] ? 8 : 0;
  g.drawImage(im, (cell % ART_COLS) * CELL + rim, Math.floor(cell / ART_COLS) * CELL + rim, CELL - 2 * rim, CELL - 2 * rim, 0, 0, SIZE, SIZE);
  const px = g.getImageData(0, 0, SIZE, SIZE);
  const [base, ink] = [rgb(a), inks(id, a, b, c)];
  for (let i = 0; i < px.data.length; i += 4) {
    let col = base as readonly number[];
    for (let k = 0; k < 3; k++) {
      const t = Math.min(1, Math.max(0, (px.data[i + k]! / 255 - 0.38) / 0.24));
      if (t > 0) col = mix(col, ink[k]!, t * t * (3 - 2 * t));
    }
    for (let k = 0; k < 3; k++) px.data[i + k] = col[k]!;
    px.data[i + 3] = 255;
  }
  g.putImageData(px, 0, 0);
  const url = cv.toDataURL("image/webp", 0.9);
  cv.width = cv.height = 1;
  if (done.size > 400) done.clear();
  done.set(key, url);
  return url;
}
/** What the paint works out without a drawing, drawn the same way with plain CSS. `a` the cloth, `b` the trim, `c` the third color. */
const FORMS: Record<string, (a: string, b: string, c: string) => CSSProperties["background"]> = {
  plain: (a) => a,
  block: (a, b) => `linear-gradient(${b} 48%, ${a} 48%)`,
  stripes: (a, b) => `linear-gradient(${a} 36%, ${b} 36% 52%, ${a} 52% 60%, ${b} 60% 68%, ${a} 68%)`,
  slash: (a, b) => `linear-gradient(135deg, ${b} 50%, ${a} 50%)`,
  patches: (a, b) => `radial-gradient(ellipse 32% 24% at 26% 28%, ${b} 96%, transparent), radial-gradient(ellipse 26% 34% at 76% 44%, ${b} 96%, transparent), radial-gradient(ellipse 34% 20% at 40% 82%, ${b} 96%, transparent), ${a}`,
  fade: (a, b) => `linear-gradient(${b}, ${a})`,
  split: (a, b) => `linear-gradient(90deg, ${b} 50%, ${a} 50%)`,
  bars: (a, b) => `repeating-linear-gradient(${a} 0 25%, ${b} 25% 50%)`,
  twin: (a, b) => `linear-gradient(90deg, ${a} 34%, ${b} 34% 44%, ${a} 44% 56%, ${b} 56% 66%, ${a} 66%)`,
  band: (a, b) => `linear-gradient(90deg, ${a} 30%, ${b} 30% 70%, ${a} 70%)`,
  knee: (a, b) => `linear-gradient(${a} 34%, ${b} 34% 66%, ${a} 66%)`,
  front: (a, b) => `linear-gradient(90deg, ${a} 50%, ${b} 50%)`,
  toe: (a, _b, c) => `linear-gradient(90deg, ${a} 66%, ${c} 66%)`,
  heel: (a, _b, c) => `linear-gradient(90deg, ${c} 34%, ${a} 34%)`,
  half: (a, _b, c) => `linear-gradient(135deg, ${c} 50%, ${a} 50%)`,
  dip: (a, _b, c) => `linear-gradient(${a} 58%, ${c} 58%)`,
};
/** His number in one of its styles: the same shape cut from two colors. */
const NUMBER: Record<string, (b: string, c: string) => string> = {
  solid: (b) => `linear-gradient(${b}, ${b})`,
  fade: (b, c) => `linear-gradient(${b} 25%, ${c} 80%)`,
  half: (b, c) => `linear-gradient(${b} 50%, ${c} 50%)`,
  bars: (b, c) => `repeating-linear-gradient(${b} 0 12%, ${c} 12% 24%)`,
  slant: (b, c) => `linear-gradient(135deg, ${b} 50%, ${c} 50%)`,
};
/** The second color of a number before one is picked: as on him. */
const other = (b: string, c: string) => (b.toLowerCase() !== c.toLowerCase() ? c : light(rgb(b)) > 0.8 ? "#8b92a3" : "#f4f4f2");
export function PrintTile({ id, a, b, c, num }: { id: string; a: string; b: string; c: string; num: string }) {
  const style = id.startsWith("num-") ? NUMBER[id.slice(4)] : undefined;
  const form = FORMS[id];
  const flat = !style && !form;
  const [pic, setPic] = useState(() => done.get(`${id}|${a}|${b}|${c}`) ?? "");
  useEffect(() => {
    if (!flat) return;
    let gone = false;
    draw(id, a, b, c).then(
      (p) => !gone && setPic(p),
      () => undefined,
    );
    return () => void (gone = true);
  }, [flat, id, a, b, c]);
  if (style)
    return (
      <span className="grid h-full w-full place-items-center" style={{ background: a }}>
        <b className="bg-clip-text font-display text-[1.9rem] font-normal leading-none text-transparent" style={{ backgroundImage: style(b, other(b, c)) }}>
          {num}
        </b>
      </span>
    );
  if (form)
    return (
      <span className="grid h-full w-full place-items-center" style={{ background: form(a, b, c) }}>
        {id === "plain" && <i className="h-[2px] w-1/2 -rotate-45 rounded-full bg-foreground/45" aria-hidden />}
      </span>
    );
  return pic ? <img src={pic} alt="" className="h-full w-full object-cover" draggable={false} /> : <span className="h-full w-full" style={{ background: a }} />;
}
