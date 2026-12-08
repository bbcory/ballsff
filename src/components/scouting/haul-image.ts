/**
 * Share image for a mock draft haul (Scouting hub). Drawn on a canvas with FIXED colors and no
 * photos: canvas exports that read theme colors come out black, and remote photos taint the
 * canvas unless they are CORS-safe, so this card is text and shapes only.
 */
export interface HaulCard { league: string; year: number | null; grade: string | null; ratio: number | null; picks: { label: string; name: string; pos: string; school: string; rank: number }[] }

const GOLD = "#d9b25f", INK = "#0e0f12", PANEL = "#17191e", LINE = "#2a2d35", TEXT = "#f3f1ea", MUTED = "#9a9aa2";

export function drawHaul(card: HaulCard): HTMLCanvasElement {
  const W = 1080, rows = Math.min(card.picks.length, 8), H = 560 + rows * 118 + 120;
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d")!;
  g.fillStyle = INK; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.8, -80, 0, W * 0.8, -80, 760);
  glow.addColorStop(0, "rgba(217,178,95,0.28)"); glow.addColorStop(1, "rgba(217,178,95,0)");
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  g.fillStyle = GOLD; g.fillRect(0, 0, W, 10);

  const fit = (text: string, max: number, font: (px: number) => string, px: number) => { let s = px; g.font = font(s); while (g.measureText(text).width > max && s > 22) { s -= 2; g.font = font(s); } };
  const bold = (px: number) => `800 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  const reg = (px: number) => `500 ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

  g.textBaseline = "alphabetic"; g.textAlign = "left";
  g.fillStyle = GOLD; g.font = bold(30); g.fillText("ROOKIE MOCK DRAFT", 64, 110);
  g.fillStyle = TEXT; fit(card.league.toUpperCase(), W - 128, bold, 76); g.fillText(card.league.toUpperCase(), 64, 200);
  g.fillStyle = MUTED; g.font = reg(34); g.fillText(card.year ? `${card.year} rookie class` : "Rookie class", 64, 256);

  // Grade block
  g.fillStyle = PANEL; g.strokeStyle = GOLD; g.lineWidth = 3;
  round(g, 64, 310, W - 128, 190, 28); g.fill(); g.stroke();
  g.fillStyle = GOLD; g.font = bold(130); g.textAlign = "center"; g.fillText(card.grade ?? "–", 200, 452);
  g.textAlign = "left"; g.fillStyle = TEXT; g.font = bold(46); g.fillText("MY HAUL", 340, 392);
  g.fillStyle = MUTED; g.font = reg(32);
  g.fillText(card.ratio != null ? `${Math.round(card.ratio * 100)}% of what these picks usually return` : `${card.picks.length} picks`, 340, 446);

  let y = 560;
  for (const p of card.picks.slice(0, 8)) {
    g.fillStyle = PANEL; round(g, 64, y, W - 128, 100, 22); g.fill();
    g.strokeStyle = LINE; g.lineWidth = 2; round(g, 64, y, W - 128, 100, 22); g.stroke();
    g.fillStyle = GOLD; g.font = bold(46); g.textAlign = "left"; g.fillText(p.label, 92, y + 66);
    g.fillStyle = TEXT; fit(p.name, 520, bold, 42); g.fillText(p.name, 250, y + 50);
    g.fillStyle = MUTED; g.font = reg(28); g.fillText(`${p.pos} · ${p.school}`.slice(0, 40), 250, y + 84);
    g.textAlign = "right"; g.fillStyle = TEXT; g.font = bold(34); g.fillText(`#${p.rank}`, W - 92, y + 52);
    g.fillStyle = MUTED; g.font = reg(22); g.fillText("LEAGUE RANK", W - 92, y + 82);
    y += 118;
  }
  g.textAlign = "left"; g.fillStyle = MUTED; g.font = reg(28); g.fillText("Made in BB Sports · bbsports.app", 64, H - 52);
  return c;
}

function round(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

/** Share the image where the phone allows it, save it where it doesn't. Returns what happened. */
export async function shareHaul(card: HaulCard, fallbackText: string): Promise<"shared" | "saved" | "text" | "closed"> {
  const canvas = drawHaul(card);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
  if (blob) {
    const file = new File([blob], "rookie-mock.png", { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], text: fallbackText.split("\n")[0] ?? "" }); return "shared"; }
    } catch (e) { if ((e as { name?: string })?.name === "AbortError") return "closed"; }
    try {
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "rookie-mock.png"; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30_000);
      return "saved";
    } catch { /* fall through to text */ }
  }
  try { if (navigator.share) { await navigator.share({ text: fallbackText }); return "text"; } await navigator.clipboard.writeText(fallbackText); return "text"; } catch { return "closed"; }
}
