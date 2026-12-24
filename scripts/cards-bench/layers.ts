// White-on-black shapes at twice card size (2000x2800), for Blender to trace into solid metal.
import { drawSkyline, skylineFor } from "@/lib/skylines";
import { save } from "./capture";

type Ctx = CanvasRenderingContext2D;
const S = 2, W = 1000, H = 1400;
function shape(name: string, fn: (g: Ctx) => void) {
  const c = document.createElement("canvas"); c.width = W * S; c.height = H * S;
  const g = c.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, c.width, c.height); g.scale(S, S); g.fillStyle = g.strokeStyle = "#fff";
  fn(g); return save(name, c);
}
function text(g: Ctx, t: string, x: number, y: number, font: string, sp = "0em", align: CanvasTextAlign = "left") {
  (g as unknown as { letterSpacing: string }).letterSpacing = sp; g.font = font; g.textAlign = align; g.fillText(t, x, y);
}
export interface LayerCard { id: string; team: string; first: string; last: string; jersey: string; set: string; finish: string; line: string; run: string; stats: Array<[string, string]> }
/** Right edge of stat i, counted from the right: wide numbers push the rest along. */
const statX = (c: LayerCard, i: number) => 916 - c.stats.slice(0, i).reduce((x, [v]) => x + Math.max(44, v.length * 33) + 34, 0);
/** The new layout: number and skyline fill the window, the name plate sits on the frame below. */
export async function saveLayers(c: LayerCard) {
  const n = (k: string) => `ly-${c.id}-${k}`;
  await Promise.all([
    shape(n("num"), (g) => { let s = 760; do { s -= 10; g.font = `${s}px 'Bebas Neue'`; } while (g.measureText(c.jersey).width > 760); text(g, c.jersey, W / 2, 800, `${s}px 'Bebas Neue'`, "0em", "center"); }),
    shape(n("sky"), (g) => { drawSkyline(g, skylineFor("nfl", c.team), 0, 1010, W, 0.86, "#fff"); }),
    shape(n("last"), (g) => { let s = 190; do { s -= 4; g.font = `${s}px 'Bebas Neue'`; } while (g.measureText(c.last).width > 500); text(g, c.last, 84, 1262, `${s}px 'Bebas Neue'`, "0.01em"); }),
    shape(n("small"), (g) => {
      text(g, c.first, 86, 1096, "700 36px 'Barlow Condensed'", "0.32em");
      text(g, c.set, 84, 104, "700 34px 'Barlow Condensed'", "0.26em");
      text(g, c.finish, 916, 104, "700 34px 'Barlow Condensed'", "0.26em", "right");
      text(g, c.line, W / 2, 1344, "600 26px 'Barlow Condensed'", "0.2em", "center");
      text(g, c.run, 916, 1096, "600 30px 'JetBrains Mono'", "0em", "right");
      c.stats.forEach(([, l], i) => text(g, l, statX(c, i), 1262, "600 22px 'Barlow Condensed'", "0.08em", "right"));
    }),
    shape(n("stats"), (g) => c.stats.forEach(([v], i) => text(g, v, statX(c, i), 1226, "78px 'Bebas Neue'", "0em", "right"))),
    shape(n("mat"), (g) => text(g, "BB SPORTS", W / 2, 760, "210px 'Bebas Neue'", "0.12em", "center")),
    shape(n("bb"), (g) => { g.beginPath(); g.moveTo(500, 56); g.lineTo(552, 98); g.lineTo(500, 140); g.lineTo(448, 98); g.closePath(); g.fill(); g.fillStyle = "#000"; text(g, "BB", W / 2, 111, "36px 'Bebas Neue'", "0em", "center"); }),
  ]);
}
