/**
 * The back every card shows until it's turned (Cards 4): black lacquer, a gold or silver
 * edge, and the stage's nested diamonds in the set's colour. It never gives away who's on the front.
 */
import { mix, teamHex, vivid } from "./looks";

type Ctx = CanvasRenderingContext2D;
const W = 1000, H = 1400, CX = 500, CY = 700;
export function drawBack4(g: Ctx, setName: string, setColor: string) {
  const c = vivid(teamHex(setColor, "#ff7a1a")), hot = mix(c, "#ffffff", 0.6), D = "'Bebas Neue', Impact, sans-serif";
  const spacing = (v: string) => { (g as unknown as { letterSpacing: string }).letterSpacing = v; };
  const gem = (r: number) => { g.beginPath(); g.moveTo(CX, CY - r * 1.22); g.lineTo(CX + r, CY); g.lineTo(CX, CY + r * 1.22); g.lineTo(CX - r, CY); g.closePath(); };
  g.save();
  g.fillStyle = "#07070a"; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(CX, CY, 40, CX, CY, 820); glow.addColorStop(0, mix(c, "#07070a", 0.45)); glow.addColorStop(0.35, mix(c, "#07070a", 0.78)); glow.addColorStop(1, "#050507"); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  // panels between the lights, each a little darker than the last
  for (const r of [1040, 860, 690, 530, 380]) { gem(r); const p = g.createLinearGradient(0, CY - r, 0, CY + r); p.addColorStop(0, "rgba(255,255,255,0.055)"); p.addColorStop(0.5, "rgba(0,0,0,0.10)"); p.addColorStop(1, "rgba(0,0,0,0.38)"); g.fillStyle = p; g.fill(); }
  // tubes of light: a wide soft halo, the colour, a white-hot core
  g.globalCompositeOperation = "lighter"; g.lineJoin = "miter";
  [860, 690, 530, 380].forEach((r, i) => { const k = 1 - i * 0.06; for (const [w, a, col] of [[46, 0.05, c], [26, 0.10, c], [13, 0.30, c], [6, 0.95, c], [2.4, 0.95, hot]] as const) { gem(r); g.strokeStyle = col; g.globalAlpha = a * k; g.lineWidth = w; g.stroke(); } });
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  // the stone in the middle, cut into facets
  const R = 236, ry = R * 1.22, pts: Array<[number, number]> = [[CX, CY - ry], [CX + R, CY], [CX, CY + ry], [CX - R, CY]], inner = pts.map(([x, y]) => [CX + (x - CX) * 0.62, CY + (y - CY) * 0.62] as [number, number]);
  const tone = ["#f4f6fb", "#8f97a6", "#3b3f49", "#c3c9d4"];
  pts.forEach((p, i) => { const q = pts[(i + 1) % 4]!, a = inner[i]!, b = inner[(i + 1) % 4]!; const s = g.createLinearGradient(p[0], p[1], q[0], q[1]); s.addColorStop(0, tone[i]!); s.addColorStop(1, mix(tone[i]!, "#101218", 0.45)); g.fillStyle = s; g.beginPath(); g.moveTo(...p); g.lineTo(...q); g.lineTo(...b); g.lineTo(...a); g.closePath(); g.fill(); });
  gem(R * 0.62); const face = g.createLinearGradient(CX - 120, CY - 180, CX + 110, CY + 180); face.addColorStop(0, "#1a1b21"); face.addColorStop(0.5, "#08080b"); face.addColorStop(1, "#15161b"); g.fillStyle = face; g.fill();
  const ink = g.createLinearGradient(0, CY - 70, 0, CY + 70); ink.addColorStop(0, "#ffffff"); ink.addColorStop(0.48, "#b9c0cc"); ink.addColorStop(0.52, "#6d7482"); ink.addColorStop(1, "#eef1f6");
  g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = ink; g.font = `172px ${D}`; spacing("0em"); g.fillText("BB", CX, CY + 10);
  // edge and lettering
  const m = g.createLinearGradient(0, 0, W, H); for (const [k, v] of [[0, "#fafbfd"], [0.2, "#7d8492"], [0.42, "#e9ecf2"], [0.6, "#5d6370"], [0.8, "#d5dae3"], [1, "#868d9b"]] as const) m.addColorStop(k, v);
  g.strokeStyle = m; g.lineWidth = 20; g.beginPath(); g.roundRect(10, 10, W - 20, H - 20, 38); g.stroke(); g.lineWidth = 3; g.beginPath(); g.roundRect(44, 44, W - 88, H - 88, 22); g.stroke();
  g.fillStyle = "#e6e9f0"; g.font = `60px ${D}`; spacing("0.34em"); g.fillText("BB SPORTS", CX + 10, 118); g.fillStyle = hot; g.fillText(setName.toUpperCase(), CX + 10, H - 112);
  g.restore();
}
