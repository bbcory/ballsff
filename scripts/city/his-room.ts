// City · his own place, up the stairs at Number 14: his shirts on the wall, his trophies in the cabinet, a pair of shoes for every team, all read out of his career
// (src/lib/career/his-place.ts). What he hasn't won stands there as an empty place. A tap on anything says what it is. Behind its door on Coral Street (corner.ts), and by
// itself: /his.html (his-page.ts; ?hour=night). Fits the window, upright or sideways, and turns with the phone.
import * as THREE from "three";
import type { CareerSave, CareerSport } from "@/lib/career/contract";
import { hisPlace, saysOf, type HisPlace, type Shape, WALL } from "@/lib/career/his-place";
import { type CareerCard, listCareers, loadCareer } from "@/lib/career/store";
import { mine } from "./from-career";
import { resolveTeam } from "@/lib/team-identity";
import { soft } from "./room-soft";
import { maker } from "./shoe-room";
import { boards as woodFloor, outside } from "./room-lit";

type Keep = <T extends { dispose(): void }>(o: T) => T;
/** One career, read. (The world is only asked for its past seasons; the league itself isn't loaded for that.) */
export async function readPlace(s: CareerSave, card?: CareerCard | null): Promise<HisPlace> {
  const { world } = s.sport === "nba" ? await import("@/lib/career/nba/world") : await import("@/lib/career/nfl/world");
  const schools = s.sport === "nba" ? (await import("@/lib/career/nba/world/schools")).schoolAb : ((m) => (ab: string) => m.SCHOOL_BY_AB[ab])(await import("@/lib/career/nfl/world/schools"));
  const history = world!.history(s.world), p = s.player, hs = (s.world as { hs?: { c?: string; c2?: string; team?: { c: string; c2: string } } }).hs, last = history.at(-1);
  const gear = p.gear["home"] ?? {};
  return hisPlace({
    sport: s.sport, first: p.first, last: p.last, num: p.num, facts: s.facts, history, shoe: gear["shoeC"], sole: gear["soleC"],
    // (The card says where he is today: a new team counts from the first day.)
    now: card?.ab && !history.some((l) => l.ab === card.ab) ? { ab: card.ab, team: card.team, stage: !last ? "hs" : last.stage === "hs" ? (schools(card.ab)?.name === card.team ? "college" : "pro") : "pro", season: last ? last.season + 1 : Number((s.world as { season?: number }).season ?? (s.world as { year?: number }).year ?? (s.world as { start?: number }).start ?? new Date(s.created).getFullYear()) } : undefined,
    colors: (ab, stage, team) => {
      if (card?.ab === ab && card.team === team) return { c: card.c, c2: card.c2 };
      if (stage === "hs") return hs?.team ?? (hs?.c && hs.c2 ? { c: hs.c, c2: hs.c2 } : null);
      if (stage === "college") return schools(ab) ?? null;
      const t = resolveTeam(team, s.sport);
      return t ? { c: t.primary, c2: t.secondary } : null;
    },
  });
}
/** Every career on this phone: the one he came in from first, then the one played last. (His room can be turned to the others.) */
export async function allPlaces(): Promise<{ card: CareerCard; read: () => Promise<HisPlace | null> }[]> {
  const cards = (await Promise.all((["nba", "nfl"] as CareerSport[]).map((s) => listCareers(s).catch(() => [])))).flat().filter((c) => !!c);
  return mine(cards).map((card) => ({ card, read: async () => ((s) => (s ? readPlace(s, card) : null))(await loadCareer(card.sport, card.slot)) }));
}
const NOBODY: HisPlace = hisPlace({ sport: "nba", first: "", last: "", num: "", facts: [], history: [], colors: () => null });

