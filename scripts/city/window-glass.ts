/**
 * City · what makes a painted shop window read as a window and not a flat board: the room goes dark toward its ceiling and sides, a
 * ledge stands in front with its shadow, and the glass carries a broad streak of sky. Painted over the window's own picture, so no
 * new picture, draw or triangle. Large on purpose: it has to be seen on a phone.
 */
type C2 = CanvasRenderingContext2D;

/** `ledge`: the color of the shelf in front (none where the window has its own). */
export function glassed(c: C2, x: number, y: number, w: number, h: number, ledge?: string): void {
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  // Back into the room: dark under the ceiling and in from both sides.
  const fade = (x0: number, y0: number, x1: number, y1: number, deep: number) => {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, `rgba(18,14,28,${deep})`);
    g.addColorStop(1, "rgba(18,14,28,0)");
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
  };
  fade(0, y, 0, y + h * 0.45, 0.62);
  fade(x, 0, x + w * 0.22, 0, 0.45);
  fade(x + w, 0, x + w * 0.78, 0, 0.3);
  if (ledge) {
    const top = y + h - h * 0.11;
    c.fillStyle = "rgba(18,14,28,0.35)";
    c.fillRect(x, top - h * 0.05, w, h * 0.05);
    c.fillStyle = ledge;
    c.fillRect(x, top, w, h);
    c.fillStyle = "rgba(255,255,255,0.45)";
    c.fillRect(x, top, w, Math.max(2, h * 0.015));
  }
  // The sky in the glass: one broad streak and a thin one beside it.
  const streak = (at: number, wide: number, ink: string) => {
    const lean = h * 0.55;
    c.fillStyle = ink;
    c.beginPath();
    c.moveTo(x + at + lean, y);
    c.lineTo(x + at + lean + wide, y);
    c.lineTo(x + at + wide, y + h);
    c.lineTo(x + at, y + h);
    c.fill();
  };
  streak(w * 0.08 - h * 0.2, w * 0.2, "rgba(176,216,255,0.3)");
  streak(w * 0.36 - h * 0.2, w * 0.06, "rgba(214,236,255,0.28)");
  c.restore();
}
