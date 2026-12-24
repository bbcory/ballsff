/**
 * Rebuild NBA · Gameday — the building around the floor on game night: a lower bowl of people (real bodies, not a
 * picture of a crowd, because they are right behind the basket the camera looks at), LED boards that call the big
 * plays, an upper deck, team benches, the scorer's table, courtside seats, photographers and the lights.
 *
 * Scenery only: it never reads the game. Everything is built once from shared shapes; the crowd is three instanced
 * draws and its movement happens on the graphics chip (`tick` only passes in the time and how loud it is).
 * Scene units are feet: X across (0 = middle), Y up, Z along the floor (0 and 94 are the baselines). Fixed paint.
 */
import * as THREE from "three";

export interface ArenaPaint {
  main: THREE.Color;
  trim: THREE.Color;
  mainCss: string;
  trimCss: string;
  name: string;
  city: string;
  ab: string;
  /** The visitors: their color for the few who travelled, and their bench. */
  away: THREE.Color;
  awayName: string;
  awayAb?: string | undefined;
  awayCss?: string | undefined;
  /** The New picture: lit things are brighter than white (they glow), and surfaces are made properly. */
  rich?: boolean | undefined;
}

const MID = 47;
/** Where the first row sits: half width, half length, corner radius. */
const A0 = 36;
const B0 = 60;
const R0 = 9;
const ROWS = 9;
const DEEP = 2.9;
const RISE = 1.5;