const GOLD = "#e9b949", DEEP = "#b8822a", GHOST = "#4a5670", WOOD = "#7d5530", PALE = "#b5814c";
const lum = (hex: string) => ((c) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11)(new THREE.Color(hex));
const ink = (c: string) => (lum(c) > 0.35 ? "#15181f" : "#fbf7ee");
const M = (x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === "number" ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
type Maker = ReturnType<typeof maker>;

/** One trophy, standing at (0, 0, 0), about a foot and a half high. `won` or only its place. */
function trophy(k: Maker, shape: Shape, won: boolean, at: THREE.Matrix4) {
  const [a, b, foot] = won ? [GOLD, DEEP, "#2b2f3b"] : [GHOST, GHOST, GHOST];
  const add = (g: THREE.BufferGeometry, c: string, m = new THREE.Matrix4()) => k.add(g, c, at.clone().multiply(m));
  const base = (r = 0.34, h = 0.2) => add(new THREE.CylinderGeometry(r * 0.86, r, h, 14), foot, M(0, h / 2, 0));
  const turned = (pts: [number, number][], c: string, y = 0) => add(new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(r, h)), 20), c, M(0, y, 0));
  if (shape === "cup" || shape === "bigcup") {
    const s = shape === "bigcup" ? 1.35 : 1, up = at.clone().multiply(M(0, 0, 0, 0, 0, 0, s)), put = (g: THREE.BufferGeometry, c: string, m: THREE.Matrix4) => k.add(g, c, up.clone().multiply(m));
    put(new THREE.CylinderGeometry(0.3, 0.36, 0.22, 14), foot, M(0, 0.11, 0));
    put(new THREE.LatheGeometry(([[0.2, 0], [0.09, 0.1], [0.08, 0.32], [0.17, 0.42], [0.36, 0.66], [0.43, 1.06], [0.39, 1.06], [0.02, 0.62]] as const).map(([r, h]) => new THREE.Vector2(r, h)), 22), a, M(0, 0.22, 0));
    for (const q of [-1, 1]) put(new THREE.TorusGeometry(0.2, 0.04, 6, 14, Math.PI * 1.15), b, M(q * 0.42, 1.0, 0, 0, 0, q > 0 ? -Math.PI * 0.6 : Math.PI * 0.45));
  } else if (shape === "man") {
    // (Somebody going up with the ball.)
    base(0.32, 0.3);
    add(new THREE.SphereGeometry(0.13, 12, 9), a, M(0.02, 1.27, 0));
    add(new THREE.CapsuleGeometry(0.13, 0.3, 4, 10), a, M(0, 0.95, 0, 0, 0, -0.1));
    for (const [x, y, r, l] of [[-0.1, 0.56, 0.25, 0.34], [0.12, 0.54, -0.35, 0.3]] as const) add(new THREE.CapsuleGeometry(0.07, l, 4, 8), b, M(x, y, 0, 0, 0, r));
    add(new THREE.CapsuleGeometry(0.052, 0.34, 4, 8), a, M(0.2, 1.33, 0, 0, 0, -0.42));
    add(new THREE.CapsuleGeometry(0.052, 0.26, 4, 8), a, M(-0.2, 1.02, 0.05, 0, 0, 0.8));
    add(new THREE.SphereGeometry(0.13, 12, 9), won ? "#e8735a" : a, M(0.3, 1.6, 0));
  } else if (shape === "star") {
    base(0.3, 0.2);
    add(new THREE.CylinderGeometry(0.05, 0.08, 0.36, 8), b, M(0, 0.38, 0));
    const s = new THREE.Shape();
    for (let i = 0; i < 10; i++) ((r, w) => (i ? s.lineTo(Math.sin(w) * r, Math.cos(w) * r) : s.moveTo(Math.sin(w) * r, Math.cos(w) * r)))(i % 2 ? 0.19 : 0.46, (i / 10) * Math.PI * 2);
    s.closePath();
    add(new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 }), a, M(0, 0.98, -0.06));
  } else if (shape === "plaque") {
    k.add(new THREE.BoxGeometry(0.92, 1.16, 0.09), won ? "#6b4526" : GHOST, at.clone().multiply(M(0, 0.62, -0.05, -0.16)));
    if (won) {
      k.add(new THREE.BoxGeometry(0.7, 0.42, 0.04), a, at.clone().multiply(M(0, 0.4, 0.05, -0.16)));
      k.add(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 18), a, at.clone().multiply(M(0, 0.87, -0.03, Math.PI / 2 - 0.16)));
      for (const y of [0.32, 0.42, 0.51]) k.add(new THREE.BoxGeometry(0.5, 0.025, 0.02), DEEP, at.clone().multiply(M(0, y, 0.08, -0.16)));
    }
  } else if (shape === "ball") {
    base(0.3, 0.24);
    turned([[0.22, 0], [0.1, 0.12], [0.2, 0.28]], b, 0.24);
    add(new THREE.SphereGeometry(0.36, 18, 13), a, M(0, 0.86, 0));
    if (won) for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) add(new THREE.TorusGeometry(0.362, 0.014, 5, 26), DEEP, M(0, 0.86, 0, x, y));
  } else {
    base(0.36, 0.34);
    turned([[0.06, 0.34], [0.2, 0.36], [0.36, 0.46], [0.4, 0.62], [0.2, 0.76], [0.13, 0.84], [0.13, 0.96], [0.001, 0.96]], won ? "#c98a3f" : GHOST);
    add(new THREE.SphereGeometry(0.235, 16, 12), won ? "#d79a4c" : GHOST, M(0, 1.16, 0.01, 0, 0, 0, [0.92, 1.15, 1]));
    if (won) add(new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42), "#8c5a24", M(0, 1.2, -0.02, -0.25, 0, 0, [0.98, 1.12, 1.02])), add(new THREE.ConeGeometry(0.045, 0.12, 6), "#d79a4c", M(0, 1.13, 0.25, Math.PI / 2));
  }
}
/** One shoe from the side, its toe to the right. */
function shoe(k: Maker, c: string, sole: string, trim: string, at: THREE.Matrix4) {
  const cut = (pts: [number, number][], deep: number, color: string, z: number) => {
    const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    k.add(new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 6 }), color, at.clone().multiply(M(0, 0, z - deep / 2)));
  };
  cut([[-0.62, 0.02], [0.66, 0.02], [0.76, 0.12], [0.7, 0.19], [-0.6, 0.19], [-0.68, 0.12]], 0.44, sole, 0);
  cut([[-0.6, 0.2], [0.68, 0.2], [0.7, 0.33], [0.5, 0.42], [0.2, 0.52], [0.02, 0.76], [-0.1, 0.92], [-0.52, 0.94], [-0.6, 0.6]], 0.36, c, 0);
  cut([[-0.4, 0.24], [0.1, 0.24], [0.3, 0.4], [-0.06, 0.4], [-0.34, 0.62], [-0.44, 0.6]], 0.41, trim, 0);
  cut([[-0.54, 0.9], [-0.1, 0.88], [-0.1, 0.97], [-0.54, 1.0]], 0.38, trim, 0);
  for (let i = 0; i < 4; i++) k.add(new THREE.BoxGeometry(0.05, 0.035, 0.3), "#fbf7ee", at.clone().multiply(M(0.02 + i * 0.11, 0.8 - i * 0.105, 0, 0, 0, -0.8)));
}

/** What one can tap: where it hangs in its own piece, how big, what it says. */
interface Thing { x: number; y: number; w: number; h: number; says: [string, string] }
interface Piece { group: THREE.Group; w: number; h: number; things: Thing[] }

/** A picture for flat things: the shirts and the small plates. */
class Sheet {
  readonly cv = document.createElement("canvas");
  readonly c: CanvasRenderingContext2D;
  private x = 0;
  private y = 0;
  private row = 0;
  constructor(readonly w = 2048, readonly h = 1024) {
    [this.cv.width, this.cv.height] = [w, h];
    this.c = this.cv.getContext("2d")!;
  }
  /** Room for something, painted at once with its corner at 0,0; gives where it lies. */
  put(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): [number, number, number, number] {
    if (this.x + w > this.w) [this.x, this.y, this.row] = [0, this.y + this.row + 4, 0];
    const at: [number, number, number, number] = [this.x, this.y, w, h];
    this.c.save();
    this.c.translate(this.x, this.y);
    this.c.beginPath();
    this.c.rect(0, 0, w, h);
    this.c.clip();
    paint(this.c);
    this.c.restore();
    this.x += w + 4;
    this.row = Math.max(this.row, h);
    return at;
  }
  /** A flat thing out of it, `w` by `h` feet, its middle where it is put. */
  quad([x, y, pw, ph]: [number, number, number, number], w: number, h: number, m: THREE.Matrix4): THREE.BufferGeometry {
    const g = new THREE.PlaneGeometry(w, h), uv = g.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * pw) / this.w, 1 - (y + (1 - uv.getY(i)) * ph) / this.h);
    return g.applyMatrix4(m);
  }
}
const fit = (c: CanvasRenderingContext2D, text: string, x: number, y: number, most: number, px: number, weight = 800) => {
  do c.font = `${weight} ${px}px system-ui, sans-serif`; while (c.measureText(text).width > most && (px -= 2) > 11);
  c.fillText(text, x, y);
};

