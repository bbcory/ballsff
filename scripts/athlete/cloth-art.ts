// The prints and patterns of the Park's clothes, all drawn here: /cloth-art.html saves cloth.png (really a webp: what the app loads) and
// cloth-look.png (to look at) in source/shots. Then: bun scripts/athlete/cloth-pack.ts
// A drawing is three layers over each other: P(1, d) paints the first color, P(2, …) the second on top of it, P(3, …) the line; P(0, …) rubs out.
import { ART_COLS, PRINTS, TILES } from "@/components/park/clothes/art";
const [CELL, Q, EDGE] = [128, 4, 8], N = CELL * Q, T = Math.PI * 2;
type C = CanvasRenderingContext2D;
let L: C[] = [];
let tile = false;
let seed = 7;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
/** On every layer at once: painted up to this one, rubbed out of the ones above. */
const each = (k: number, go: (c: C) => void) => L.forEach((c, i) => {
  c.globalCompositeOperation = i < k ? "source-over" : "destination-out";
  // (A tile goes on over its edges.)
  for (const [x, y] of tile ? [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((y) => [x * 200, y * 200])) : [[0, 0]]) { c.save(); c.translate(x!, y!); go(c); c.restore(); }
});
const P = (k: number, d: string) => each(k, (c) => c.fill(new Path2D(d), "evenodd"));
const S = (k: number, d: string, w = 6) => each(k, (c) => ((c.lineWidth = w), c.stroke(new Path2D(d))));
const both = (go: () => void) => { go(); L.forEach((c) => (c.save(), c.scale(-1, 1))); go(); L.forEach((c) => c.restore()); };
const at = (x: number, y: number, r: number, k: number, go: () => void) => { L.forEach((c) => (c.save(), c.translate(x, y), c.rotate(r), c.scale(k, k))); go(); L.forEach((c) => c.restore()); };
const O = (x: number, y: number, r: number, ry = r) => `M${x - r} ${y}a${r} ${ry} 0 1 0 ${2 * r} 0a${r} ${ry} 0 1 0 ${-2 * r} 0Z`;
const R = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const round = (n: number, go: (i: number) => void) => { for (let i = 0; i < n; i++) go(i); };
const star = (n: number, a: number, b: number, x = 0, y = 0, t0 = 0) => `M${Array.from({ length: n * 2 }, (_, i) => { const r = i % 2 ? b : a, t = t0 + (i / (n * 2)) * T; return `${(x + Math.sin(t) * r).toFixed(1)} ${(y - Math.cos(t) * r).toFixed(1)}`; }).join("L")}Z`;
/** A soft uneven blot. */
const blob = (x: number, y: number, r: number, n = 9, rough = 0.45, sx = 1) => {
  const p = Array.from({ length: n }, (_, i) => { const t = (i / n) * T, k = r * (1 - rough / 2 + rnd() * rough); return [x + Math.cos(t) * k * sx, y + Math.sin(t) * k] as const; });
  const mid = (i: number) => [(p[i % n]![0] + p[(i + 1) % n]![0]) / 2, (p[i % n]![1] + p[(i + 1) % n]![1]) / 2] as const;
  return `M${mid(0).join(" ")}${p.map((_, i) => `Q${p[(i + 1) % n]!.join(" ")} ${mid(i + 1).join(" ")}`).join("")}Z`;
};
/** Big letters: a line round them, a second color inside. */
const word = (t: string, y: number, px: number, wide = 186, arch = 0) => {
  const put = (k: number, line: number, dy: number, how: "fill" | "stroke") => each(k, (c) => {
    c.font = `900 ${px}px Impact, "Arial Black", sans-serif`;
    c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    const w = c.measureText(t).width, sq = Math.min(1.25, wide / w);
    c.translate(0, y + dy); c.scale(sq, 1);
    if (!arch) return how === "fill" ? c.fillText(t, 0, 0) : ((c.lineWidth = line), c.strokeText(t, 0, 0));
    let x = -w / 2;
    for (const ch of t) { const cw = c.measureText(ch).width, u = (x + cw / 2) / (w / 2); c.save(); c.translate(x + cw / 2, arch * u * u); c.rotate(u * arch * 0.012); if (how === "fill") c.fillText(ch, 0, 0); else { c.lineWidth = line; c.strokeText(ch, 0, 0); } c.restore(); x += cw; }
  });
  put(3, 20, 5, "stroke"); put(2, 9, 0, "stroke"); put(1, 0, 0, "fill");
};
const DRAW: Record<string, () => void> = {
  bolt() {
    const d = "M22 -96L-58 12L-12 12L-34 96L60 -22L12 -22L44 -96Z";
    S(3, d, 20); P(1, d); P(2, "M22 -96L-58 12L-40 12L36 -82L44 -96Z"); S(3, "M-84 -40L-62 -34M-90 -4L-70 -4M74 26L92 20M66 54L84 58", 9);
  },
  flames() {
    const out = "M-2 96C-62 96 -84 56 -70 14C-64 -6 -52 -14 -54 -44C-34 -34 -28 -18 -28 -4C-14 -24 -22 -62 6 -96C6 -64 38 -46 40 -10C46 -18 50 -28 48 -42C70 -18 82 14 74 46C66 80 36 96 -2 96Z";
    S(3, out, 16); P(1, out);
    P(2, "M0 92C-36 92 -50 66 -42 38C-38 24 -28 18 -28 2C-14 10 -8 20 -8 32C2 16 -2 -8 12 -30C16 -6 36 12 36 36C40 32 42 26 42 18C54 34 54 60 44 74C34 88 18 92 0 92Z");
    P(0, "M2 90C-14 90 -22 78 -18 64C-14 52 -4 50 -2 34C10 44 24 56 22 72C20 84 12 90 2 90Z");
  },
  bear() {
    both(() => { S(3, O(56, -56, 26), 16); P(1, O(56, -56, 26)); P(2, O(56, -54, 13)); });
    const head = "M0 -78C52 -78 84 -42 84 4C84 58 48 92 0 92C-48 92 -84 58 -84 4C-84 -42 -52 -78 0 -78Z";
    S(3, head, 16); P(1, head);
    P(2, O(0, 42, 46, 36));
    both(() => { P(3, "M16 -18L58 -34L54 -6C44 6 24 4 16 -18Z"); P(2, O(38, -10, 6)); });
    P(3, "M0 34C-22 34 -26 14 0 14C26 14 22 34 0 34Z"); P(3, "M-32 50C-16 60 16 60 32 50C28 76 -28 76 -32 50Z"); both(() => P(2, "M22 55L12 58L18 69Z"));
  },
  star() {
    // A star that falls, with three trails behind it.
    for (const [x, y, u, v, w] of [[-92, -70, -8, 2, 17], [-96, -22, -22, 26, 12], [-44, -94, 14, -26, 12]] as const) { S(3, `M${x} ${y}L${u} ${v}`, w + 12); S(2, `M${x} ${y}L${u} ${v}`, w); }
    const d = star(5, 72, 34, 26, 26, 0.32); S(3, d, 16); P(1, d); P(2, "M4 8L18 -30L30 2Z");
    for (const [x, y, r] of [[80, -70, 13], [-66, 66, 12]] as const) P(1, star(4, r, r * 0.3, x, y));
  },
  hoops() {
    word("HOOPS", -46, 92, 188, -14);
    // A whole ball under the word.
    const b = O(0, 54, 40); S(3, b, 12); P(2, b); S(3, "M-40 54H40M0 14V94M-27 25C-10 42 -10 66 -27 83M27 25C10 42 10 66 27 83", 6);
  },
  skull() {
    const d = "M0 -92C54 -92 86 -58 84 -14C83 14 70 26 60 34L56 66C54 78 44 82 34 82L-34 82C-44 82 -54 78 -56 66L-60 34C-70 26 -83 14 -84 -14C-86 -58 -54 -92 0 -92Z";
    S(3, d, 15); P(1, d); both(() => P(3, blob(36, -4, 24, 8, 0.2))); P(3, "M0 18L12 42H-12Z"); for (const x of [-28, -9, 9, 28]) S(3, `M${x} 56V82`, 6); S(3, "M-42 56H42", 5); P(2, "M-60 -40C-50 -70 -30 -80 -8 -82C-34 -72 -48 -58 -54 -34Z");
  },
  wings() {
    both(() => {
      const f = "M8 60C6 20 10 -20 34 -52C54 -78 84 -84 97 -86C98 -70 94 -58 88 -48C92 -46 94 -44 94 -40C90 -26 82 -18 76 -14C80 -12 82 -8 80 -4C74 10 64 16 56 20C60 22 60 28 56 32C44 44 26 48 8 60Z";
      S(3, f, 13); P(1, f); P(2, "M14 44C14 14 20 -12 40 -36C54 -54 74 -64 90 -70C70 -52 50 -36 40 -14C30 6 24 26 14 44Z"); S(3, "M88 -48C70 -44 54 -34 44 -18M76 -14C62 -12 48 -4 38 8M56 20C44 22 32 28 22 38", 5);
    });
    const c = "M0 -34C10 -34 14 -24 14 -12V52C14 66 8 82 0 96C-8 82 -14 66 -14 52V-12C-14 -24 -10 -34 0 -34Z"; S(3, c, 12); P(2, c);
  },
  panther() {
    const h = "M-76 -86L-40 -62C-16 -72 16 -72 40 -62L76 -86C84 -54 86 -20 74 14C66 38 48 56 36 76C24 94 -24 94 -36 76C-48 56 -66 38 -74 14C-86 -20 -84 -54 -76 -86Z";
    S(2, h, 15); P(3, h); both(() => { P(1, "M14 -14C30 -34 54 -36 64 -30C58 -8 36 0 14 -14Z"); P(3, O(41, -20, 5, 11)); P(2, "M54 -66L68 -74L68 -48Z"); });
    P(1, "M-14 22H14L0 38Z"); P(1, "M-38 50C-20 62 20 62 38 50C34 82 -34 82 -38 50Z"); P(3, "M-22 62C-10 68 10 68 22 62C14 76 -14 76 -22 62Z"); both(() => { P(2, "M18 55L30 53L26 74Z"); S(2, "M22 34L56 28M24 42L54 44", 3.5); });
  },
  wolf() {
    const h = "M-78 -92L-34 -54C-14 -62 14 -62 34 -54L78 -92C84 -58 82 -34 76 -12L96 10L70 12L78 36L50 34C40 60 20 80 0 94C-20 80 -40 60 -50 34L-78 36L-70 12L-96 10L-76 -12C-82 -34 -84 -58 -78 -92Z";
    S(3, h, 13); P(1, h); both(() => { P(2, "M62 -66L66 -36L46 -48Z"); P(2, "M4 -20C24 -14 48 4 52 26C36 34 24 48 12 72L0 84V-20Z"); P(3, "M20 -14L54 -28C54 -10 38 0 20 -14Z"); P(2, O(39, -15, 5)); });
    P(3, "M-16 44H16L6 62H-6Z"); S(3, "M0 60V76M-20 72C-12 80 12 80 20 72", 5);
  },
  rose() {
    S(3, "M0 40C6 60 4 80 -6 98", 15); S(2, "M0 40C6 60 4 80 -6 98", 7); both(() => { const l = "M4 74C24 48 62 44 84 56C70 82 34 92 4 74Z"; S(3, l, 11); P(2, l); S(3, "M12 72C34 64 54 60 72 60", 4); });
    round(5, (i) => at(0, -26, (i / 5) * T + 0.3, 1, () => { S(3, O(0, -34, 34, 32), 13); })); round(5, (i) => at(0, -26, (i / 5) * T + 0.3, 1, () => { P(1, O(0, -34, 34, 32)); })); round(5, (i) => at(0, -26, (i / 5) * T + 0.3, 1, () => S(3, "M-30 -20C-26 -2 -8 6 6 4", 5)));
    S(3, O(0, -26, 34), 6); P(1, O(0, -26, 32)); S(3, "M22 -34C16 -52 -16 -54 -22 -30C-26 -8 4 2 14 -14C20 -28 -2 -38 -8 -26C-10 -18 0 -16 2 -22", 6);
  },
  sun() {
    const c = O(0, 0, 88); S(3, c, 10); P(1, c); for (const [y, h] of [[16, 7], [34, 10], [54, 13], [76, 20]] as const) P(0, R(-100, y, 200, h));
    P(2, "M-98 18C-70 -6 -48 6 -30 -22L-12 -4L10 -44L34 -6L52 -20C66 0 82 6 98 18Z"); S(3, "M-98 18C-70 -6 -48 6 -30 -22L-12 -4L10 -44L34 -6L52 -20C66 0 82 6 98 18", 6);
  },
  wave() {
    const d = "M-96 84V26C-78 -46 -14 -92 46 -78C88 -68 98 -30 78 -10C80 -34 58 -50 36 -40C10 -28 14 12 44 26C66 36 84 34 96 28V84Z";
    S(3, d, 13); P(1, d); P(2, "M46 -78C88 -68 98 -30 78 -10C80 -34 58 -50 36 -40C22 -34 16 -20 18 -6C8 -10 4 2 8 14C-6 6 -12 -20 2 -42C14 -58 34 -62 48 -58C30 -70 -10 -66 -34 -46C-14 -70 18 -84 46 -78Z"); S(3, "M-80 70C-74 26 -52 -8 -26 -24M-54 76C-50 44 -34 22 -14 10M-20 78C-16 60 -4 48 8 44", 6);
  },
  eye() {
    const d = "M-96 0C-60 -56 60 -56 96 0C60 56 -60 56 -96 0Z"; S(3, d, 14); P(2, d); P(1, O(0, 0, 40)); P(3, O(0, 0, 20)); P(2, O(12, -14, 9)); round(9, (i) => at(0, 0, -1.2 + i * 0.3, 1, () => (S(3, "M0 -62V-86", 12), S(1, "M0 -62V-86", 6))));
    S(3, "M-30 56C-20 84 0 92 0 92", 0.1); at(0, 72, 0, 1, () => { S(3, "M0 -12C14 6 14 22 0 22C-14 22 -14 6 0 -12Z", 9); P(1, "M0 -12C14 6 14 22 0 22C-14 22 -14 6 0 -12Z"); });
  },
  smile() {
    // One eye shut, a big grin with a gap in it.
    S(3, O(0, 0, 86), 13); P(1, O(0, 0, 86)); P(3, O(-32, -22, 12, 18)); P(2, O(-28, -29, 4.5)); S(3, "M16 -18C26 -34 46 -34 56 -18", 10); S(3, "M14 -48C28 -60 44 -60 56 -50", 7);
    const m = "M-56 16C-30 26 30 26 56 16C54 76 -54 76 -56 16Z"; P(3, m); P(2, "M-48 24C-26 31 26 31 48 24C46 34 44 38 40 42C18 48 -18 48 -40 42C-44 38 -46 34 -48 24Z"); P(3, R(-4, 24, 11, 24));
  },
  crown() {
    const d = "M-84 58L-92 -44L-46 -6L0 -78L46 -6L92 -44L84 58Z"; S(3, d, 15); P(1, d); P(2, R(-83, 38, 166, 22)); for (const [x, y] of [[-92, -48], [0, -84], [92, -48]] as const) { S(3, O(x * 0.94, y, 9), 9); P(2, O(x * 0.94, y, 9)); } for (const x of [-44, 0, 44]) P(3, `M${x} 0L${x + 11} 16L${x} 32L${x - 11} 16Z`);
  },
  heart() {
    const d = "M0 90C-70 40 -96 0 -88 -40C-80 -80 -24 -92 0 -46C24 -92 80 -80 88 -40C96 0 70 40 0 90Z"; S(3, d, 15); P(1, d); P(2, "M-70 -34C-64 -56 -44 -62 -30 -54C-46 -50 -56 -40 -58 -20Z"); P(0, "M8 -56L-16 -18L10 0L-14 34L6 92L16 30L-2 30L34 -6L10 -20L26 -58Z"); S(3, "M6 -50L-16 -18L10 0L-14 34L0 88M22 -56L10 -20L34 -6L6 34L12 80", 6);
  },
  ghost() {
    // A sheet on the move: narrow at the head, both arms up, and it blows away to one side in a tail and two loose corners.
    const d = "M-14 -94C20 -98 40 -72 42 -44C52 -50 60 -62 66 -76C74 -90 92 -82 88 -66C82 -38 66 -18 48 -8C52 22 66 44 96 54C84 70 62 72 44 64C46 78 40 90 28 98C22 82 10 72 -4 70C-14 84 -32 90 -50 82C-40 66 -44 44 -46 18C-66 18 -84 4 -92 -18C-98 -34 -80 -44 -70 -30C-64 -20 -58 -16 -48 -16C-50 -56 -44 -90 -14 -94Z";
    S(3, d, 15); P(1, d);
    P(3, "M-30 -58C-22 -70 -10 -64 -12 -48C-14 -34 -28 -34 -31 -44Z"); P(3, "M10 -52C16 -66 30 -62 29 -46C28 -32 14 -30 10 -40Z"); P(2, O(-22, -56, 4)); P(2, O(19, -52, 4));
    P(3, "M-22 -18C-8 -8 10 -8 24 -18C26 6 14 22 0 22C-16 22 -24 4 -22 -18Z"); P(2, "M-12 10C-6 4 8 4 13 9C10 17 6 20 0 20C-6 20 -10 16 -12 10Z");
    S(3, "M-26 38C-24 50 -26 60 -32 70M16 34C20 48 26 56 36 62", 5); P(2, "M-36 -60C-34 -76 -26 -86 -12 -87C-24 -78 -30 -70 -32 -58Z");
  },
  alien() {
    const d = "M0 -92C62 -92 86 -48 74 -4C62 38 30 74 0 92C-30 74 -62 38 -74 -4C-86 -48 -62 -92 0 -92Z"; S(3, d, 15); P(1, d); both(() => { P(3, "M10 14C14 -14 42 -34 66 -32C66 -4 42 20 10 14Z"); P(2, "M42 -18C50 -24 56 -25 60 -25C60 -18 54 -12 48 -10Z"); }); S(3, "M-14 56C-6 62 6 62 14 56", 6); P(2, "M-40 -66C-28 -78 -12 -82 0 -82C-14 -74 -26 -68 -34 -56Z");
  },
  palm() {
    S(3, O(0, -8, 78), 10); P(1, O(0, -8, 78)); for (const y of [30, 45, 60]) P(0, R(-90, y, 180, 6));
    // One tree, leaning, with six leaves that hang.
    S(3, "M-22 92C-12 50 -6 10 14 -30", 17); const f = "M0 0C16 -26 48 -30 74 -2C78 6 78 14 74 22C58 2 34 0 0 0Z";
    at(14, -32, 0, 1, () => { const l = [[-0.75, 1, 1], [-0.1, 1, 1], [0.6, 0.86, 1], [-0.75, 1, -1], [-0.1, 1, -1], [0.6, 0.86, -1]] as const; for (const w of [0, 1]) for (const [r, k, m] of l) { L.forEach((c) => (c.save(), c.scale(m, 1))); at(0, 0, r, k, () => (w ? P(2, f) : S(3, f, 11))); L.forEach((c) => c.restore()); } });
    P(3, O(6, -26, 7)); P(3, O(22, -24, 7)); P(3, "M-92 88C-50 74 50 74 92 88V96H-92Z");
  },
  peaks() {
    const d = "M-98 72L-34 -56L-6 -10L30 -76L98 72Z"; S(3, d, 13); P(1, d); P(2, "M30 -76L52 -28L38 -38L26 -18L12 -36L4 -28Z"); P(2, "M-34 -56L-14 -18L-28 -28L-40 -10L-52 -20Z"); S(3, "M-6 -10L30 72M26 -18L20 10", 6); for (const y of [84, 95]) S(1, `M${-70 + (y - 84) * 2} ${y}H${70 - (y - 84) * 2}`, 5); P(2, O(-74, -66, 15));
  },
  rocket() {
    at(0, 0, 0.6, 0.95, () => { P(2, "M-16 62L0 104L16 62Z"); S(3, "M-22 60C-22 86 -8 86 0 104C8 86 22 86 22 60", 9); P(1, "M-20 60C-18 80 -8 82 0 96C8 82 18 80 20 60Z"); both(() => { S(3, "M24 10L54 46V74L22 54Z", 10); P(2, "M24 10L54 46V74L22 54Z"); }); const d = "M0 -100C26 -74 34 -30 24 58H-24C-34 -30 -26 -74 0 -100Z"; S(3, d, 12); P(1, d); P(2, "M0 -100C12 -88 20 -72 25 -52H-25C-20 -72 -12 -88 0 -100Z"); P(3, O(0, -18, 18)); P(2, O(0, -18, 10)); });
    for (const [x, y] of [[-70, -60], [74, 66], [-84, 10]] as const) P(2, star(4, 14, 4, x, y));
  },
  planet() {
    S(3, O(0, 0, 58), 13); P(1, O(0, 0, 58)); P(2, "M-56 -14C-20 -2 20 -4 56 -18C54 -26 50 -32 46 -36C14 -24 -20 -24 -48 -32C-52 -28 -54 -22 -56 -14Z"); at(0, 0, -0.32, 1, () => { S(3, "M-54 -14C-90 0 -108 16 -92 24C-60 36 60 20 92 -8C106 -20 82 -26 54 -22", 17); S(2, "M-54 -14C-90 0 -108 16 -92 24C-60 36 60 20 92 -8C106 -20 82 -26 54 -22", 8); }); for (const [x, y, r] of [[-70, -74, 15], [72, 72, 12], [84, -76, 8]] as const) P(1, star(4, r, r * 0.3, x, y));
  },
  butterfly() {
    both(() => { const u = "M6 -10C20 -70 70 -96 92 -76C104 -40 70 6 8 6Z", l = "M8 8C46 6 76 24 72 54C62 88 24 84 6 26Z"; for (const w of [u, l]) { S(3, w, 13); P(1, w); } P(2, "M34 -28C46 -56 70 -68 78 -60C82 -40 62 -18 34 -28Z"); P(2, "M28 28C46 24 58 34 56 50C46 62 30 54 28 28Z"); S(3, "M8 0L70 -62M8 14L54 60", 5); S(3, "M3 -34C8 -58 20 -72 34 -78", 5); });
    S(3, "M0 -34V54", 16);
  },
  fuse() {
    // A ball with a burning fuse.
    S(3, "M24 -36C32 -62 48 -72 66 -66", 18); S(2, "M24 -36C32 -62 48 -72 66 -66", 8); S(3, star(8, 26, 12, 74, -66), 9); P(2, star(8, 26, 12, 74, -66)); P(1, star(8, 14, 7, 74, -66));
    at(24, -36, 0.36, 1, () => { S(3, R(-15, -8, 30, 20), 12); P(2, R(-15, -8, 30, 20)); });
    const b = O(-8, 28, 64); S(3, b, 14); P(1, b); S(3, "M-72 28H56M-8 -36V92M-52 -18C-24 8 -24 48 -52 74M36 -18C8 8 8 48 36 74", 7); P(2, "M-52 -4C-46 -16 -38 -22 -28 -26C-34 -16 -38 -10 -42 0Z");
  },
  net() {
    S(3, "M-76 -44C-76 -62 76 -62 76 -44C76 -26 -76 -26 -76 -44Z", 20); S(1, "M-76 -44C-76 -62 76 -62 76 -44C76 -26 -76 -26 -76 -44Z", 10);
    const l = "M-70 -34L-34 84M-42 -30L-18 86M-14 -28L0 88M14 -28L0 88M42 -30L18 86M70 -34L34 84M-60 -4C-30 10 30 10 60 -4M-52 26C-26 38 26 38 52 26M-42 56C-20 66 20 66 42 56"; S(3, l, 13); S(2, l, 6); S(3, O(0, -70, 27), 9); P(1, O(0, -70, 27)); S(3, "M-27 -70H27M0 -97V-43", 5);
  },
  cherries() {
    S(3, "M-36 26C-30 -20 0 -60 36 -80M40 30C44 -10 44 -50 36 -80", 9); const f = "M36 -80C60 -98 88 -88 96 -66C76 -54 50 -58 36 -80Z"; S(3, f, 11); P(2, f); for (const [x, y] of [[-38, 50], [40, 56]] as const) { S(3, O(x, y, 35), 13); P(1, O(x, y, 35)); P(2, O(x - 12, y - 14, 9, 6)); }
  },
  cactus() {
    P(2, O(44, -50, 28)); const d = "M-18 92V34H-34C-58 34 -66 16 -66 0V-26C-66 -44 -40 -44 -40 -26V-2C-40 6 -36 8 -30 8H-18V-66C-18 -98 22 -98 22 -66V-18H32C40 -18 44 -22 44 -30V-44C44 -62 70 -62 70 -44V-22C70 -2 58 8 40 8H22V92Z"; S(3, d, 14); P(1, d); S(3, "M2 -70V-44M-8 -20V6M12 28V54M-6 60V80M-53 -20V-4M57 -40V-26", 5); S(3, "M-90 92H90", 9);
  },
  bones() {
    // What is left of a fish.
    at(0, 0, -0.35, 1, () => {
      const h = "M-94 4C-84 -30 -52 -42 -28 -36C-20 -14 -20 18 -28 40C-52 44 -82 34 -94 4Z", t = "M66 0L98 -38C92 -14 92 16 98 40Z", r = "M-28 2H70M-6 -34V38M16 -28V32M36 -21V25M54 -14V18";
      S(3, r, 20); S(3, h, 13); S(3, t, 13); S(2, r, 9); P(1, h); P(1, t); P(3, O(-60, -10, 10)); P(2, O(-57, -13, 3.5)); S(3, "M-90 10C-80 16 -70 16 -62 12", 6);
    });
  },
  buckets() { word("BUCKETS", -8, 96, 188, -14); S(3, "M-84 56C-40 40 40 40 84 56", 14); S(2, "M-84 56C-40 40 40 40 84 56", 7); },
  nolook() { word("NO", -46, 88, 120); word("LOOK", 42, 92, 184); both(() => { P(3, O(24, 46, 7, 11)); }); },
  allnet() { word("ALL", -46, 90, 150); word("NET", 44, 90, 150); },
  night() { word("NIGHT", -30, 80, 176); word("SHIFT", 54, 80, 176); S(3, "M12 -96C-6 -92 -10 -74 2 -66C12 -60 26 -66 28 -76C14 -72 4 -82 12 -96Z", 8); P(2, "M12 -96C-6 -92 -10 -74 2 -66C12 -60 26 -66 28 -76C14 -72 4 -82 12 -96Z"); for (const [x, y] of [[-48, -84], [62, -84]] as const) P(2, star(4, 11, 3.5, x, y)); },
  locked() { word("LOCKED", -34, 80, 188, -8); word("IN", 50, 92, 100); },
  splash() { word("SPLASH", 0, 94, 188, 16); for (const [x, y, k] of [[-70, -58, 1], [-20, -78, 1.3], [36, -66, 0.9], [78, -46, 0.7]] as const) at(x, y, x * 0.006, k, () => { const d = "M0 -18C12 -2 12 12 0 12C-12 12 -12 -2 0 -18Z"; S(3, d, 7); P(2, d); }); },
  clutch() { word("CLUTCH", -6, 94, 188); S(3, "M-90 -62H90M-90 52H90", 13); S(1, "M-90 -62H90M-90 52H90", 6); },
  daysix() { word("SIXTH", -44, 84, 180); word("MAN", 46, 92, 150); },
  drip() {
    // Drip Shop's own mark: a drop just landed. A fat drop with a wave running through it, over two rings on the water.
    const d = "M0 -96C16 -60 56 -26 56 12C56 44 31 66 0 66C-31 66 -56 44 -56 12C-56 -26 -16 -60 0 -96Z";
    S(3, d, 16); P(1, d);
    const wave = "M-55 20C-36 2 -18 2 0 16C18 30 36 30 55 10"; S(2, wave, 13);
    S(2, "M-30 -16C-24 -34 -14 -46 -6 -56", 9);
    for (const q of ["M-70 68C-48 92 48 92 70 68"]) { S(3, q, 17); S(1, q, 8); }
    for (const q of ["M-94 82C-78 92 -68 95 -56 97", "M94 82C78 92 68 95 56 97"]) { S(3, q, 14); S(1, q, 6); }
  },
  leopard() { for (let i = 0; i < 26; i++) { const [x, y] = [-100 + (i % 5) * 40 + (Math.floor(i / 5) % 2) * 20 + rnd() * 10, -100 + Math.floor(i / 5) * 40 + rnd() * 10]; if (i > 24) break; P(1, blob(x, y, 17, 8, 0.5)); P(2, blob(x, y, 9, 7, 0.4)); const t = rnd() * 6; P(0, `M${x} ${y}L${x + Math.cos(t) * 26} ${y + Math.sin(t) * 26}L${x + Math.cos(t + 0.55) * 26} ${y + Math.sin(t + 0.55) * 26}Z`); P(2, blob(x, y, 8, 7, 0.4)); } },
  zebra() { for (let i = 0; i < 6; i++) { const y = -100 + i * 33.33; P(1, `M-100 ${y}C-70 ${y - 22} -40 ${y + 24} 0 ${y + 2}C40 ${y - 20} 70 ${y + 22} 100 ${y}L100 ${y + 9}C70 ${y + 36} 44 ${y + 2} 6 ${y + 18}C-36 ${y + 36} -70 ${y - 4} -100 ${y + 9}Z`); } for (const [x, y] of [[-40, -66], [30, -10], [-20, 50]] as const) P(0, `M${x - 12} ${y - 20}L${x} ${y + 26}L${x + 9} ${y - 18}Z`); },
  starry() { for (const [x, y, r, k] of [[-52, -52, 34, 1], [48, 44, 34, 1], [46, -58, 16, 2], [-46, 50, 16, 2], [-2, -4, 9, 2], [96, -4, 9, 1]] as const) P(k, star(5, r, r * 0.42, x, y, 0.2)); },
  zigzag() { for (const [y, w, k] of [[-50, 26, 1], [50, 26, 1], [0, 8, 2], [100, 8, 2]] as const) S(k, `M-150 ${y + 24}L-100 ${y - 24}L-50 ${y + 24}L0 ${y - 24}L50 ${y + 24}L100 ${y - 24}L150 ${y + 24}`, w); },
  dots() { P(1, O(-50, -50, 26)); P(1, O(50, 50, 26)); },
  bandana() {
    const drop = (x: number, y: number, r: number, k: number) => at(x, y, r, k, () => { const d = "M0 -40C34 -40 40 6 16 24C0 36 -24 28 -22 8C-20 -6 -2 -6 0 6C14 -4 10 -24 -6 -28Z"; P(1, d); P(2, O(6, -12, 5)); S(1, "M34 -44C54 -20 48 18 22 38", 3.5); for (let i = 0; i < 5; i++) P(1, O(52 - i * 5 - i * i * 1.4, -30 + i * 18, 3.6)); });
    drop(-52, -50, 0, 0.95); drop(50, 48, 3.14, 0.95); for (const [x, y] of [[50, -52], [-50, 50]] as const) { P(1, star(8, 26, 15, x, y)); P(2, O(x, y, 10)); P(1, O(x, y, 5)); }
  },
  marble() { for (const [k, n, w] of [[1, 5, 26], [2, 4, 9], [3, 2, 4]] as const) for (let i = 0; i < n; i++) { const y = -100 + (i + rnd() * 0.6) * (200 / n), a = 24 + rnd() * 26; S(k, `M-100 ${y}C-60 ${y - a} -40 ${y + a} 0 ${y}C40 ${y - a} 60 ${y + a} 100 ${y}`, w * (0.7 + rnd() * 0.6)); } },
  pixels() { for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { const v = Math.sin(x * 1.256 + Math.sin(y * 1.256) * 1.6) + Math.sin(y * 1.256 * 2 + x * 1.256) + (rnd() - 0.5) * 1.1, k = v > 0.95 ? 2 : v > 0.1 ? 1 : v < -1.1 ? 3 : 0; if (k) P(k, R(-100 + x * 20, -100 + y * 20, 20.4, 20.4)); } },
  argyle() { P(1, "M0 -100L50 0L0 100L-50 0Z"); P(2, "M100 -100L150 0L100 100L50 0Z"); S(3, "M-100 -100L100 100M100 -100L-100 100", 4); },
  bolts() { const d = "M8 -40L-22 6H-4L-12 40L24 -8H6L18 -40Z"; for (const [x, y, r, k] of [[-50, -50, 0.2, 1], [50, 50, 0.2, 1], [52, -48, -0.3, 2], [-48, 52, -0.3, 2]] as const) at(x, y, r, k === 1 ? 1.15 : 0.7, () => P(k, d)); },
  blaze() {
    // Laid on him once: tongues that climb from the hem.
    const lick = (x: number, h: number, w: number) => `M${x - w} 104C${x - w} ${96 - h * 0.4} ${x + w * 0.3} ${100 - h * 0.6} ${x - w * 0.2} ${100 - h}C${x + w * 0.7} ${100 - h * 0.7} ${x + w} ${96 - h * 0.35} ${x + w} 104Z`;
    const at1: [number, number][] = [[-88, 92], [-58, 138], [-30, 88], [0, 162], [28, 98], [58, 142], [88, 90]]; P(1, R(-104, 62, 208, 42)); for (const [x, h] of at1) P(1, lick(x, h, 25)); P(2, R(-104, 82, 208, 22)); for (const [x, h] of at1) P(2, lick(x + 1, h * 0.55, 17));
  },
  camo() { for (const [k, n, r] of [[1, 8, 34], [2, 6, 27], [3, 7, 20]] as const) for (let i = 0; i < n; i++) { const [x, y] = [-100 + ((i * 83 + k * 47) % 200) + rnd() * 24, -100 + ((i * 0.618 + k * 0.31) % 1) * 200]; const d = [blob(x, y, r, 11, 0.8, 1.35), blob(x + r * (rnd() + 0.4), y + r * (rnd() - 0.5), r * 0.62, 9, 0.8, 1.3)]; for (const q of d) P(k, q); } },
  rips() {
    // Worn through: a pale hole with threads across it.
    for (const [x, y, w, h] of [[-46, -56, 40, 17], [44, 6, 46, 20], [-40, 62, 34, 14]] as const) at(x, y, (x > 0 ? 0.07 : -0.08), 1, () => { P(1, `M${-w} 0C${-w * 0.6} ${-h} ${w * 0.5} ${-h * 1.2} ${w} ${-h * 0.2}C${w * 0.6} ${h} ${-w * 0.5} ${h * 1.1} ${-w} 0Z`); P(2, `M${-w * 0.8} 0C${-w * 0.5} ${-h * 0.7} ${w * 0.4} ${-h * 0.8} ${w * 0.8} ${-h * 0.1}C${w * 0.5} ${h * 0.7} ${-w * 0.4} ${h * 0.7} ${-w * 0.8} 0Z`); for (const k of [-0.35, 0.1, 0.5]) S(1, `M${-w * 0.8} ${h * k}L${w * 0.8} ${h * (k - 0.12)}`, 3.4); });
  },
  patch() {
    const q = (x: number, y: number, r: number, w: number, k: number) => at(x, y, r, 1, () => { P(k, R(-w, -w, 2 * w, 2 * w)); S(3, R(-w + 6, -w + 6, 2 * w - 12, 2 * w - 12), 3); for (let i = -w; i < w; i += 13) { P(k, R(i, -w + 1, 5, 10)); P(k, R(i, w - 11, 5, 10)); P(k, R(-w + 1, i, 10, 5)); P(k, R(w - 11, i, 10, 5)); } });
    q(-46, -44, -0.12, 36, 1); q(48, 30, 0.16, 40, 2); q(-44, 66, 0.1, 22, 2); q(56, -66, -0.2, 20, 1);
  },
  plaid() {
    P(1, R(-100, -70, 200, 62)); P(1, R(-70, -100, 62, 200));
    P(2, R(-70, -70, 62, 62)); for (const x of [38, 60]) { P(3, R(x, -100, 7, 200)); P(3, R(-100, x, 200, 7)); }
  },
  checks() { P(1, R(-100, -100, 100, 100)); P(1, R(0, 0, 100, 100)); },
  splatter() {
    for (const [k, n, r] of [[1, 5, 17], [2, 5, 13]] as const) for (let i = 0; i < n; i++) {
      const [x, y] = [-100 + ((i * 83 + k * 60) % 200), -100 + ((i * 0.618 + k * 0.4) % 1) * 200]; P(k, blob(x, y, r * (0.7 + rnd() * 0.7), 13, 0.9));
      for (let j = 0; j < 12; j++) { const t = rnd() * T, d = r * (1.1 + rnd() * 2); P(k, O(x + Math.cos(t) * d, y + Math.sin(t) * d, 1.6 + rnd() * 4.6)); }
    }
  },
  dye() {
    // One big whirl: it is laid on him once, not repeated.
    for (let i = 0; i < 9; i++) { const k = 1 + (i % 3); if (k === 3) continue; const a = (i / 9) * T; const edge = (off: number) => Array.from({ length: 26 }, (_, j) => { const r = 4 + j * 5.6, t = a + off + r * 0.021 + 0.1 * Math.sin(j * 1.7 + i); return `${(Math.cos(t) * r).toFixed(1)} ${(Math.sin(t) * r).toFixed(1)}`; }); P(k, `M${edge(0).join("L")}L${edge(0.46).reverse().join("L")}Z`); }
  },
};
/** For every point how far it is to the nearest one that is in. */
function far(on: (i: number) => boolean): Float32Array {
  const INF = 1e9, d = new Float32Array(N * N), pass = (get: (i: number) => number, set: (i: number, v: number) => void) => {
    const v = new Int32Array(N), z = new Float32Array(N + 1), g = new Float32Array(N);
    for (let i = 0; i < N; i++) g[i] = get(i);
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < N; q++) { let s = (g[q]! + q * q - (g[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!); while (s <= z[k]!) { k--; s = (g[q]! + q * q - (g[v[k]!]! + v[k]! * v[k]!)) / (2 * q - 2 * v[k]!); } v[++k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < N; q++) { while (z[k + 1]! < q) k++; set(q, (q - v[k]!) ** 2 + g[v[k]!]!); }
  };
  for (let i = 0; i < N * N; i++) d[i] = on(i) ? 0 : INF;
  for (let x = 0; x < N; x++) pass((i) => d[i * N + x]!, (i, v) => (d[i * N + x] = v));
  for (let y = 0; y < N; y++) pass((i) => d[y * N + i]!, (i, v) => (d[y * N + i] = v));
  return d.map(Math.sqrt);
}
async function main() {
  const all = [...PRINTS, ...TILES], rows = Math.ceil(all.length / ART_COLS), mk = (w: number, h: number) => { const e = document.createElement("canvas"); e.width = w; e.height = h; return [e, e.getContext("2d", { willReadFrequently: true })!] as const; };
  const [out, X] = mk(ART_COLS * CELL, Math.max(rows, 10) * CELL), [show, V] = mk(ART_COLS * CELL, Math.max(rows, 1) * CELL);
  V.fillStyle = "#20242e"; V.fillRect(0, 0, show.width, show.height);
  const miss: string[] = [];
  all.forEach((a, n) => {
    if (!DRAW[a.v]) return void miss.push(a.v);
    tile = n >= PRINTS.length && a.v !== "dye" && a.v !== "blaze"; seed = 7 + n * 131;
    L = [0, 1, 2].map(() => { const [, c] = mk(N, N); c.translate(N / 2, N / 2); const k = tile ? (N * (112 / 128)) / 200 : N / 212; c.scale(k, k); c.lineJoin = c.lineCap = "round"; c.fillStyle = c.strokeStyle = "#000"; return c; });
    DRAW[a.v]!();
    const px = X.createImageData(CELL, CELL), v = V.createImageData(CELL, CELL), ch = L.map((c) => { const p = c.getImageData(0, 0, N, N).data, on = (i: number) => p[i * 4 + 3]! > 127, [a1, b1] = [far(on), far((i) => !on(i))]; return (i: number) => b1[i]! - a1[i]!; });
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) {
      const p = (y * CELL + x) * 4, i = (y * Q + 2) * N + x * Q + 2, d = ch.map((f) => f(i) / Q);
      d.forEach((k, j) => (px.data[p + j] = Math.max(0, Math.min(255, 127.5 + (k / EDGE) * 127.5))));
      let c = [32, 36, 46]; [[232, 112, 42], [244, 244, 242], [21, 23, 28]].forEach((t, j) => d[j]! > 0 && (c = t));
      c.forEach((k, j) => (v.data[p + j] = k)); px.data[p + 3] = v.data[p + 3] = 255;
    }
    const [cx, cy] = [(n % ART_COLS) * CELL, Math.floor(n / ART_COLS) * CELL]; X.putImageData(px, cx, cy); V.putImageData(v, cx, cy);
  });
  document.body.append(show);
  const send = (el: HTMLCanvasElement, name: string, type: string, k?: number) => new Promise<void>((ok) => el.toBlob(async (z) => (await fetch(`/shot?name=${name}`, { method: "POST", body: z }), ok()), type, k));
  await send(out, "cloth", "image/webp", 0.86); await send(show, "cloth-look", "image/png");
  document.title = miss.length ? `missing ${miss.join(" ")}` : "done";
}
main().catch((e) => (document.title = `error ${e?.message ?? e}`));