function rand(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** A point `d` feet along a rounded rectangle (half sizes a, b, corner r): x, z, and the way it faces (inward). */
function along(d: number, a: number, b: number, r: number): [number, number, number] {
  const sx = 2 * (a - r);
  const sz = 2 * (b - r);
  const q = (Math.PI / 2) * r;
  const total = 2 * sx + 2 * sz + 4 * q;
  let t = ((d % total) + total) % total;
  // Far end (z−) left to right, right side, near end, left side.
  if (t < sx) return [-a + r + t, -b, 0];
  t -= sx;
  if (t < q) return [a - r + Math.sin(t / r) * r, -b + r - Math.cos(t / r) * r, -t / r];
  t -= q;
  if (t < sz) return [a, -b + r + t, -Math.PI / 2];
  t -= sz;
  if (t < q) return [a - r + Math.cos(t / r) * r, b - r + Math.sin(t / r) * r, -Math.PI / 2 - t / r];
  t -= q;
  if (t < sx) return [a - r - t, b, Math.PI];
  t -= sx;
  if (t < q) return [-a + r - Math.sin(t / r) * r, b - r + Math.cos(t / r) * r, Math.PI - t / r];
  t -= q;
  if (t < sz) return [-a, b - r - t, Math.PI / 2];
  t -= sz;
  return [-a + r - Math.cos(t / r) * r, -b + r - Math.sin(t / r) * r, Math.PI / 2 - t / r];
}
const lap = (a: number, b: number, r: number) => 4 * (a - r) + 4 * (b - r) + 2 * Math.PI * r;

/** A band swept round the building from one ring to another (stands, boards, decks). Seen from inside only. */
function band(o0: number, y0: number, o1: number, y1: number, repeat: number, mat: THREE.Material): THREE.Mesh {
  const N = 120;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const l0 = lap(A0 + o0, B0 + o0, R0 + o0);
  const l1 = lap(A0 + o1, B0 + o1, R0 + o1);
  for (let i = 0; i <= N; i++) {
    const [x0, z0] = along((i / N) * l0, A0 + o0, B0 + o0, R0 + o0);
    const [x1, z1] = along((i / N) * l1, A0 + o1, B0 + o1, R0 + o1);
    pos.push(x0, y0, z0 + MID, x1, y1, z1 + MID);
    uv.push((i / N) * repeat, 0, (i / N) * repeat, 1);
    if (i < N) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

/** Glue plain shapes into one. */
function glue(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  for (const p0 of parts) {
    const p = p0.index ? p0.toNonIndexed() : p0;
    pos.push(...(p.getAttribute("position").array as unknown as number[]));
    nor.push(...(p.getAttribute("normal").array as unknown as number[]));
    if (p !== p0) p.dispose();
    p0.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  return g;
}

const CLOTHES = ["#e8e9ec", "#20242c", "#3a4250", "#8c94a2", "#b8a488", "#5b2f2a", "#2c4a3c", "#c7ccd6", "#14171c", "#6d5a7a"];
const FACES = ["#e2b595", "#c99672", "#a9744f", "#8d5a3b", "#6f4429", "#5a3622"];

interface Seat {
  x: number;
  y: number;
  z: number;
  turn: number;
  c: THREE.Color;
  /** How much he moves when it gets loud. */
  k: number;
  stand?: boolean;
}

export class Arena {
  readonly group = new THREE.Group();
  private trash: { dispose(): void }[] = [];
  private time = { value: 0 };
  private loud = { value: 0 };
  private hype = 0;
  private ledCv = document.createElement("canvas");
  private led: THREE.CanvasTexture;
  private shoutT = 0;
  private flash: THREE.Points;
  private confetti: THREE.InstancedMesh;
  private falling = 0;
  private bits: { x: number; y: number; z: number; vx: number; vz: number; s: number }[] = [];
  private crowd: THREE.InstancedMesh[] = [];
  private boardCv = document.createElement("canvas");
  private board!: THREE.CanvasTexture;
  private boardText = "";
  private haze: THREE.MeshBasicMaterial | null = null;
  private lit: { m: THREE.MeshBasicMaterial; at: number }[] = [];
  private hazeBase = new THREE.Color(1, 1, 1);

  constructor(private readonly p: ArenaPaint) {
    const keep = <T extends { dispose(): void }>(o: T) => {
      this.trash.push(o);
      return o;
    };
    const add = (m: THREE.Object3D) => this.group.add(m);
    const rich = p.rich === true;
    /** A lit thing, and how bright it burns in the New picture. */
    const glow = (m: THREE.MeshBasicMaterial, k: number) => {
      if (!rich) return m;
      this.lit.push({ m, at: m.color.r });
      m.color.multiplyScalar(k);
      return m;
    };
    const rnd = rand(77);

    // The slab everything stands on.
    const slab = new THREE.Mesh(keep(new THREE.PlaneGeometry(260, 300)), keep(new THREE.MeshStandardMaterial({ color: 0x0d1016, roughness: 0.95 })));
    slab.rotation.x = -Math.PI / 2;
    slab.position.set(0, -0.06, MID);
    add(slab);

    // Lower bowl: a wall in the home color, steps, then the ribbon board, the upper deck and the roof.
    const wall = keep(new THREE.MeshStandardMaterial({ color: p.main, roughness: 0.8 }));
    const steps = keep(new THREE.MeshStandardMaterial({ map: keep(this.stepsTex()), roughness: 0.95 }));
    const dark = keep(new THREE.MeshStandardMaterial({ color: 0x0b0d12, roughness: 1 }));
    const topY = 1.4 + ROWS * RISE;
    const topO = ROWS * DEEP + 1.5;
    const bandOf = (...a: Parameters<typeof band>) => {
      const m = band(...a);
      if (a[1] < 3 && (a[5] as THREE.Material).type === "MeshBasicMaterial") m.layers.enable(1);
      keep(m.geometry);
      add(m);
      return m;
    };
    // Courtside boards all the way round: lit, and they show in the floor.
    const adCv = document.createElement("canvas");
    adCv.width = 2048;
    adCv.height = 64;
    {
      const c = adCv.getContext("2d")!;
      const words: [string, string, string][] = [
        [p.name.toUpperCase(), p.mainCss, p.trimCss],
        ["BB SPORTS", "#0a0c11", "#f2f3f5"],
        [p.city.toUpperCase(), p.trimCss, p.mainCss],
        ["REBUILD", "#0a0c11", p.trimCss],
        [p.ab.toUpperCase(), p.mainCss, "#f2f3f5"],
        ["BB SPORTS", "#f2f3f5", "#0a0c11"],
      ];
      c.font = "900 44px ui-sans-serif, system-ui, sans-serif";
      c.textAlign = "center";
      c.textBaseline = "middle";
      const w = 2048 / words.length;
      words.forEach(([t, bg, ink], i) => {
        c.fillStyle = bg;
        c.fillRect(i * w, 0, w, 64);
        c.fillStyle = ink;
        c.fillText(t, (i + 0.5) * w, 34, w - 50);
        c.fillStyle = "rgba(0,0,0,0.5)";
        c.fillRect(i * w - 2, 0, 4, 64);
      });
    }
    const adTex = keep(new THREE.CanvasTexture(adCv));
    adTex.colorSpace = THREE.SRGBColorSpace;
    adTex.wrapS = THREE.RepeatWrapping;
    adTex.anisotropy = 4;
    bandOf(-1.6, 0, -1.6, 0.35, 1, wall);
    bandOf(-1.6, 0.35, -1.6, 2.3, 3, glow(keep(new THREE.MeshBasicMaterial({ map: adTex, color: 0xb9b9b9 })), 1.9));
    bandOf(-1.6, 1.2, topO, topY, 1, steps);
    this.ledCv.width = 2048;
    this.ledCv.height = 64;
    this.led = keep(new THREE.CanvasTexture(this.ledCv));
    this.led.colorSpace = THREE.SRGBColorSpace;
    this.led.wrapS = THREE.RepeatWrapping;
    this.paintLed(null);
    const ledMat = glow(keep(new THREE.MeshBasicMaterial({ map: this.led, toneMapped: false })), 1.9);
    bandOf(topO, topY, topO, topY + 0.7, 1, dark);
    bandOf(topO - 0.4, topY + 0.7, topO - 0.4, topY + 3.1, 6, ledMat);
    const upper = keep(new THREE.MeshStandardMaterial({ map: keep(this.farCrowdTex()), roughness: 1 }));
    bandOf(topO - 0.4, topY + 3.1, topO + 34, topY + 30, 14, upper);
    bandOf(topO + 34, topY + 30, 6, topY + 46, 1, dark);

    // People.
    const bowl: Seat[] = [];
    const chairs: Seat[] = [];
    const seats: Seat[] = [];
    const home = p.main;
    const shirt = (): THREE.Color => {
      const r = rnd();
      if (r < 0.42) return home.clone().multiplyScalar(0.85 + rnd() * 0.3);
      if (r < 0.52) return p.trim.clone();
      if (r < 0.555) return p.away.clone();
      return new THREE.Color(CLOTHES[Math.floor(rnd() * CLOTHES.length)]!);
    };
    for (let r = 0; r < ROWS; r++) {
      const o = r * DEEP + 0.6;
      const [a, b, c] = [A0 + o, B0 + o, R0 + o];
      const L = lap(a, b, c);
      const n = Math.floor(L / 1.98);
      for (let i = 0; i < n; i++) {
        // Aisles line up row to row (they run with the angle, not the count); a few seats are empty.
        const u = i / n;
        if ((u * 28) % 1 < 0.075) continue;
        const [x, z, turn] = along(u * L + (rnd() - 0.5) * 0.2, a, b, c);
        chairs.push({ x, z: z + MID, y: 1.3 + r * RISE, turn, c: home, k: 0 });
        if (rnd() < 0.045) continue;
        bowl.push({ x, z: z + MID, y: 1.3 + r * RISE, turn, c: shirt(), k: 0.5 + rnd() * 0.8, stand: rnd() < 0.05 });
      }
    }
    // Courtside: two rows down the left sideline, photographers on both baselines either side of the hoop.
    for (let z = 6; z <= 88; z += 2.3) for (const [k, x] of [-30.2, -32.8].entries()) seats.push({ x, z, y: 0.1 + k * 0.3, turn: Math.PI / 2, c: new THREE.Color(CLOTHES[Math.floor(rnd() * CLOTHES.length)]!), k: 0.4 });
    for (const [z, turn] of [[-7.4, 0], [101.4, Math.PI]] as const)
      for (let x = -22; x <= 22; x += 2.6) if (Math.abs(x) > 7) seats.push({ x: x + rnd() * 0.5, z, y: -0.75, turn, c: new THREE.Color(rnd() < 0.7 ? "#14171c" : "#3a4250"), k: 0 });
    // Benches on the right sideline: home near one end, visitors near the other, with a coach on his feet.
    const suit = new THREE.Color("#1b1f28");
    const bench = (z0: number, c: THREE.Color) => {
      for (let i = 0; i < 9; i++) seats.push({ x: 30.6, z: z0 + i * 2.4, y: 0.1, turn: -Math.PI / 2, c: i < 6 ? c : suit, k: 0.8 });
      seats.push({ x: 27.6, z: z0 + 8, y: 0.1, turn: -Math.PI / 2, c: suit, k: 0.1, stand: true });
    };
    bench(66, home);
    bench(9, new THREE.Color("#eceef2"));
    for (let z = 38; z <= 56; z += 3) seats.push({ x: 32.6, z, y: 0.1, turn: -Math.PI / 2, c: suit, k: 0 });
    // The far rows go last: they are the first to be dropped on a slow phone.
    // Full figures down low where the camera can see them; lighter ones up the bowl.
    const low = 1.3 + 3 * RISE;
    this.people([...seats, ...bowl.filter((b) => b.y < low)], rnd, keep, true);
    this.people(bowl.filter((b) => b.y >= low), rnd, keep, false);
    {
      // A seat back behind everyone (and the empty ones).
      const g = keep(rich ? this.chairShape() : new THREE.BoxGeometry(1.75, 1.7, 0.22).translate(0, 1.55, -0.62));
      const im = new THREE.InstancedMesh(g, keep(rich ? new THREE.MeshStandardMaterial({ color: p.main.clone().multiplyScalar(0.42), roughness: 0.42, envMapIntensity: 0.9 }) : new THREE.MeshLambertMaterial({ color: p.main.clone().multiplyScalar(0.34) })), chairs.length);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const up = new THREE.Vector3(0, 1, 0);
      const one = new THREE.Vector3(1, 1, 1);
      chairs.forEach((c, i) => im.setMatrixAt(i, m4.compose(new THREE.Vector3(c.x, c.y, c.z), q.setFromAxisAngle(up, c.turn), one)));
      im.frustumCulled = false;
      this.trash.push(im);
      add(im);
    }

    // Chairs behind the benches and courtside, the scorer's table with its board.
    const chair = keep(new THREE.MeshStandardMaterial({ color: p.main.clone().multiplyScalar(0.6), roughness: 0.8 }));
    const row = keep(new THREE.BoxGeometry(0.35, 1.5, 21.6));
    for (const [x, z] of [[31.6, 75.6], [31.6, 18.6]] as const) {
      const m = new THREE.Mesh(row, chair);
      m.position.set(x, 1.7, z);
      add(m);
    }
    const table = new THREE.Mesh(keep(new THREE.BoxGeometry(2, 2.6, 22)), keep(new THREE.MeshStandardMaterial({ color: 0x15181f, roughness: 0.6 })));
    table.position.set(30.4, 1.3, MID);
    table.castShadow = true;
    add(table);
    const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(22, 2.3)), ledMat);
    face.rotation.y = -Math.PI / 2;
    face.position.set(29.38, 1.35, MID);
    const uvs = face.geometry.getAttribute("uv") as THREE.BufferAttribute;
    for (let i = 0; i < uvs.count; i++) uvs.setX(i, uvs.getX(i) * 0.35);
    face.layers.enable(1);
    table.layers.enable(1);
    add(face);

    // The rig over the floor: trusses and lamps, and the big board over center court.
    const truss = keep(new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.8 }));
    const lamp = glow(keep(new THREE.MeshBasicMaterial({ color: 0xfff6e2 })), 6);
    const beam = keep(new THREE.BoxGeometry(76, 0.8, 0.8));
    const pane = keep(new THREE.PlaneGeometry(5, 1.6).rotateX(Math.PI / 2));
    const lamps = new THREE.InstancedMesh(pane, lamp, 42);
    const lm = new THREE.Matrix4();
    let li = 0;
    for (let z = -6; z <= 100; z += 17.6) {
      const t = new THREE.Mesh(beam, truss);
      t.position.set(0, 44, z);
      add(t);
      for (let x = -30; x <= 30; x += 12) lamps.setMatrixAt(li++, lm.makeTranslation(x, 43.4, z));
    }
    lamps.count = li;
    lamps.frustumCulled = false;
    // Their light lies along the varnish.
    if (rich) lamps.layers.enable(1);
    this.trash.push(lamps);
    add(lamps);
    {
      const cv = document.createElement("canvas");
      cv.width = cv.height = 64;
      const c = cv.getContext("2d")!;
      const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,246,226,1)");
      g.addColorStop(0.25, "rgba(255,240,210,0.45)");
      g.addColorStop(1, "rgba(255,240,210,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, 64, 64);
      const glow = keep(new THREE.CanvasTexture(cv));
      const at: number[] = [];
      for (let z = -6; z <= 100; z += 17.6) for (let x = -30; x <= 30; x += 12) at.push(x, 43.1, z);
      const pg = keep(new THREE.BufferGeometry());
      pg.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
      const pts = new THREE.Points(pg, keep(new THREE.PointsMaterial({ map: glow, size: 15, sizeAttenuation: true, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })));
      pts.frustumCulled = false;
      add(pts);
      // Haze in the light over each end of the floor.
      const hz = document.createElement("canvas");
      hz.width = 4;
      hz.height = 64;
      const h2 = hz.getContext("2d")!;
      const hg = h2.createLinearGradient(0, 0, 0, 64);
      hg.addColorStop(0, "rgba(255,244,222,0.5)");
      hg.addColorStop(1, "rgba(255,244,222,0)");
      h2.fillStyle = hg;
      h2.fillRect(0, 0, 4, 64);
      const hazeMat = (this.haze = keep(new THREE.MeshBasicMaterial({ map: keep(new THREE.CanvasTexture(hz)), transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })));
      const cone = keep(new THREE.ConeGeometry(15, 43, 20, 1, true));
      for (const [x, z] of [[-18, 11.6], [18, 11.6], [-18, 82.4], [18, 82.4], [-6, 46.8], [6, 46.8]] as const) {
        const m = new THREE.Mesh(cone, hazeMat);
        m.position.set(x, 21.6, z);
        m.renderOrder = 3;
        add(m);
      }
    }
    // The board over center court: the score on all four sides, a ring of the ribbon board under it.
    this.boardCv.width = 512;
    this.boardCv.height = 256;
    this.board = keep(new THREE.CanvasTexture(this.boardCv));
    this.board.colorSpace = THREE.SRGBColorSpace;
    this.setScore(0, 0, 1, "");
    const boardFace = glow(keep(new THREE.MeshBasicMaterial({ map: this.board, toneMapped: false })), 1.7);
    const cube = new THREE.Mesh(keep(new THREE.BoxGeometry(22, 11, 22)), [boardFace, boardFace, dark, dark, boardFace, boardFace]);
    cube.position.set(0, 36.5, MID);
    add(cube);
    const ring = new THREE.Mesh(keep(new THREE.CylinderGeometry(13.5, 13.5, 1.6, 40, 1, true)), ledMat);
    ring.position.set(0, 29.6, MID);
    add(ring);
    for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]] as const) {
      const cable = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.12, 0.12, 6, 5)), truss);
      cable.position.set(x, 44.5, MID + z);
      add(cable);
    }

    // Banners in the rafters at both ends, in the home colors.
    {
      const bc = document.createElement("canvas");
      bc.width = 512;
      bc.height = 256;
      const c = bc.getContext("2d")!;
      const kinds: [string, string, string, string][] = [
        [p.mainCss, p.trimCss, p.ab.toUpperCase(), p.city.toUpperCase()],
        ["#f1f2f4", p.mainCss, p.name.toUpperCase(), "HOME COURT"],
        [p.trimCss, p.mainCss, p.ab.toUpperCase(), p.name.toUpperCase()],
        ["#0c0e13", p.trimCss, "BB", "SPORTS"],
      ];
      kinds.forEach(([bg, ink, big, small], i) => {
        const x0 = i * 128;
        c.fillStyle = bg;
        c.fillRect(x0, 0, 128, 256);
        c.strokeStyle = ink;
        c.lineWidth = 6;
        c.strokeRect(x0 + 9, 9, 110, 238);
        c.fillStyle = ink;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.font = "900 44px ui-sans-serif, system-ui, sans-serif";
        c.fillText(big, x0 + 64, 104, 96);
        c.font = "800 15px ui-sans-serif, system-ui, sans-serif";
        c.fillText(small, x0 + 64, 160, 100);
        c.fillRect(x0 + 34, 132, 60, 4);
      });
      const bt = keep(new THREE.CanvasTexture(bc));
      bt.colorSpace = THREE.SRGBColorSpace;
      const bm = keep(new THREE.MeshBasicMaterial({ map: bt, color: 0x9a9a9a, side: THREE.DoubleSide }));
      for (const end of [-1, 1]) {
        for (let k = 0; k < 8; k++) {
          const g = keep(new THREE.PlaneGeometry(4.2, 8.4));
          const uv = g.getAttribute("uv") as THREE.BufferAttribute;
          const u0 = (k % 4) / 4;
          for (let i = 0; i < uv.count; i++) uv.setX(i, u0 + uv.getX(i) / 4);
          const m = new THREE.Mesh(g, bm);
          m.position.set((k - 3.5) * 6.6, 39.4, MID + end * 42);
          if (end > 0) m.rotation.y = Math.PI;
          add(m);
        }
      }
    }

    // Phone flashes in the stands on a big play.
    const fg = keep(new THREE.BufferGeometry());
    fg.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(40 * 3).fill(-50), 3));
    this.flash = new THREE.Points(fg, keep(new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, transparent: true, opacity: 0.9, depthWrite: false })));
    this.flash.frustumCulled = false;
    this.flash.visible = false;
    add(this.flash);

    // Confetti for a win.
    this.confetti = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.42, 0.62)), keep(new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), 260);
    for (let i = 0; i < 260; i++) this.confetti.setColorAt(i, i % 3 === 0 ? p.trim : i % 3 === 1 ? p.main : new THREE.Color("#f4f4f4"));
    this.confetti.visible = false;
    this.confetti.frustumCulled = false;
    this.trash.push(this.confetti);
    add(this.confetti);
  }

  /** Everyone in the building: one instanced draw of a rounded figure whose arms go up when it gets loud. */
  private people(seats: Seat[], rnd: () => number, keep: <T extends { dispose(): void }>(o: T) => T, fine: boolean) {
    const pos: number[] = [];
    const nor: number[] = [];
    const part: number[] = [];
    const arm: number[] = [];
    /** part: 0 shirt, 1 skin, 2 hair, 3 trousers. */
    const put = (g0: THREE.BufferGeometry, pt: number | ((y: number) => number), isArm = 0) => {
      const g = g0.index ? g0.toNonIndexed() : g0;
      const p = g.getAttribute("position");
      const n = g.getAttribute("normal");
      for (let i = 0; i < p.count; i++) {
        pos.push(p.getX(i), p.getY(i), p.getZ(i));
        nor.push(n.getX(i), n.getY(i), n.getZ(i));
        part.push(typeof pt === "number" ? pt : pt(p.getY(i)));
        arm.push(isArm);
      }
      if (g !== g0) g.dispose();
      g0.dispose();
    };
    put(new THREE.CapsuleGeometry(0.5, 0.85, fine ? 3 : 1, fine ? 8 : 5).scale(1.38, 1, 0.84).translate(0, 2.08, 0), 0);
    put(new THREE.SphereGeometry(0.4, fine ? 8 : 6, fine ? 6 : 4).scale(0.9, 1.12, 1).translate(0, 3.42, 0.06), 1);
    put(new THREE.SphereGeometry(0.425, fine ? 8 : 6, fine ? 4 : 2, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.93, 1.12, 1.03).rotateX(-0.3).translate(0, 3.45, 0.02), 2);
    for (const sd of [-1, 1]) put(new THREE.CapsuleGeometry(0.16, 1.05, fine ? 2 : 1, fine ? 6 : 4).translate(0, -0.6, 0).rotateX(-0.95).translate(sd * 0.74, 2.72, 0.05), (y) => (y < 2.25 ? 1 : 0), 1);
    // Legs only where they can be seen (the row in front hides them further up).
    if (fine) {
      put(new THREE.BoxGeometry(1.15, 0.42, 1.25).translate(0, 1.35, 0.6), 3);
      put(new THREE.BoxGeometry(1.05, 1.3, 0.42).translate(0, 0.7, 1.2), 3);
    }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("aPart", new THREE.Float32BufferAttribute(part, 1));
    g.setAttribute("aArm", new THREE.Float32BufferAttribute(arm, 1));
    const time = this.time;
    const loud = this.loud;
    const mat = keep(new THREE.MeshLambertMaterial({ color: 0x8e8e8e }));
    mat.onBeforeCompile = (sh) => {
      sh.uniforms["uT"] = time;
      sh.uniforms["uL"] = loud;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uT;\nuniform float uL;\nattribute float aK;\nattribute float aPart;\nattribute float aArm;\nattribute vec3 aSkin;\nattribute vec3 aHair;")
        .replace("#include <color_vertex>", "#include <color_vertex>\nvColor.rgb = aPart < 0.5 ? vColor.rgb : aPart < 1.5 ? aSkin : aPart < 2.5 ? aHair : vec3(0.06, 0.07, 0.1);")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          float ph = instanceMatrix[3].x * 1.7 + instanceMatrix[3].z * 2.3;
          float up = aK * uL * step(0.3, fract(ph * 0.37)) * (0.7 + 0.3 * sin(uT * 9.0 + ph));
          if (aArm > 0.5 && up > 0.0) {
            vec3 pv = vec3(sign(transformed.x) * 0.74, 2.72, 0.05);
            vec3 d = transformed - pv;
            float a = -2.05 * up;
            float cs = cos(a), sn = sin(a);
            d.yz = vec2(d.y * cs - d.z * sn, d.y * sn + d.z * cs);
            transformed = pv + d;
          }
          transformed.y += aK * (0.04 * sin(uT * 1.7 + ph) + uL * (0.5 + 0.6 * max(0.0, sin(uT * 8.5 + ph))));`,
        );
    };
    mat.customProgramCacheKey = () => "nbp-crowd-2";
    const n = seats.length;
    const k = new Float32Array(n);
    const skin = new Float32Array(n * 3);
    const hair = new Float32Array(n * 3);
    const faces = FACES.map((c) => new THREE.Color(c));
    const hairs = ["#17120e", "#2a1c12", "#0d0b0a", "#5a3b22", "#8a8176", "#b08a4a"].map((c) => new THREE.Color(c));
    const im = new THREE.InstancedMesh(g, mat, n);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    seats.forEach((s, i) => {
      q.setFromAxisAngle(up, s.turn);
      const f = 0.92 + ((i * 37) % 13) / 80;
      m4.compose(new THREE.Vector3(s.x, s.y + (s.stand ? 1.1 : 0), s.z), q, new THREE.Vector3(f, f, f));
      im.setMatrixAt(i, m4);
      // The light is on the floor: the rows fall away into the dark as they climb.
      // The house lights are down and the floor is lit, the way a big night looks.
      const dim = Math.max(0.26, 0.78 - Math.max(0, s.y - 0.4) / (ROWS * RISE) * 0.62);
      im.setColorAt(i, col.copy(s.c).multiplyScalar(dim));
      col.copy(faces[Math.floor(rnd() * faces.length)]!).multiplyScalar(dim);
      skin.set([col.r, col.g, col.b], i * 3);
      col.copy(hairs[Math.floor(rnd() * hairs.length)]!).multiplyScalar(dim);
      hair.set([col.r, col.g, col.b], i * 3);
      k[i] = s.k;
    });
    g.setAttribute("aK", new THREE.InstancedBufferAttribute(k, 1));
    g.setAttribute("aSkin", new THREE.InstancedBufferAttribute(skin, 3));
    g.setAttribute("aHair", new THREE.InstancedBufferAttribute(hair, 3));
    im.frustumCulled = false;
    this.trash.push(im);
    this.crowd.push(im);
    this.group.add(im);
  }

  private stepsTex(): THREE.CanvasTexture {
    const cv = document.createElement("canvas");
    cv.width = 8;
    cv.height = 256;
    const c = cv.getContext("2d")!;
    for (let r = 0; r < ROWS; r++) {
      const h = 256 / ROWS;
      const y = 256 - (r + 1) * h;
      c.fillStyle = "#1a1e27";
      c.fillRect(0, y, 8, h);
      c.fillStyle = "#0a0c10";
      c.fillRect(0, y + h * 0.62, 8, h * 0.38);
    }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** The upper deck is far enough away to be a painting. */
  private farCrowdTex(): THREE.CanvasTexture {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 512;
    const c = cv.getContext("2d")!;
    const rnd = rand(5);
    c.fillStyle = "#0a0c11";
    c.fillRect(0, 0, 512, 512);
    for (let r = 0; r < 18; r++)
      for (let i = 0; i < 46; i++) {
        if (rnd() < 0.12 || i % 23 === 0) continue;
        const x = i * 11.1 + rnd() * 3;
        const y = 505 - r * 28 - rnd() * 3;
        const dim = 0.34 - r * 0.012;
        const col = rnd() < 0.45 ? this.p.main : new THREE.Color(CLOTHES[Math.floor(rnd() * CLOTHES.length)]!);
        c.fillStyle = `rgb(${Math.round(col.r * 255 * dim)},${Math.round(col.g * 255 * dim)},${Math.round(col.b * 255 * dim)})`;
        c.fillRect(x, y - 13, 8, 13);
        const f = new THREE.Color(FACES[Math.floor(rnd() * FACES.length)]!);
        c.fillStyle = `rgb(${Math.round(f.r * 255 * dim * 1.6)},${Math.round(f.g * 255 * dim * 1.6)},${Math.round(f.b * 255 * dim * 1.6)})`;
        c.beginPath();
        c.arc(x + 4, y - 17, 3.4, 0, 7);
        c.fill();
      }
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }

  /** The boards: the home team's name going round, or a big call. */
  private paintLed(shout: { text: string; bg: string; ink: string } | null) {
    const c = this.ledCv.getContext("2d")!;
    const { mainCss, trimCss, name, city, awayName } = this.p;
    const W = 2048;
    c.fillStyle = shout ? shout.bg : "#05070b";
    c.fillRect(0, 0, W, 64);
    c.font = "900 46px ui-sans-serif, system-ui, sans-serif";
    c.textBaseline = "middle";
    c.textAlign = "center";
    if (shout) {
      c.fillStyle = shout.ink;
      for (let i = 0; i < 4; i++) c.fillText(shout.text, W * (i + 0.5) * 0.25, 34, W / 4 - 40);
    } else {
      const words: [string, string, string][] = [
        [name.toUpperCase(), mainCss, trimCss],
        ["BB SPORTS", "#05070b", "#e9ecf2"],
        [city.toUpperCase(), "#05070b", trimCss],
        [`VS ${awayName.toUpperCase()}`, "#05070b", "#8d96a6"],
      ];
      words.forEach(([t, bg, ink], i) => {
        c.fillStyle = bg;
        c.fillRect((i * W) / 4, 0, W / 4, 64);
        c.fillStyle = ink;
        c.fillText(t, (i + 0.5) * (W / 4), 34, W / 4 - 40);
      });
      c.fillStyle = trimCss;
      for (let i = 0; i < 4; i++) c.fillRect((i * W) / 4 - 2, 0, 4, 64);
    }
    this.led.needsUpdate = true;
  }

  /** Put a call on every board in the building for a couple of seconds. */
  shout(text: string, mine = true) {
    this.shoutT = 2.4;
    this.paintLed({ text, bg: mine ? this.p.mainCss : "#14171d", ink: mine ? this.p.trimCss : "#e9ecf2" });
  }
  /** The board over center court. Repaints only when something on it changes. */
  setScore(home: number, away: number, q: number, time: string) {
    const text = `${home}|${away}|${q}|${time}`;
    if (text === this.boardText) return;
    this.boardText = text;
    const c = this.boardCv.getContext("2d")!;
    const { mainCss, trimCss, ab } = this.p;
    c.fillStyle = "#06080c";
    c.fillRect(0, 0, 512, 256);
    c.textAlign = "center";
    c.textBaseline = "middle";
    const side = (x: number, bg: string, ink: string, name: string, pts: number) => {
      c.fillStyle = bg;
      c.fillRect(x, 16, 190, 58);
      c.fillStyle = ink;
      c.font = "900 40px ui-sans-serif, system-ui, sans-serif";
      c.fillText(name, x + 95, 47, 170);
      c.fillStyle = "#f4f5f7";
      c.font = "900 118px ui-sans-serif, system-ui, sans-serif";
      c.fillText(String(pts), x + 95, 150, 180);
    };
    side(18, mainCss, trimCss, ab.toUpperCase(), home);
    side(304, this.p.awayCss ?? "#1a1e26", "#f4f5f7", (this.p.awayAb ?? this.p.awayName.slice(0, 3)).toUpperCase(), away);
    c.fillStyle = "#ffb347";
    c.font = "900 34px ui-sans-serif, system-ui, sans-serif";
    c.fillText(time ? `Q${q}` : "BB", 256, 96);
    c.font = "900 40px ui-sans-serif, system-ui, sans-serif";
    c.fillText(time || "SPORTS", 256, 142, 100);
    c.fillStyle = trimCss;
    c.fillRect(0, 228, 512, 10);
    this.board.needsUpdate = true;
  }

  /** How loud it is right now (0–1). */
  get noise() {
    return this.loud.value;
  }
  /** Back to ordinary brightness, for a phone that had to drop the glow. */
  plain() {
    for (const l of this.lit) l.m.color.multiplyScalar(l.at / Math.max(0.001, l.m.color.r));
    this.lit = [];
  }

  /** An arena seat: a back with round shoulders and a tipped-down pan. */
  private chairShape(): THREE.BufferGeometry {
    const s = new THREE.Shape();
    s.moveTo(-0.84, 0);
    s.lineTo(-0.88, 1.2);
    s.quadraticCurveTo(-0.86, 1.72, -0.4, 1.76);
    s.lineTo(0.4, 1.76);
    s.quadraticCurveTo(0.86, 1.72, 0.88, 1.2);
    s.lineTo(0.84, 0);
    const back = new THREE.ExtrudeGeometry(s, { depth: 0.12, curveSegments: 2, bevelEnabled: true, bevelSegments: 1, bevelSize: 0.04, bevelThickness: 0.05 }).rotateX(-0.12).translate(0, 0.72, -0.72);
    const pan = new THREE.BoxGeometry(1.56, 0.16, 1.1).rotateX(0.07).translate(0, 0.86, -0.05);
    return glue([back, pan]);
  }

  /** The crowd gets louder (0–1). It dies down by itself. */
  cheer(v: number) {
    this.hype = Math.max(this.hype, v);
  }
  win() {
    this.falling = 9;
    this.confetti.visible = true;
    this.bits = Array.from({ length: 260 }, (_, i) => ({ x: ((i * 53) % 100) - 50, y: 22 + ((i * 37) % 60), z: ((i * 29) % 130) - 18, vx: ((i * 13) % 7) / 3.5 - 1, vz: ((i * 17) % 7) / 3.5 - 1, s: (i * 7) % 6 }));
    this.cheer(1);
  }

  tick(dt: number, clock: number) {
    this.time.value = clock;
    this.hype = Math.max(0, this.hype - dt * 0.34);
    this.loud.value += (Math.min(1, this.hype * 1.3) - this.loud.value) * Math.min(1, dt * 6);
    this.led.offset.x = (this.led.offset.x + dt * (this.shoutT > 0 ? 0.03 : 0.012)) % 1;
    if (this.shoutT > 0 && (this.shoutT -= dt) <= 0) this.paintLed(null);
    // The lights come up in the home color with the noise.
    if (this.haze) {
      this.haze.opacity = (0.05 + this.loud.value * 0.09) * (this.lit.length ? 0.3 : 1);
      this.haze.color.copy(this.hazeBase).lerp(this.p.main, Math.min(0.75, this.loud.value));
    }
    this.flash.visible = this.hype > 0.55;
    if (this.flash.visible) {
      const at = this.flash.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < 6; i++) {
        const k = Math.floor(clock * 997 + i * 131) % 40;
        const row = (k * 7 + Math.floor(clock * 31)) % ROWS;
        const o = row * DEEP;
        const [x, z] = along((k * 97.3 + Math.floor(clock * 60) * 41.7) % 400, A0 + o, B0 + o, R0 + o);
        at.setXYZ(k, x, 5.2 + row * RISE, z + MID);
      }
      at.needsUpdate = true;
    }
    if (this.falling > 0) {
      this.falling -= dt;
      const m = new THREE.Matrix4();
      const e = new THREE.Euler();
      const q = new THREE.Quaternion();
      const one = new THREE.Vector3(1, 1, 1);
      this.bits.forEach((b, i) => {
        if (b.y > 0.06) {
          b.y -= dt * (5.5 + (i % 5));
          b.x += (b.vx + Math.sin(clock * 3 + b.s) * 1.6) * dt;
          b.z += b.vz * dt;
        }
        const flat = b.y <= 0.06;
        e.set(flat ? -Math.PI / 2 : clock * (4 + (i % 3)) + b.s, b.s, flat ? 0 : clock * 2.3 + i);
        m.compose(new THREE.Vector3(b.x, Math.max(0.05, b.y), b.z), q.setFromEuler(e), one);
        this.confetti.setMatrixAt(i, m);
      });
      this.confetti.instanceMatrix.needsUpdate = true;
    }
  }

  /** For a phone that can't keep up: fewer people, from the top rows down. */
  thin(keep: number) {
    for (const m of this.crowd) m.count = Math.floor(m.instanceMatrix.count * keep);
  }

  dispose() {
    for (const o of this.trash) o.dispose();
  }
}