/** The three pieces of furniture, each around its own middle, its foot at 0. */
function pieces(h: HisPlace, night: boolean, keep: Keep): Piece[] {
  const sheet = new Sheet(), flats: THREE.BufferGeometry[][] = [[], [], []], makers = [maker(night), maker(night), maker(night)] as const, things: Thing[][] = [[], [], []];
  const plate = (text: string, won: boolean) => sheet.put(236, 44, (c) => {
    c.fillStyle = won ? "#e9b949" : "#39435a";
    c.fillRect(0, 0, 236, 44);
    c.fillStyle = won ? "#2a1c08" : "#aab4ca";
    c.textAlign = "center";
    c.textBaseline = "middle";
    fit(c, text, 118, 24, 224, 36, 800);
  });
  // ── his shirts ──
  const SW = 2.05, SH = 2.5, wallW = 3 * SW + 0.5, wallH = 2 * SH + 0.45;
  for (let i = 0; i < WALL; i++) {
    const s = h.shirts[i], x = (i % 3 - 1) * (SW + 0.12), y = wallH - 0.1 - SH / 2 - Math.floor(i / 3) * (SH + 0.16), k = makers[0], next = h.next[i - h.shirts.length];
    k.box(x - SW / 2, x + SW / 2, y - SH / 2, y + SH / 2, 0, 0.12, s ? "#2a2118" : "#39435a");
    const art = sheet.put(328, 400, (c) => {
      c.fillStyle = s ? "#efe2c8" : "#26304a";
      c.fillRect(0, 0, 328, 400);
      const shirt = () => {
        c.beginPath();
        // (Football has sleeves.)
        const sleeves = h.sport === "nfl" ? [[108, 40], [132, 40], [146, 66], [164, 72], [182, 66], [196, 40], [220, 40], [262, 62], [300, 142], [262, 164], [250, 142], [250, 330], [78, 330], [78, 142], [66, 164], [28, 142], [66, 62]] as const : null;
        for (const [q, [px, py]] of (sleeves ?? ([[104, 40], [128, 40], [136, 74], [164, 92], [192, 74], [200, 40], [224, 40], [236, 96], [262, 132], [262, 330], [66, 330], [66, 132], [92, 96]] as const)).entries()) q ? c.lineTo(px, py) : c.moveTo(px, py);
        c.closePath();
      };
      c.textAlign = "center";
      if (!s) {
        shirt();
        c.setLineDash([12, 10]);
        c.lineWidth = 4;
        c.strokeStyle = "#7483a6";
        c.stroke();
        c.fillStyle = "#aab4ca";
        if (next) fit(c, next, 164, 374, 300, 26, 700);
        return;
      }
      shirt();
      c.fillStyle = s.c;
      c.fill();
      c.lineWidth = 11;
      c.lineJoin = "round";
      c.strokeStyle = lum(s.c2) < 0.02 && lum(s.c) < 0.05 ? "#f3e6cc" : s.c2;
      c.stroke();
      c.fillStyle = ink(s.c);
      fit(c, h.last.toUpperCase(), 164, h.sport === "nfl" ? 124 : 146, h.sport === "nfl" ? 160 : 176, 30);
      c.font = "900 132px system-ui, sans-serif";
      c.lineWidth = 9;
      c.strokeStyle = ink(s.c) === "#fbf7ee" ? "#0008" : "#fff8";
      c.strokeText(s.num, 164, 270);
      c.fillText(s.num, 164, 270);
      c.fillStyle = "#2a2118";
      fit(c, s.ab, 60, 376, 90, 30);
      c.textAlign = "right";
      fit(c, s.from === s.to ? String(s.from) : `${s.from} – ${s.to}`, 312, 376, 190, 26, 600);
    });
    flats[0]!.push(sheet.quad(art, SW - 0.16, SH - 0.16, M(x, y, 0.13)));
    things[0]!.push({ x, y, w: SW, h: SH, says: s ? saysOf.shirt(s) : [next ?? "An empty place", next ? "Its shirt goes here." : h.over ? "You never needed it." : "For the next team, if there is one."] });
  }
  // ── the cabinet ──
  const CW = 1.34, CH = 2.45, cabW = 5 * CW + 0.3, cabH = 2 * CH + 0.35, k = makers[1];
  k.box(-cabW / 2, cabW / 2, 0, cabH, -0.1, 0, "#2c364f");
  for (const y of [0, CH + 0.1, cabH - 0.12]) k.box(-cabW / 2, cabW / 2, y, y + 0.12, 0, 1.15, WOOD);
  for (const x of [-cabW / 2, cabW / 2 - 0.12]) k.box(x, x + 0.12, 0, cabH, 0, 1.15, WOOD);
  for (const y of [CH + 0.08, cabH - 0.14]) k.box(-cabW / 2 + 0.2, cabW / 2 - 0.2, y - 0.03, y, 0.1, 0.2, "#ffe2a6", true);
  h.trophies.forEach((t, i) => {
    const x = (i % 5 - 2) * CW, y = i < 5 ? CH + 0.22 : 0.12, won = t.years.length > 0;
    trophy(k, t.shape, won, M(x, y + 0.32, 0.5, 0, 0, 0, t.shape === "bigcup" ? 0.95 : 1.08));
    k.box(x - 0.6, x + 0.6, y, y + 0.32, 0.2, 0.92, won ? "#3a2a1a" : "#313c56");
    flats[1]!.push(sheet.quad(plate(won && t.years.length > 1 ? `${t.short} ×${t.years.length}` : t.short, won), 1.2, 0.28, M(x, y + 0.16, 0.93)));
    things[1]!.push({ x, y: y + 1.1, w: CW, h: CH, says: saysOf.trophy(t) });
  });
  // ── his shoes ──
  const PW = 2.1, PH = 1.62, shW = 3 * PW + 0.3, shH = 2 * PH + 0.2, q = makers[2];
  q.box(-shW / 2, shW / 2, 0, shH, -0.1, 0, "#2c364f");
  for (const y of [0, PH, shH - 0.1]) q.box(-shW / 2, shW / 2, y, y + 0.1, 0, 1.1, PALE);
  for (const x of [-shW / 2, shW / 2 - 0.1]) q.box(x, x + 0.1, 0, shH, 0, 1.1, PALE);
  for (let i = 0; i < WALL; i++) {
    const s = h.shirts[i], x = (i % 3 - 1) * PW, y = (i < 3 ? PH : 0) + 0.1;
    if (s) for (const [dx, z] of [[0.14, 0.32], [-0.1, 0.8]] as const) shoe(q, h.shoe.c, h.shoe.sole, s.c, M(x + dx, y, z, 0, 0.12, 0, 0.98));
    else q.add(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 22), GHOST, M(x, y + 0.03, 0.55));
    flats[2]!.push(sheet.quad(plate(s ? s.ab : i === h.shirts.length && !h.over ? "Next" : "", !!s), 1.5, 0.28, M(x, y + 0.02, 1.13)));
    things[2]!.push({ x, y: y + 0.7, w: PW, h: PH, says: s ? saysOf.shoes(s) : ["An empty place", h.over ? "No pair was needed for it." : "For the pair you wear next."] });
  }
  const map = keep(new THREE.CanvasTexture(sheet.cv));
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const flat = keep(new THREE.MeshBasicMaterial({ map, color: night ? "#b9b2c8" : "#ffffff", toneMapped: false }));
  return ([[wallW, wallH], [cabW, cabH], [shW, shH]] as const).map(([w, hh], i) => {
    const group = new THREE.Group().add(makers[i]!.mesh(keep));
    for (const g of flats[i]!) group.add(new THREE.Mesh(keep(g), flat));
    return { group, w, h: hh, things: things[i]! };
  });
}

