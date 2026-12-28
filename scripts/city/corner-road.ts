/**
 * City · Coral Street's road, as the Cage's floor is done: a few big painted things one reads from across the street, on warm
 * dark asphalt. Painted in feet (x across, z along; up the sheet is the way one walks), under the years' wear.
 */
type C2 = CanvasRenderingContext2D;

/** The asphalt: warm and dark, the darkest big thing in the picture. */
export const ASPHALT = "#3b3533";
const CREAM = "rgba(243,230,204,0.9)";
const TEAL = "#1f6f6b";
const CORAL = "#c4604a";
const AMBER = "#d9a23c";

/** A painted ball in its ring, as at the middle of a court. */
export function middle(c: C2, x: number, z: number, r: number) {
  const disc = (k: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, z, r * k, r * k * 1.15, 0, 0, 7);
    c.fill();
  };
  disc(1, CREAM);
  disc(0.91, TEAL);
  disc(0.62, CREAM);
  disc(0.55, CORAL);
  // (The ball's seams.)
  const k = r * 0.55;
  c.strokeStyle = "#3a201c";
  c.lineWidth = r * 0.045;
  c.beginPath();
  c.moveTo(x - k, z);
  c.lineTo(x + k, z);
  c.moveTo(x, z - k * 1.15);
  c.lineTo(x, z + k * 1.15);
  c.stroke();
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(x + s * k * 0.7, z - k * 0.82);
    c.quadraticCurveTo(x + s * k * 0.15, z, x + s * k * 0.7, z + k * 0.82);
    c.stroke();
  }
}

/** A word laid on the road, drawn long so that it reads at a slant. */
export function word(c: C2, text: string, x: number, z: number, wide: number, long: number) {
  c.save();
  c.font = "900 10px 'Arial Black', Arial, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.translate(x, z);
  c.scale(wide / c.measureText(text).width, long / 7.2);
  c.lineJoin = "round";
  c.lineWidth = 1.1;
  c.strokeStyle = TEAL;
  c.strokeText(text, 0, 0);
  c.fillStyle = CREAM;
  c.fillText(text, 0, 0);
  c.restore();
}

/** Arrows of colour across the road before a crossing: three, one behind the other. */
export function chevrons(c: C2, z: number) {
  [CORAL, AMBER, CREAM].forEach((fill, i) => {
    const at = z + i * 2.6;
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(-9, at + 3.4);
    c.lineTo(0, at);
    c.lineTo(9, at + 3.4);
    c.lineTo(9, at + 4.9);
    c.lineTo(0, at + 1.5);
    c.lineTo(-9, at + 4.9);
    c.closePath();
    c.fill();
  });
}

/** A painted football in its ring, for the football side. */
export function pigskin(c: C2, x: number, z: number, r: number) {
  const disc = (k: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, z, r * k, r * k * 1.15, 0, 0, 7);
    c.fill();
  };
  disc(1, CREAM);
  disc(0.91, "#27466f");
  c.fillStyle = CORAL;
  c.beginPath();
  c.moveTo(x, z - r * 0.82);
  c.quadraticCurveTo(x + r * 0.86, z, x, z + r * 0.82);
  c.quadraticCurveTo(x - r * 0.86, z, x, z - r * 0.82);
  c.fill();
  c.fillStyle = CREAM;
  c.fillRect(x - r * 0.04, z - r * 0.3, r * 0.08, r * 0.6);
  for (let i = -2; i <= 2; i++) c.fillRect(x - r * 0.16, z + i * r * 0.13 - r * 0.03, r * 0.32, r * 0.06);
}

export function roadArt(c: C2, roll: () => number) {
  middle(c, 0, -32, 8.6);
  word(c, "CORAL ST", 0, -16, 19, 8.5);
  chevrons(c, -60);
  middle(c, 0, -134, 8.6);
  // (Worn where the wheels and feet go: flecks of the road come through the paint.)
  c.fillStyle = "rgba(59,53,51,0.55)";
  for (const [z0, d] of [[-43, 22], [-61, 12], [-145, 22]] as const)
    for (let i = 0; i < d * 9; i++) c.fillRect(-10 + roll() * 20, z0 + roll() * d, 0.15 + roll() * 0.5, 0.15 + roll() * 0.7);
}
