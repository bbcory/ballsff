/**
 * The shape of a face, as sliders from −1 to 1 around the modelled head. Each one moves a small, soft area of the head's
 * surface; the eyes, brows and lips are painted on that surface, so they move with it. Distances are in body heights.
 * Pure, and nothing here is read by a game.
 */
export const FACE_SLIDERS = [
  { k: "jaw", name: "Jaw", lo: "Narrow", hi: "Wide" },
  { k: "chin", name: "Chin", lo: "Short", hi: "Long" },
  { k: "cheeks", name: "Cheeks", lo: "Hollow", hi: "Full" },
  { k: "nose", name: "Nose width", lo: "Narrow", hi: "Wide" },
  { k: "bridge", name: "Nose size", lo: "Small", hi: "Big" },
  { k: "brow", name: "Brow", lo: "Flat", hi: "Heavy" },
  { k: "eyes", name: "Eye size", lo: "Small", hi: "Big" },
  { k: "gap", name: "Eye spacing", lo: "Close", hi: "Wide" },
  { k: "mouth", name: "Mouth", lo: "Small", hi: "Wide" },
  { k: "lips", name: "Lips", lo: "Thin", hi: "Full" },
  { k: "ears", name: "Ears", lo: "Flat", hi: "Out" },
] as const;

const bump = (v: number, at: number, wide: number) => Math.exp(-(((v - at) / wide) ** 2));
const ease = (v: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Moves one point of the ordinary head. Writes into `out` and leaves everything behind the ears alone. */
export function shapeFace(f: Record<string, number>, x: number, y: number, z: number, out: number[]): void {
  const v = (k: string) => Math.max(-1, Math.min(1, f[k] ?? 0));
  const front = ease(z, 0.02, 0.05);
  const side = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  let [nx, ny, nz] = [x, y, z];
  nx *= 1 + 0.17 * v("jaw") * bump(y, 0.886, 0.016) * ease(z, 0, 0.03);
  ny -= 0.0085 * v("chin") * bump(y, 0.873, 0.011) * front;
  nz += 0.003 * v("chin") * bump(y, 0.876, 0.009) * front;
  nx *= 1 + 0.12 * v("cheeks") * bump(y, 0.911, 0.012) * ease(z, 0.005, 0.03);
  nx *= 1 + 0.5 * v("nose") * bump(y, 0.911, 0.009) * bump(x, 0, 0.012) * ease(z, 0.062, 0.072);
  nz += 0.0085 * v("bridge") * bump(y, 0.917, 0.011) * bump(x, 0, 0.0085) * front;
  nz += 0.0055 * v("brow") * bump(y, 0.95, 0.007) * front;
  const eye = bump(ax, 0.0165, 0.0105) * bump(y, 0.935, 0.012) * front;
  ny += (y - 0.935) * 0.5 * v("eyes") * eye;
  nx += side * (ax - 0.0165) * 0.22 * v("eyes") * eye;
  nx += side * 0.0036 * v("gap") * eye;
  nx *= 1 + 0.26 * v("mouth") * bump(y, 0.891, 0.0065) * bump(x, 0, 0.022) * front;
  const lip = bump(y, 0.891, 0.0065) * bump(x, 0, 0.013) * front;
  nz += 0.0034 * v("lips") * lip;
  ny += (y - 0.891) * 0.5 * v("lips") * lip;
  nx += side * 0.0075 * v("ears") * ease(ax, 0.037, 0.043) * bump(y, 0.927, 0.016) * (1 - ease(z, 0.02, 0.035));
  out[0] = nx;
  out[1] = ny;
  out[2] = nz;
}
