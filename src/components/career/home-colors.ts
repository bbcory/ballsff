/** The home's room is his team's color, kept dark enough for white words whatever the team wears. */
/** The dark and the light outline behind a big number: the ground and the words on it, whatever the person's colors. */
const INK = "var(--ps-page)";
const PAPER = "var(--ps-on-page)";
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** 0 black … 1 white, as the eye weighs it. */
export const light = (h: string) => {
  const [r, g, b] = rgb(h).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
/** The most light a background may have and still carry white words (about 4.5 to 1). */
const MOST = 0.17;
const hex = (v: number[]) => `#${v.map((x) => Math.round(x).toString(16).padStart(2, "0")).join("")}`;
export function headerRoom(c: string, c2: string): { room: string; edge: string } {
  const ok = (x: string) => /^#[0-9a-f]{6}$/i.test(x);
  const [a, b] = [ok(c) ? c : "#3a3530", ok(c2) ? c2 : "#d9b45b"];
  // (A team in white stands in its second color, if that is one.)
  let room = light(a) > 0.75 ? (light(b) <= 0.75 ? b : "#5a6278") : a;
  while (light(room) > MOST) room = hex(rgb(room).map((v) => v * 0.9));
  // (The big number's outline: ink, or paper under a number too dark to stand against ink.)
  return { room, edge: light(b) < 0.08 ? PAPER : INK };
}