const CSS = `
*{box-sizing:border-box;margin:0;-webkit-tap-highlight-color:transparent;user-select:none;-webkit-user-select:none}
canvas{display:block;position:absolute;inset:0}
.top{position:absolute;left:0;right:0;top:0;display:flex;gap:8px;align-items:center;padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left));font:700 15px system-ui,sans-serif;color:#f6efe0}
.top b{font-size:clamp(16px,4.8vw,21px);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-shadow:0 2px 6px #000}
button{min-height:44px;border:0;border-radius:12px;padding:0 16px;font:700 15px system-ui,sans-serif;background:#0d1320d9;color:#f6efe0;cursor:pointer}
.says{position:absolute;left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));width:min(92vw,430px);min-height:58px;border-radius:14px;padding:10px 16px;background:#0d1320e8;color:#f6efe0;font:500 15px/1.3 system-ui,sans-serif;text-align:center}
.says b{display:block;font-size:16px;font-weight:800;color:#f0b84a}
@media (orientation:landscape) and (max-height:430px){.says{min-height:0;padding:7px 16px;font-size:14px;width:min(60vw,430px);bottom:max(6px,env(safe-area-inset-bottom))}.says b{display:inline;font-size:14px;margin-right:6px}button{min-height:40px}}
`;
/** The room, opened inside `host`, in a sealed box so its looks touch nothing outside. `out`: he tapped Street. The answer closes it again. */
export async function hisRoom(host: HTMLElement, out: () => void, night: boolean, given?: HisPlace[]): Promise<() => void> {
  const shell = document.createElement("div");
  shell.style.cssText = `position:fixed;inset:0;z-index:30;background:${night ? "#10182c" : "#27466a"};touch-action:manipulation`;
  const sh = shell.attachShadow({ mode: "open" }), el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "") => Object.assign(document.createElement(tag), { className: cls });
  const canvas = el("canvas"), top = el("div", "top"), name = el("b"), says = el("div", "says"), leave = el("button"), other = el("button");
  leave.textContent = "Street";
  says.setAttribute("role", "status");
  top.append(leave, name, other);
  sh.append(Object.assign(document.createElement("style"), { textContent: CSS }), canvas, top, says);
  const list = given ? given.map((p) => ({ read: async () => p as HisPlace | null })) : await allPlaces();
  const r = new THREE.WebGLRenderer({ canvas, antialias: true });
  r.debug.checkShaderErrors = false;
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const cam = new THREE.PerspectiveCamera(26, 1, 0.5, 120), scene = new THREE.Scene();
  let trash: { dispose(): void }[] = [], now: Piece[] = [], at = 0, asked = 0, dead = false;
  const mark = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.56, 4, 1, Math.PI / 4), new THREE.MeshBasicMaterial({ color: "#f0b84a", transparent: true, opacity: 0.95, toneMapped: false, depthTest: false }));
  mark.renderOrder = 9;
  const say = ([a, b]: [string, string]) => says.replaceChildren(Object.assign(document.createElement("b"), { textContent: a }), b);
  const draw = () => !dead && r.render(scene, cam);
  /** Upright one over the other, sideways side by side; the camera as near as all of it allows. */
  const lay = () => {
    const [w, h] = [shell.clientWidth, shell.clientHeight];
    if (!w || !h || !now.length) return;
    r.setSize(w, h, false);
    canvas.style.cssText = `width:${w}px;height:${h}px`;
    const upright = h > w, [wall, cab, shoes] = now as [Piece, Piece, Piece], GAP = 0.45;
    if (upright) {
      let y = 0.35;
      for (const p of [shoes, cab, wall]) p.group.position.set(0, y, 0), (y += p.h + GAP);
    } else {
      for (const [p, x] of [[wall, -(cab.w + wall.w) / 2 - GAP], [cab, 0], [shoes, (cab.w + shoes.w) / 2 + GAP]] as const) p.group.position.set(x, p === shoes ? 0.9 : 0.35, 0);
    }
    const tall = upright ? wall.group.position.y + wall.h : Math.max(wall.h, cab.h) + 0.35, wide = upright ? cab.w : wall.w + cab.w + shoes.w + GAP * 2;
    // (The buttons on top and the words at the bottom cover a strip each: what is shown lies between them.)
    const [over, under] = [58 / h, (upright ? 92 : 54) / h], free = 1 - over - under, half = Math.tan((cam.fov * Math.PI) / 360);
    cam.aspect = w / h;
    const need = Math.max((tall + 0.3) / free / (2 * half), (wide + 0.35) / cam.aspect / (2 * half)) + 1.1, seen = 2 * (need - 1.1) * half, mid = tall / 2 + 0.05 + ((over - under) / 2) * seen;
    cam.position.set(0, mid, need);
    cam.lookAt(0, mid, 0);
    cam.updateProjectionMatrix();
    draw();
  };
  const show = async (i: number) => {
    const n = ++asked, p = (await list[i]?.read().catch(() => null)) ?? NOBODY;
    if (dead || n !== asked) return;
    for (const o of trash) o.dispose();
    trash = [];
    scene.clear();
    const keep: Keep = (o) => (trash.push(o), o);
    // The room round it: a painted wall, a skirting, boards, a rug, a ball of his game.
    const k = maker(night);
    k.box(-30, 30, -6, 30, -0.7, -0.12, "#3f6f86");
    k.box(-30, 30, 0, 0.42, -0.12, 0.02, "#efe2c8");
    k.box(-30, 30, -0.4, 0, -0.12, 14, "#c99e66");
    for (let x = -30; x < 30; x += 1.4) k.box(x, x + 0.04, 0, 0.01, 0, 14, "#a97f4b");
    if (p.sport === "nfl") k.add(new THREE.SphereGeometry(0.42, 16, 12), "#7a3f1d", M(3.75, 0.3, 2.2, 0, 0.5, 0.1, [1.5, 0.75, 0.75]));
    else k.add(new THREE.SphereGeometry(0.4, 18, 13), "#d9702e", M(3.75, 0.4, 2.2)), [0, Math.PI / 2].forEach((a) => k.add(new THREE.TorusGeometry(0.402, 0.014, 5, 26), "#2a1a10", M(3.75, 0.4, 2.2, a, 0.5)));
    scene.add(k.mesh(keep), mark);
    mark.visible = false;
    now = pieces(p, night, keep);
    for (const q of now) scene.add(q.group);
    name.textContent = p.name.trim() || "Your place";
    const won = p.trophies.filter((t) => t.years.length).length;
    say(p === NOBODY || !p.last ? ["All of this is still empty", "Play a career, and it fills up by itself."] : [won ? `${won} of ${p.trophies.length} trophies` : "The shelves are waiting", p.more > 0 ? `${p.shirts.length} shirts on the wall, ${p.more} more in the closet. Tap anything.` : "Tap anything to see what it is."]);
    other.style.display = list.length > 1 ? "" : "none";
    other.textContent = "Next";
    other.setAttribute("aria-label", "Your next career");
    lay();
  };
  const ray = new THREE.Raycaster(), wall = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.5), hit = new THREE.Vector3();
  canvas.addEventListener("pointerup", (e) => {
    const b = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam);
    if (!ray.ray.intersectPlane(wall, hit)) return;
    for (const p of now)
      for (const t of p.things) {
        const [x, y] = [hit.x - p.group.position.x - t.x, hit.y - p.group.position.y - t.y];
        if (Math.abs(x) > t.w / 2 || Math.abs(y) > t.h / 2) continue;
        say(t.says);
        mark.visible = true;
        mark.position.set(p.group.position.x + t.x, p.group.position.y + t.y, 0.95);
        mark.scale.set((t.w * 0.97) / 0.79, (t.h * 0.97) / 0.79, 1);
        return void draw();
      }
  });
  leave.onclick = () => out();
  other.onclick = () => void show((at = (at + 1) % list.length));
  host.append(shell);
  await show(0);
  const watch = new ResizeObserver(lay);
  watch.observe(shell);
  return () => {
    dead = true;
    watch.disconnect();
    for (const o of trash) o.dispose();
    mark.geometry.dispose();
    (mark.material as THREE.Material).dispose();
    r.dispose();
    // (Handed back at once: a phone runs out after a few, and the street wants its own back.)
    r.forceContextLoss();
    shell.remove();
  };
}

