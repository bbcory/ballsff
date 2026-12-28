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

// ── what years of use leave on a road, big enough to be seen on a phone (every street: the road runs along z, `half` to each kerb) ──
/**
 * Where it was dug up and laid again: a few big squares of new tar, darker than the old road and never lighter, hard at the
 * edge with a thin sealed seam, the corners not quite true. `start` is where one arrives: the first three lie just before it.
 * UNDER the street's paint.
 */
export function roadPatches(c: C2, roll: () => number, half: number, start = 14) {
  const lay = (x0: number, x1: number, z0: number, z1: number) => {
    const off = () => roll() * 0.9 - 0.45;
    c.beginPath();
    c.moveTo(x0 + off(), z0 + off());
    c.lineTo(x1 + off(), z0 + off());
    c.lineTo(x1 + off(), z1 + off());
    c.lineTo(x0 + off(), z1 + off());
    c.closePath();
    c.fill();
    c.stroke();
  };
  c.fillStyle = "rgba(9,9,12,0.86)";
  c.strokeStyle = "#050507";
  c.lineWidth = 0.34;
  lay(-7.5, -1.2, start - 13, start - 4);
  lay(1.4, 8.8, start - 29, start - 20);
  lay(-1.8, 5.4, start + 3, start + 9);
  // The few big calm things behind him, in the lower half of an upright picture: an iron cover, and the crown of a palm's
  // shadow thrown in from a tree the picture doesn't show.
  const disc = (r: number, fill: string) => {
    c.fillStyle = fill;
    c.beginPath();
    c.arc(3.4, start + 5.5, r, 0, 7);
    c.fill();
  };
  disc(2.1, "#0b0a0c");
  disc(1.75, "#5a534b");
  disc(1.45, "#242024");
  c.fillStyle = "#4a443e";
  for (let i = -2; i <= 2; i++) c.fillRect(2.4, start + 5.5 + i * 0.45 - 0.09, 2, 0.18);
  c.save();
  c.translate(-5.5, start + 1);
  c.fillStyle = "rgba(8,8,14,0.5)";
  for (let i = 0; i < 9; i++) {
    c.save();
    c.rotate((i / 9) * Math.PI * 2 + 0.3);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(3.6, -2.1, 7.4, 0.5);
    for (let k = 5; k >= 1; k--) c.lineTo(k * 1.25 + 0.2, k % 2 ? 0.45 : 1.25);
    c.closePath();
    c.fill();
    c.restore();
  }
  c.restore();
  for (let z = start - 80; z > -200; z -= 44) {
    const w = 5 + roll() * 3, x = -half + 3 + roll() * (2 * half - 6 - w);
    lay(x, x + w, z, z + 7 + roll() * 4);
  }
}
/** The darker tracks of the wheels, grit along both kerbs, oil where things park. OVER the street's paint, so that wears too. */
export function roadWear(c: C2, roll: () => number, half: number, z0 = -230, z1 = 50) {
  for (const [x, dark] of [[-8.6, 0.6], [-3.4, 0.8], [3.4, 0.8], [8.6, 0.6]] as const) {
    const band = c.createLinearGradient(x - 1.4, 0, x + 1.4, 0);
    band.addColorStop(0, "rgba(14,13,16,0)");
    band.addColorStop(0.25, `rgba(12,11,15,${dark})`);
    band.addColorStop(0.75, `rgba(12,11,15,${dark})`);
    band.addColorStop(1, "rgba(14,13,16,0)");
    c.fillStyle = band;
    c.fillRect(x - 1.4, z0, 2.8, z1 - z0);
  }
  // The middle of the road, where he walks: what drips out of engines, a line down each lane, and cracks poured shut across.
  for (let z = z1 - 8; z > z0; z -= 7) {
    c.fillStyle = "rgba(10,9,12,0.5)";
    for (const x of [-6, 6]) {
      c.beginPath();
      c.ellipse(x + roll() * 1.4 - 0.7, z + roll() * 5, 0.35 + roll() * 0.7, 0.6 + roll() * 1.6, 0, 0, 7);
      c.fill();
    }
  }
  c.strokeStyle = "rgba(8,8,10,0.8)";
  c.lineWidth = 0.3;
  for (let z = z1 - 14; z > z0; z -= 19) {
    let [x, at] = [-half + 1, z + roll() * 6];
    c.beginPath();
    c.moveTo(x, at);
    while (x < half - 1) c.lineTo((x += 1.5 + roll() * 3), (at += roll() * 2.4 - 1.2));
    c.stroke();
  }
  for (const side of [-1, 1]) {
    const kerb = side * half, grit = c.createLinearGradient(kerb, 0, kerb - side * 2.4, 0);
    grit.addColorStop(0, "rgba(22,19,16,0.66)");
    grit.addColorStop(0.6, "rgba(40,34,28,0.4)");
    grit.addColorStop(1, "rgba(40,34,28,0)");
    c.fillStyle = grit;
    c.fillRect(Math.min(kerb, kerb - side * 2.4), z0, 2.4, z1 - z0);
    for (let i = 0; i < 420; i++) {
      c.fillStyle = roll() < 0.3 ? "rgba(206,188,150,0.6)" : "rgba(14,12,10,0.55)";
      c.fillRect(kerb - side * (0.3 + roll() * roll() * 2.6), z0 + roll() * (z1 - z0), 0.25 + roll() * 0.3, 0.3 + roll() * 0.6);
    }
    for (let z = z1 - 20; z > z0; z -= 23) {
      c.fillStyle = "rgba(12,11,14,0.4)";
      for (let i = 0; i < 4; i++) {
        c.beginPath();
        c.ellipse(kerb - side * (3.4 + roll()), z + roll() * 4, 0.3 + roll() * 0.8, 0.4 + roll() * 1.3, roll(), 0, 7);
        c.fill();
      }
    }
  }
}
/** Leaves blown into drifts behind where one arrives (`z`): the lower half of an upright picture, kept quiet. */
export function leaves(c: C2, roll: () => number, z: number) {
  for (const [x, at, n] of [[-7.5, z + 4, 26], [6.5, z + 9, 22], [-2, z + 13, 16], [8, z - 3, 14]] as const)
    for (let i = 0; i < n; i++) {
      c.fillStyle = ["rgba(196,142,52,0.85)", "rgba(148,96,44,0.85)", "rgba(112,126,64,0.8)"][i % 3]!;
      c.beginPath();
      c.ellipse(x + (roll() - 0.5) * 4.5 * roll(), at + (roll() - 0.5) * 6 * roll(), 0.2 + roll() * 0.16, 0.42 + roll() * 0.3, roll() * 3, 0, 7);
      c.fill();
    }
}
/** A pavement's dirt: a dark line where the walls meet it (the side away from the road). */
export function walkWear(c: C2, s: { x0: number; x1: number; z0: number; z1: number }) {
  if (s.x1 - s.x0 < 5) return;
  const out = s.x0 + s.x1 < 0 ? s.x0 : s.x1, inward = out === s.x0 ? 1 : -1;
  const dirt = c.createLinearGradient(out, 0, out + inward * 4.2, 0);
  dirt.addColorStop(0, "rgba(40,29,20,0.82)");
  dirt.addColorStop(0.45, "rgba(44,33,23,0.45)");
  dirt.addColorStop(1, "rgba(48,36,26,0)");
  c.fillStyle = dirt;
  c.fillRect(Math.min(out, out + inward * 4.2), s.z0, 4.2, s.z1 - s.z0);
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
