/**
 * Browser-only: draws a Games result as a 1080×1350 (4:5) image in the game's
 * own colors. Fixed colors and no outside images, so the export never goes
 * black or loses pieces (see the canvas export rules in CLAUDE.md).
 */
import type { GameKey } from "./sports";

const COLORS: Record<GameKey, [string, string]> = {
  perfect: ["#ff9a3d", "#ff5a4a"],
  builder: ["#4fd6f0", "#6b6cff"],
  duel: ["#ff4d5e", "#4a8dff"],
  mystery: ["#f2c95c", "#a8742a"],
  grid: ["#41e2cf", "#b469ff"],
  path: ["#7fe36a", "#4fa8ff"],
  chain: ["#dfe6f5", "#ff5a4a"],
  higher: ["#ff4d5e", "#4a8dff"],
  match: ["#e6f05a", "#ff4fcf"],
  rank: ["#a77bff", "#4ff0b0"],
};

export interface ShareCardInput {
  game: GameKey;
  kicker: string;
  title: string;
  headline: string;
  sub: string;
  lines: Array<{ left: string; right?: string }>;
  footer?: string;
  /** Optional 3×3 squares for Grid ("good" / "miss" / "empty"). */
  grid?: Array<"good" | "miss" | "empty">;
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  let t = text;
  while (t.length > 1 && ctx.measureText(t).width > max) t = t.slice(0, -2);
  return t === text ? t : `${t}…`;
}

export async function renderShareCard(input: ShareCardInput): Promise<Blob> {
  await document.fonts.ready.catch(() => undefined);
  const W = 1080;
  const H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Image generation is unavailable");
  const [a, b] = COLORS[input.game];
  // Background.
  ctx.fillStyle = "#120d1f";
  ctx.fillRect(0, 0, W, H);
  const g1 = ctx.createRadialGradient(W / 2, -100, 60, W / 2, -100, 1100);
  g1.addColorStop(0, a);
  g1.addColorStop(1, "rgba(18,13,31,0)");
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(W, H + 80, 40, W, H + 80, 900);
  g2.addColorStop(0, b);
  g2.addColorStop(1, "rgba(18,13,31,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  // Dot texture.
  ctx.fillStyle = "rgba(255,255,255,0.05)";
  for (let y = 0; y < H; y += 14) for (let x = (y / 14) % 2 ? 7 : 0; x < W; x += 14) ctx.fillRect(x, y, 2, 2);
  // Brand.
  ctx.fillStyle = a;
  ctx.fillRect(80, 90, 10, 64);
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 64px 'Bebas Neue', sans-serif";
  ctx.fillText("BB SPORTS GAMES", 110, 150);
  ctx.fillStyle = "rgba(255,255,255,0.65)";
  ctx.font = "700 30px 'Barlow', sans-serif";
  ctx.fillText(fit(ctx, input.kicker.toUpperCase(), W - 190), 82, 206);
  // Title + headline.
  ctx.fillStyle = "#ffffff";
  ctx.font = "italic 700 92px 'Bebas Neue', sans-serif";
  ctx.fillText(fit(ctx, input.title.toUpperCase(), W - 160), 80, 330);
  const hg = ctx.createLinearGradient(0, 360, 0, 560);
  hg.addColorStop(0, "#ffffff");
  hg.addColorStop(0.55, a);
  hg.addColorStop(1, b);
  ctx.fillStyle = hg;
  ctx.font = "italic 700 230px 'Bebas Neue', sans-serif";
  ctx.fillText(fit(ctx, input.headline, W - 160), 74, 560);
  ctx.fillStyle = "rgba(255,255,255,0.8)";
  ctx.font = "600 38px 'Barlow', sans-serif";
  ctx.fillText(fit(ctx, input.sub, W - 160), 82, 625);
  let y = 690;
  if (input.grid) {
    const size = 120;
    input.grid.forEach((s, i) => {
      const x = 80 + (i % 3) * (size + 16);
      const yy = y + Math.floor(i / 3) * (size + 16);
      ctx.fillStyle = s === "good" ? "#3fdc8a" : s === "miss" ? "#ff5a4a" : "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(x, yy, size, size, 18);
      ctx.fill();
    });
    y += 3 * 136 + 20;
  }
  // Lines.
  for (const line of input.lines.slice(0, input.grid ? 3 : 9)) {
    ctx.fillStyle = "rgba(255,255,255,0.07)";
    ctx.beginPath();
    ctx.roundRect(70, y - 46, W - 140, 64, 16);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.font = "600 34px 'Barlow', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(fit(ctx, line.left, W - 420), 96, y);
    if (line.right) {
      ctx.textAlign = "right";
      ctx.fillStyle = a;
      ctx.font = "700 40px 'Bebas Neue', sans-serif";
      ctx.fillText(fit(ctx, line.right, 300), W - 96, y);
      ctx.textAlign = "left";
    }
    y += 76;
  }
  ctx.textAlign = "center";
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.font = "600 30px 'Barlow', sans-serif";
  ctx.fillText(input.footer ?? "Play it free at bbsports.app/games", W / 2, H - 70);
  return await new Promise<Blob>((res, rej) => c.toBlob((bl) => (bl ? res(bl) : rej(new Error("Could not create image"))), "image/png"));
}
