// Draws the tattoo designs (all made up here) as flat pictures: /ink.html saves ink-<design>-limb.png (round the arm or leg
// left to right, shoulder at the top) and ink-<design>-torso.png (his front on the left half, his back on the right).
// scripts/athlete/hero/pack.py wraps them onto the skin.
let seed = 5;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
type C = CanvasRenderingContext2D;
const at = (c: C, x: number, y: number, r: number, s: number, f: () => void) => {
  c.save();
  c.translate(x, y);
  c.rotate(r);
  c.scale(s, s);
  f();
  c.restore();
};
/** Shade like a needle does: dots, denser toward the dark side. */
const dots = (c: C, w: number, n: number, dark: (x: number, y: number) => number) => {
  for (let i = 0; i < n; i++) {
    const [x, y] = [(rnd() - 0.5) * w, (rnd() - 0.5) * w];
    if (rnd() < dark(x, y)) c.fillRect(x, y, 1.6, 1.6);
  }
};
const rose = (c: C) => {
  c.lineWidth = 3.2;
  for (let k = 0; k < 4; k++) {
    const r = 14 + k * 15;
    const n = 3 + k;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + k * 0.7;
      c.beginPath();
      c.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6);
      c.quadraticCurveTo(Math.cos(a + 0.5) * r * 1.5, Math.sin(a + 0.5) * r * 1.5, Math.cos(a + 1.15) * r * 0.8, Math.sin(a + 1.15) * r * 0.8);
      c.stroke();
    }
  }
  dots(c, 130, 2600, (x, y) => { const d = Math.hypot(x, y); return d > 62 ? 0 : 0.75 * ((Math.sin(d * 0.42 + Math.atan2(y, x) * 2) + 1) / 2) ** 2; });
  for (const a of [0.4, 2.5, 4.6]) at(c, Math.cos(a) * 70, Math.sin(a) * 70, a, 1, () => leaf(c, 46));
};
const leaf = (c: C, l: number) => {
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(l * 0.5, -l * 0.42, l, 0);
  c.quadraticCurveTo(l * 0.5, l * 0.42, 0, 0);
  c.stroke();
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(l * 0.9, 0);
  for (let i = 1; i < 5; i++) (c.moveTo(l * i * 0.18, 0), c.lineTo(l * (i * 0.18 + 0.12), -l * 0.14), c.moveTo(l * i * 0.18, 0), c.lineTo(l * (i * 0.18 + 0.12), l * 0.14));
  c.lineWidth *= 0.6;
  c.stroke();
  c.lineWidth /= 0.6;
};
const star = (c: C, r: number, fill: boolean) => {
  c.beginPath();
  for (let i = 0; i < 10; i++) c.lineTo(Math.sin((i / 10) * 6.283) * (i % 2 ? r * 0.42 : r), -Math.cos((i / 10) * 6.283) * (i % 2 ? r * 0.42 : r));
  c.closePath();
  fill ? c.fill() : c.stroke();
};
const feather = (c: C, l: number) => {
  c.lineWidth = 2.6;
  c.beginPath();
  c.moveTo(0, l * 0.55);
  c.quadraticCurveTo(l * 0.05, 0, 0, -l * 0.5);
  c.stroke();
  for (let i = 0; i < 44; i++) {
    const f = i / 43;
    const w = l * 0.17 * Math.sin(f * 2.8 + 0.25);
    const y = l * (-0.48 + f * 0.86);
    for (const s of [-1, 1]) {
      if (rnd() < 0.07) continue;
      c.beginPath();
      c.moveTo(0, y);
      c.quadraticCurveTo(s * w * 0.6, y - l * 0.02, s * w, y - l * 0.085);
      c.stroke();
    }
  }
};
const word = (c: C, t: string, px: number) => {
  c.font = `italic 700 ${px}px "Segoe Script", "Brush Script MT", cursive`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(t, 0, 0);
};
const mandala = (c: C, r: number) => {
  c.lineWidth = 2.6;
  for (let k = 1; k <= 5; k++) {
    c.beginPath();
    c.arc(0, 0, (r * k) / 5, 0, 7);
    c.stroke();
    const n = 6 + k * 3;
    for (let i = 0; i < n; i++) at(c, 0, 0, (i / n) * 6.283, 1, () => {
      c.beginPath();
      c.moveTo((r * (k - 1)) / 5, 0);
      c.quadraticCurveTo((r * (k - 0.5)) / 5, r * 0.09, (r * k) / 5, 0);
      c.quadraticCurveTo((r * (k - 0.5)) / 5, -r * 0.09, (r * (k - 1)) / 5, 0);
      k % 2 ? c.stroke() : c.fill();
    });
  }
};
const tribal = (c: C, w: number, h: number) => {
  // Hooked blades, one after another round the limb.
  const n = Math.round(w / 85);
  for (let i = 0; i < n; i++) at(c, ((i + 0.5) / n - 0.5) * w, 0, 0, 1, () => {
    c.beginPath();
    c.moveTo(-46, h * 0.4);
    c.bezierCurveTo(-20, -h * 0.1, 10, -h * 0.45, 46, -h * 0.5);
    c.bezierCurveTo(26, -h * 0.2, 22, 0, 44, h * 0.28);
    c.bezierCurveTo(10, h * 0.12, -10, h * 0.2, -46, h * 0.4);
    c.fill();
    c.beginPath();
    c.moveTo(-30, -h * 0.35);
    c.quadraticCurveTo(-8, -h * 0.4, 4, -h * 0.12);
    c.quadraticCurveTo(-16, -h * 0.2, -30, -h * 0.35);
    c.fill();
  });
};
const geo = (c: C, w: number, h: number) => {
  c.lineWidth = 2.8;
  const s = 46;
  for (let y = -h / 2; y < h / 2; y += s * 0.866) for (let x = -w / 2, i = 0; x < w / 2; x += s / 2, i++) {
    const up = (i + Math.round((y + h / 2) / (s * 0.866))) % 2 ? 1 : -1;
    c.beginPath();
    c.moveTo(x, y + (up > 0 ? 0 : s * 0.866));
    c.lineTo(x + s, y + (up > 0 ? 0 : s * 0.866));
    c.lineTo(x + s / 2, y + (up > 0 ? s * 0.866 : 0));
    c.closePath();
    c.stroke();
    if (rnd() < 0.22) c.fill();
  }
};
const WORDS = ["Family", "Loyalty", "Blessed", "No Fear", "Dream Big", "Patience", "Legacy", "Faith"];
const LIMB: Record<string, (c: C) => void> = {
  a: (c) => {
    at(c, 130, 150, 0.3, 1.35, () => rose(c));
    at(c, 385, 120, 0, 1, () => mandala(c, 105));
    at(c, 256, 330, -0.06, 1, () => word(c, WORDS[1]!, 92));
    at(c, 120, 500, 0.4, 1.3, () => feather(c, 170));
    at(c, 360, 500, 0, 1, () => { star(c, 70, false); star(c, 44, true); });
    at(c, 256, 690, 0, 1, () => tribal(c, 512, 110));
    at(c, 150, 850, 0, 1.0, () => rose(c));
    at(c, 380, 850, 1.2, 1.2, () => leaf(c, 110));
    for (let i = 0; i < 26; i++) at(c, rnd() * 512, rnd() * 1000, rnd() * 6, 0.5 + rnd() * 0.5, () => star(c, 13, rnd() < 0.5));
  },
  b: (c) => {
    for (const [y, h] of [[90, 150], [330, 120], [560, 90], [800, 110]] as const) at(c, 256, y, 0, 1, () => tribal(c, 512, h));
    for (const y of [200, 214, 440, 452, 650, 662]) c.fillRect(0, y, 512, 6);
  },
  c: (c) => {
    [0, 2, 4, 6].forEach((w, i) => at(c, 256 + (i % 2 ? 30 : -30), 130 + i * 230, -0.1, 1, () => word(c, WORDS[w]!, 98)));
    for (let i = 0; i < 40; i++) at(c, rnd() * 512, rnd() * 1000, rnd() * 6, 0.6 + rnd() * 1.3, () => star(c, 17, rnd() < 0.6));
  },
  d: (c) => {
    at(c, 256, 200, 0, 1, () => geo(c, 600, 380));
    c.fillRect(0, 410, 512, 26);
    c.fillRect(0, 448, 512, 9);
    at(c, 256, 610, 0, 1, () => mandala(c, 130));
    c.fillRect(0, 770, 512, 9);
    c.fillRect(0, 790, 512, 26);
    at(c, 256, 920, 0, 1, () => geo(c, 600, 170));
  },
  e: (c) => {
    for (const [x, y, r, s] of [[110, 180, 0.25, 1.6], [300, 260, -0.2, 1.8], [450, 160, 0.1, 1.3], [140, 520, -0.15, 1.7], [370, 600, 0.3, 1.7], [210, 850, 0.1, 1.6], [430, 880, -0.2, 1.2]] as const) at(c, x, y, r, s, () => feather(c, 190));
  },
  f: (c) => {
    for (const [x, y, r, s] of [[140, 130, 0, 1.5], [370, 270, 1, 1.4], [130, 440, 2, 1.35], [380, 590, 0.5, 1.5], [150, 760, 1.4, 1.3], [380, 900, 0, 1.2]] as const) at(c, x, y, r, s, () => rose(c));
  },
};
const TORSO: Record<string, (c: C, back: boolean) => void> = {
  a: (c, b) => (b ? at(c, 256, 330, 0, 1, () => mandala(c, 190)) : (at(c, 256, 240, 0, 1, () => word(c, "Loyalty", 105)), at(c, 105, 160, 0, 1.1, () => rose(c)), at(c, 410, 160, 1, 1.1, () => rose(c)))),
  b: (c, b) => (at(c, 256, b ? 260 : 210, 0, 1, () => tribal(c, 430, 150)), b && at(c, 256, 430, 0, 1, () => tribal(c, 260, 110))),
  c: (c, b) => (at(c, 256, b ? 220 : 230, 0, 1, () => word(c, b ? "Legacy" : "Blessed", 112)), [90, 170, 256, 342, 422].forEach((x, i) => at(c, x, b ? 330 : 330 - Math.abs(i - 2) * 12, 0, 1, () => star(c, 22, i % 2 === 0)))),
  d: (c, b) => at(c, 256, b ? 330 : 240, 0, 1, () => (b ? geo(c, 330, 330) : mandala(c, 120))),
  e: (c, b) => { for (const s of [-1, 1]) for (let i = 0; i < (b ? 7 : 3); i++) at(c, 256 + s * (50 + i * 26), (b ? 250 : 220) + i * 12, s * (0.35 + i * 0.13), 1.25, () => feather(c, 210)); },
  f: (c, b) => { for (const [x, y] of b ? [[256, 180], [150, 330], [362, 330], [256, 470]] : [[110, 190], [402, 190], [256, 300]]) at(c, x!, y!, x!, 1.35, () => rose(c)); },
};
const make = async (name: string, w: number, h: number, f: (c: C) => void) => {
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [w, h];
  const c = cv.getContext("2d")!;
  c.fillStyle = "#fff";
  c.fillRect(0, 0, w, h);
  c.fillStyle = c.strokeStyle = "#000";
  c.lineCap = c.lineJoin = "round";
  f(c);
  const b = await new Promise<Blob | null>((ok) => cv.toBlob(ok));
  await fetch(`/shot?name=ink-${name}`, { method: "POST", body: b });
};
for (const k of "abcdef") {
  await make(`${k}-limb`, 512, 1024, (c) => {
    // Drawn three times across, so nothing is cut where it meets itself.
    for (const dx of [-512, 0, 512]) (c.save(), c.translate(dx, 0), (seed = k.charCodeAt(0)), LIMB[k]!(c), c.restore());
  });
  await make(`${k}-torso`, 1024, 640, (c) => {
    for (const b of [false, true]) (c.save(), c.beginPath(), c.rect(b ? 512 : 0, 0, 512, 640), c.clip(), c.translate(b ? 512 : 0, 0), (seed = k.charCodeAt(0) + 9), TORSO[k]!(c, b), c.restore());
  });
}
document.title = "done";