/** For walking about in it (his-walk.ts): the three pieces with where their things are, and the career played last. */
export const roomPieces = pieces;
export const latestPlace = async (): Promise<HisPlace> => (await (await allPlaces())[0]?.read().catch(() => null)) ?? NOBODY;

// ── the room to walk about in ───────────────────────────────────────────
// How it looks, and where its things stand. Walking, the camera, the door and the taps are elsewhere (your-place.ts). Feet; the
// middle of the floor is (0, 0), the door is in the +z wall.
export interface Place {
  group: THREE.Group;
  /** What a tap can ask about: `x`, `z` where one stands to look at it, `y` how high it is. */
  spots: { x: number; y: number; z: number; says: [string, string] }[];
  /** Where his middle may be. */
  bounds: { x0: number; x1: number; z0: number; z1: number };
  /** What is in the way. */
  boxes: { x0: number; x1: number; z0: number; z1: number }[];
  /** Two places of five feet by five with nothing in them: career scenes play there. */
  stands: [{ x: number; z: number }, { x: number; z: number }];
  dispose(): void;
}
/** Half the room across and deep; its walls and furniture as what is in his way. */
const [HALF_W, HALF_D] = [8.25, 7];
export const FURNITURE: Pick<Place, "bounds" | "boxes"> = {
  bounds: { x0: -HALF_W + 0.6, x1: HALF_W - 0.6, z0: -HALF_D + 0.6, z1: HALF_D - 0.6 },
  boxes: [
    { x0: -HALF_W, x1: -6.9, z0: -4.7, z1: 2.5 }, { x0: 7.0, x1: HALF_W, z0: -4.5, z1: 2.5 }, { x0: -HALF_W, x1: -2.6, z0: 3.5, z1: HALF_D }, { x0: 2.5, x1: 4.6, z0: 3, z1: 6.3 },
    { x0: 6.9, x1: HALF_W, z0: 2.8, z1: 6.6 }, { x0: 0.5, x1: 7.2, z0: -HALF_D, z1: -5.1 }, { x0: -2.35, x1: 3.35, z0: -1.7, z1: -0.1 }, { x0: -0.6, x1: 1.6, z0: -2.2, z1: 0.4 }, { x0: -7.9, x1: -6.9, z0: -6.5, z1: -5.5 }, { x0: 7.2, x1: HALF_W, z0: -6.2, z1: -5 },
  ],
};
export function buildPlace(p: HisPlace, night: boolean): Place {
  const trash: { dispose(): void }[] = [], keep: Keep = (o) => (trash.push(o), o);
  const group = new THREE.Group(), k = maker(false), glow = maker(false);
  const [W, D, H] = [HALF_W, HALF_D, 9];
  const trim = "#efe2c8", CORAL = "#c8423a", NAVY = "#27324f", TEAL = "#2c7f86";
  /** A box cut small, so the light can fall across it. */
  const slab = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string) => {
    const n = (v: number) => Math.max(1, Math.ceil(v / 0.7));
    k.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, n(x1 - x0), n(y1 - y0), n(z1 - z0)), c, M((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), true);
  };
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string) => k.box(x0, x1, y0, y1, z0, z1, c);
  const lit = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string) => glow.box(x0, x1, y0, y1, z0, z1, c, true);
  // Floor of boards, each its own tone, a joint here and there; ceiling; four walls with a skirting and a cornice.
  const boards = ["#b98a55", "#c49560", "#ae7f4c", "#bd9059"];
  // (One floor, on past the doorway: walked in, the camera stands out there with that wall cut away, and sees it run to its feet.)
  const under = maker(false), ON = D + 14;
  const plank = (x0: number, x1: number, y0: number, y1: number, c: string) => under.add(new THREE.BoxGeometry(x1 - x0, y1 - y0, ON + D, 1, 1, Math.ceil((ON + D) / 0.7)), c, M((x0 + x1) / 2, (y0 + y1) / 2, (ON - D) / 2), true);
  for (let i = 0, x = -W; x < W - 0.01; x += 1.1, i++) {
    const x1 = Math.min(W, x + 1.1), cut = -D + 2 + ((i * 53) % 100) / 10;
    plank(x, x1, -0.4, 0, boards[i % 4]!);
    plank(x, x + 0.035, 0, 0.006, "#7d5530");
    under.box(x, x1, 0, 0.007, cut, cut + 0.04, "#7d5530");
  }
  slab(-W, W, H, H + 0.4, -D, D, "#efe6d4");
  slab(-W, W, 0, H, -D - 0.4, -D, "#56879c");
  slab(-W, W, 0, H, D, D + 0.4, "#56879c");
  slab(-W - 0.4, -W, 0, H, -D, D, "#4c7a8f");
  slab(W, W + 0.4, 0, H, -D, D, "#4c7a8f");
  for (const [y0, y1] of [[0, 0.42], [H - 0.3, H]] as const) {
    slab(-W, W, y0, y1, -D, -D + 0.1, trim);
    slab(-W, W, y0, y1, D - 0.1, D, trim);
    slab(-W, -W + 0.1, y0, y1, -D, D, trim);
    slab(W - 0.1, W, y0, y1, -D, D, trim);
  }
  // A rug under the middle of the room.
  slab(-4.4, 4.4, 0.008, 0.03, -2.4, 3, CORAL);
  slab(-4, 4, 0.03, 0.04, -2, 2.6, "#e9d9b4");
  slab(-3.6, 3.6, 0.04, 0.05, -1.6, 2.2, TEAL);
  // The lamp overhead (a shade on a short cord) and the one in the corner.
  lit(-0.03, 0.03, H - 0.9, H, -0.03, 0.03, "#2b2f36");
  glow.add(new THREE.CylinderGeometry(0.55, 1.15, 0.7, 20), night ? "#ffd58a" : "#f0b84a", M(0, H - 1.2, 0), true);
  glow.add(new THREE.SphereGeometry(0.4, 14, 10), night ? "#fff0c4" : "#fbf4e0", M(0, H - 1.55, 0), true);
  box(-7.5, -7.3, 0, 4.8, -6.1, -5.9, "#2b2f36");
  glow.add(new THREE.CylinderGeometry(0.45, 0.8, 1.2, 18), night ? "#ffd98a" : "#f0b84a", M(-7.4, 5.2, -6), true);
  // The door, its frame and its knob; coat hooks beside it.
  box(-2, 2, 0, 7.9, D - 0.14, D, trim);
  box(-1.7, 1.7, 0, 7.6, D - 0.22, D - 0.14, "#1f6f74");
  for (const [y0, y1] of [[0.8, 3.4], [4.2, 6.9]] as const) box(-1.2, 1.2, y0, y1, D - 0.25, D - 0.22, "#2a8a8c");
  box(1.1, 1.4, 3.6, 3.9, D - 0.45, D - 0.22, GOLD);
  box(2.9, 6.1, 5.6, 5.9, D - 0.2, D, WOOD);
  for (const [x, c] of [[3.4, CORAL], [4.5, NAVY], [5.6, "#f0b84a"]] as const) box(x - 0.4, x + 0.4, 3.4, 5.6, D - 0.5, D - 0.2, c);
  // Posters: two on the door wall, one over the bed, one over the television, and pictures pinned by the window.
  const poster = (on: "front" | "left" | "right" | "back", at: number, y: number, w: number, h: number, c: string, d: string) => {
    const lay = (dw: number, y0: number, y1: number, t: number, col: string) => {
      if (on === "front") box(at - dw, at + dw, y0, y1, D - t, D, col);
      else if (on === "back") box(at - dw, at + dw, y0, y1, -D, -D + t, col);
      else if (on === "left") box(-W, -W + t, y0, y1, at - dw, at + dw, col);
      else box(W - t, W, y0, y1, at - dw, at + dw, col);
    };
    lay(w / 2, y - h / 2, y + h / 2, 0.05, "#f6efe2");
    lay(w / 2 - 0.15, y - h / 2 + 0.15, y + h / 2 - 0.15, 0.08, c);
    lay(w / 5, y - h / 8, y + h / 5, 0.1, d);
    lay(w / 3, y - h / 3, y - h / 4, 0.1, "#f6efe2");
  };
  poster("front", -5.8, 5.6, 2.2, 3.1, "#e8735a", "#f0b84a");
  poster("front", -3.3, 5.2, 1.8, 2.5, NAVY, CORAL);
  poster("left", 5.1, 5.2, 2.2, 3, "#f0b84a", NAVY);
  poster("right", 4.6, 6.6, 2.6, 1.9, TEAL, "#e8735a");
  poster("right", 1.6, 6.8, 1.6, 1.9, CORAL, trim);
  // The window's frame (what is seen through it is painted, below).
  box(2, 7.6, 3, 7.8, -D, -D + 0.12, trim);
  // The bed along the door wall, its head in the left corner: a blanket half thrown back.
  box(-8.2, -2.6, 0, 1.0, 3.5, 6.9, WOOD);
  box(-8.1, -2.7, 1.0, 1.7, 3.6, 6.8, "#f6efe2");
  box(-6.6, -2.65, 1.1, 1.85, 3.55, 6.85, CORAL);
  box(-6.9, -6.4, 1.7, 1.95, 3.55, 6.85, "#e8735a");
  box(-7.9, -6.9, 1.7, 2.2, 4.2, 6.2, "#fbf7ee");
  box(-8.25, -8.05, 0, 3.2, 3.5, 6.9, PALE);
  // A sofa with its back to the door side of the room, looking at the television.
  box(2.5, 4.6, 0.25, 1.35, 3, 6.3, "#3d5a80");
  box(2.5, 3.2, 1.35, 3.0, 3, 6.3, "#35507a");
  for (const z of [3, 5.85]) box(2.5, 4.6, 0.25, 2.0, z, z + 0.45, "#35507a");
  for (const z of [3.5, 4.7]) box(3.2, 4.55, 1.35, 1.6, z, z + 1.1, "#4a6a94");
  k.add(new THREE.BoxGeometry(0.35, 0.95, 0.95), "#f0b84a", M(3.4, 2.05, 5.25, 0.15, 0, -0.25));
  // The television on its low cupboard, the right wall by the door.
  box(6.9, 8.2, 0, 1.6, 2.8, 6.6, WOOD);
  for (const z of [3.6, 5.8]) box(6.84, 6.9, 0.65, 1.0, z - 0.3, z + 0.3, GOLD);
  box(7.6, 7.9, 1.6, 2.3, 4.4, 5.0, "#1b1e26");
  box(7.55, 7.85, 2.2, 4.8, 3.0, 6.4, "#14161d");
  lit(7.52, 7.55, 2.4, 4.6, 3.2, 6.2, night ? "#6fb6e0" : "#31506e");
  lit(7.5, 7.52, 2.4, 3.0, 3.2, 6.2, "#c99e66");
  lit(7.49, 7.5, 3.4, 3.9, 4.4, 4.8, "#e8735a");
  // The kitchen corner under the window, and a table under the lamp: where people sit and talk (home-tales.ts).
  const CAB = "#e9d9b4", TOP = "#7d5530", STEEL = "#aeb9c2";
  slab(2.15, 7.1, 0.3, 2.6, -6.98, -5.2, CAB); slab(2.05, 7.2, 2.6, 2.8, -7, -5.1, TOP); box(2.2, 7.05, 0, 0.3, -6.9, -5.35, "#2b2f36");
  for (const x of [2.25, 3.45, 5.95]) { box(x, x + 1.1, 0.5, 2.45, -5.2, -5.14, "#f3e6c8"); box(x + 0.85, x + 0.95, 1.5, 1.95, -5.14, -5.08, GOLD); }
  // The stove, a pot on it, the sink with its tap.
  slab(4.65, 5.85, 0.3, 2.62, -5.22, -5.1, "#f6efe2"); box(4.8, 5.7, 0.8, 1.8, -5.1, -5.07, "#2b2f36"); box(4.75, 5.75, 2.05, 2.14, -5.1, -5.0, STEEL);
  box(4.65, 5.85, 2.8, 2.84, -6.7, -5.25, "#2b2f36");
  k.add(new THREE.CylinderGeometry(0.42, 0.4, 0.55, 18), CORAL, M(5.25, 3.12, -5.95)); k.add(new THREE.CylinderGeometry(0.44, 0.44, 0.06, 18), "#e8735a", M(5.25, 3.42, -5.95)); k.add(new THREE.SphereGeometry(0.08, 8, 6), GOLD, M(5.25, 3.5, -5.95));
  box(2.75, 4.05, 2.8, 2.84, -6.5, -5.45, STEEL); box(2.85, 3.95, 2.82, 2.85, -6.4, -5.55, "#6d7a86");
  k.add(new THREE.CylinderGeometry(0.05, 0.06, 0.75, 8), STEEL, M(3.4, 3.15, -6.62)); k.add(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 8), STEEL, M(3.4, 3.5, -6.4, Math.PI / 2));
  k.add(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 12), TEAL, M(6.4, 2.98, -5.7)); k.add(new THREE.CylinderGeometry(0.3, 0.2, 0.22, 14), "#f0b84a", M(6.7, 2.91, -6.3));
  // The fridge, with a list and two magnets on it.
  slab(0.55, 1.95, 0.1, 5.7, -6.98, -5.3, "#f6efe2"); box(0.6, 1.9, 3.75, 3.8, -5.32, -5.27, "#9aa3ad"); for (const [y0, y1] of [[2.6, 3.6], [3.95, 4.7]] as const) box(0.68, 0.76, y0, y1, -5.3, -5.18, STEEL);
  box(1.05, 1.65, 4.2, 5.1, -5.3, -5.27, "#fbf0c8"); box(1.3, 1.4, 5.02, 5.12, -5.28, -5.24, CORAL); box(1.1, 1.7, 2.7, 3.3, -5.3, -5.27, "#cfe3ea"); box(1.35, 1.45, 3.2, 3.3, -5.28, -5.24, TEAL);
  // The table, two chairs, the phone in the middle.
  k.add(new THREE.CylinderGeometry(1.5, 1.5, 0.14, 28), PALE, M(0.5, 2.42, -0.9)); k.add(new THREE.CylinderGeometry(0.14, 0.2, 2.3, 10), WOOD, M(0.5, 1.2, -0.9)); k.add(new THREE.CylinderGeometry(0.7, 0.8, 0.1, 18), WOOD, M(0.5, 0.1, -0.9));
  k.add(new THREE.BoxGeometry(0.36, 0.06, 0.72), "#14161d", M(0.5, 2.52, -0.7, 0, 0.4, 0)); lit(0.42, 0.58, 2.55, 2.56, -0.9, -0.5, "#bfe6ff");
  k.add(new THREE.CylinderGeometry(0.15, 0.13, 0.34, 12), CORAL, M(1.2, 2.66, -1.5)); k.add(new THREE.CylinderGeometry(0.34, 0.2, 0.2, 16), "#fbf7ee", M(-0.35, 2.58, -1.3));
  for (const q of [-1, 1]) { const x = 0.5 + q * 2.2; box(x - 0.65, x + 0.65, 1.42, 1.58, -1.55, -0.25, WOOD); box(x + q * 0.5 - 0.08, x + q * 0.5 + 0.08, 1.58, 3.3, -1.55, -0.25, WOOD); for (const dx of [-0.55, 0.45]) for (const dz of [-1.5, -0.4]) box(x + dx, x + dx + 0.1, 0, 1.42, dz, dz + 0.1, WOOD); }
  // Clothes where he dropped them.
  for (const [x, y, z, r, c, sy] of [[-5.3, 0.22, -5.4, 0.62, NAVY, 0.45], [-4.7, 0.3, -5.6, 0.5, CORAL, 0.55], [-5.0, 0.55, -5.45, 0.42, "#f6efe2", 0.4], [-4.3, 0.15, -5.0, 0.4, "#8a93a3", 0.35], [-2.0, 0.1, 3.1, 0.45, "#f0b84a", 0.22]] as const)
    k.add(new THREE.IcosahedronGeometry(r, 1), c, M(x, y, z, 0, x, 0, [1.25, sy, 1]));
  // A plant in the corner by the shoes.
  k.add(new THREE.CylinderGeometry(0.42, 0.3, 0.8, 14), "#e8735a", M(7.7, 0.4, -5.6));
  for (const [dx, y, dz, r] of [[0, 1.5, 0, 0.62], [0.36, 1.25, 0.2, 0.42], [-0.34, 1.35, -0.1, 0.44], [0.05, 2.15, 0, 0.42]] as const)
    k.add(new THREE.IcosahedronGeometry(r, 1), "#3f8f4d", M(7.7 + dx * 0.6, y, -5.6 + dz));
  // Under the shoe shelves, and a ball of his game.
  box(7.1, W, 0, 0.6, -4.4, 2.4, PALE);
  if (p.sport === "nfl") k.add(new THREE.SphereGeometry(0.42, 16, 12), "#7a3f1d", M(-3.2, 0.32, -5.6, 0, 0.5, 0.1, [1.5, 0.75, 0.75]));
  else k.add(new THREE.SphereGeometry(0.45, 18, 13), "#d9702e", M(-3.2, 0.45, -5.6));
  const floor = [under.mesh(keep), woodFloor(keep, night ? "#7d6a6a" : "#e8cfa6", -W, W, -D, ON, 0.007)];
  for (const m of floor) m.name = "floor";
  group.add(k.mesh(keep), glow.mesh(keep), ...floor);

  const glass = outside(keep, night, 5, 4.2, 0.4, "up");
  glass.position.set(4.8, 5.4, -D + 0.14);
  const bars = maker(false);
  bars.box(4.73, 4.87, 3.3, 7.5, -D + 0.14, -D + 0.2, trim, true);
  bars.box(2.3, 7.3, 5.33, 5.47, -D + 0.14, -D + 0.2, trim, true);
  bars.box(1.95, 7.65, 2.85, 3.1, -D, -D + 0.55, trim, true);
  for (const x of [1.75, 7.25]) bars.box(x, x + 0.6, 3.2, 8.1, -D + 0.14, -D + 0.34, CORAL);
  bars.box(1.6, 8.0, 8.05, 8.2, -D + 0.14, -D + 0.3, "#2b2f36", true);
  group.add(glass, bars.mesh(keep));

  // His three pieces of furniture: shirts on the back wall, the cabinet on the left, shoes on the right.
  const [shirts, cab, shoes] = pieces(p, false, keep) as [Piece, Piece, Piece];
  shirts.group.position.set(-2.9, 2, -D + 0.12);
  cab.group.position.set(-W + 0.12, 0.02, -1.1);
  cab.group.rotation.y = Math.PI / 2;
  shoes.group.position.set(W - 0.12, 0.6, -1);
  shoes.group.rotation.y = -Math.PI / 2;
  const spots: Place["spots"] = [];
  for (const piece of [shirts, cab, shoes]) {
    group.add(piece.group);
    piece.group.updateMatrixWorld(true);
    for (const t of piece.things) {
      const at = piece.group.localToWorld(new THREE.Vector3(t.x, t.y, 0)), front = piece.group.localToWorld(new THREE.Vector3(t.x, 0, 2.6));
      spots.push({ x: front.x, y: at.y, z: front.z, says: t.says });
    }
  }
  // The light, painted into every corner of every thing but what shines itself: a warm pool under the lamp overhead and round the
  // one in the corner, daylight from the window, and dusk where two walls (or a wall and the floor) meet.
  const near = (x: number, y: number, z: number, at: [number, number, number], r: number) => Math.max(0, 1 - Math.hypot(x - at[0], y - at[1], z - at[2]) / r) ** 1.4;
  const shade = (x: number, y: number, z: number, out: number[]) => {
    const d = [W - Math.abs(x), z > D ? 9 : D - Math.abs(z), Math.min(y, H - y)].sort((a, b) => a - b);
    const corner = 1 - 0.34 * Math.max(0, 1 - Math.max(0, d[1]!) / 2.6);
    const top = near(x, y, z, [0, 7.2, 0], 12.5), lamp = near(x, y, z, [-6.9, 5, -5.6], 7), win = near(x, y, z, [4.6, 4.5, -5.6], 9);
    // (A little unevenness, as paint and wood have.)
    const grain = 1 + 0.035 * Math.sin(x * 5.1 + z * 3.7) * Math.sin(y * 4.3 + x * 2.9 - z * 4.6);
    for (let j = 0; j < 3; j++) {
      const l = night ? [0.24, 0.25, 0.4][j]! + top * [1.15, 0.82, 0.48][j]! + lamp * [1.0, 0.62, 0.26][j]! + win * [0.02, 0.06, 0.18][j]!
        : [0.66, 0.68, 0.74][j]! + top * [0.42, 0.32, 0.18][j]! + lamp * [0.16, 0.1, 0.04][j]! + win * [0.55, 0.48, 0.34][j]!;
      out[j] = Math.min(1.25, l) * corner * grain;
    }
  };
  const still = new Set<THREE.Object3D>([group.children[1]!]);
  group.updateMatrixWorld(true);
  const v = new THREE.Vector3(), l = [1, 1, 1];
  group.traverse((o) => {
    const m = o as THREE.Mesh, col = m.geometry?.getAttribute("color"), at = m.geometry?.getAttribute("position");
    if (!m.isMesh || !col || still.has(o) || (m.material as THREE.MeshBasicMaterial).map) return;
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld);
      shade(v.x, v.y, v.z, l);
      col.setXYZ(i, col.getX(i) * l[0]!, col.getY(i) * l[1]!, col.getZ(i) * l[2]!);
    }
  });
  // What stands on the floor throws a shadow on it; the window and the lamps lay light on it.
  const flat = (x0: number, x1: number, z0: number, z1: number, a: number, y = 0.06, c = "#000000") =>
    ({ at: [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]] as [number, number, number][], c, a });
  group.add(soft([
    flat(-9.6, -1.6, 2.6, 7.8, 0.6), flat(1.7, 5.4, 2.2, 7.1, 0.55), flat(6.0, 9.4, 2.0, 7.4, 0.55), flat(-9.8, -5.9, -5.8, 3.6, 0.55), flat(5.9, 9.8, -5.8, 3.8, 0.55),
    flat(-0.2, 7.9, -7.8, -4.5, 0.5), flat(-1.4, 2.4, -2.8, 1, 0.5), flat(-3.95, -2.45, -6.35, -4.85, 0.7), flat(-6.5, -3.6, -6.4, -4.3, 0.5), flat(-8.2, -6.6, -6.8, -5.2, 0.5),
  ], false, keep));
  group.add(soft(night ? [
    { at: [[0.6, 0.065, -4.6], [5.6, 0.065, -4.6], [4.4, 0.065, -0.4], [-1.4, 0.065, -0.4]], c: "#6f8fd8", a: 0.2 },
    flat(-4.5, 4.5, -3.6, 4.4, 0.1, 0.07, "#ffb45a"), flat(-9, -5, -7.6, -3.6, 0.2, 0.07, "#ffa640"),
  ] : [
    { at: [[0.8, 0.065, -4.8], [5.8, 0.065, -4.8], [4.2, 0.065, 0.2], [-1.8, 0.065, 0.2]], c: "#ffe2a8", a: 0.3 },
  ], true, keep));
  spots.push(
    { x: 4.8, y: 5.4, z: -4.4, says: ["Your window", night ? "Coral Street's lamps, and the arena across the bay." : "Roofs, the bay, and the arena."] },
    { x: -5.4, y: 2, z: 2.6, says: ["Your bed", "Sleep is where the next game starts."] },
    { x: 6.2, y: 3.6, z: 4.7, says: ["The television", "Somebody is always talking about last night."] },
    { x: 0.5, y: 2.5, z: 1.4, says: ["Your phone", "Nothing new yet."] },
    { x: 3.6, y: 2.9, z: -4.2, says: ["Your kitchen", "One pot. It has fed everybody you know."] },
    { x: 1.25, y: 4.4, z: -4.2, says: ["The fridge", "A list, a magnet, and something in a bowl."] },
  );
  return {
    group,
    spots,
    ...FURNITURE,
    stands: [{ x: -3.8, z: 0.4 }, { x: 3.8, z: 0.1 }],
    dispose: () => trash.forEach((o) => o.dispose()),
  };
}
