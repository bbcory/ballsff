/**
 * Career, new look: the draft night hall in 3D. Made for a phone: flat-lit materials, the crowd drawn in a few
 * instanced calls, no shadows and no post effects, and a picture is only drawn when something changes. The flat
 * stage (arcade-place) is behind it the whole time, so the night opens as before and stays if this cannot start.
 *
 * Units are feet. The stage floor is at `spot.y`; `spot` is where the two people stand for the handshake or hug.
 * Whoever puts people in the scene adds them to `scene` and calls `draw()`; `camera` is theirs to move.
 */
import * as THREE from "three";
import { BRAND_MARK } from "@/lib/brand";

const CORAL = "#ff6b57", TEAL = "#12b5a5", WARM = "#ffd9a0", NIGHT = "#0b0716";
const FLOOR = 3.2, FRONT = -34;

export type DraftHall = {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  spot: THREE.Vector3;
  /** The team on the clock: `mine` washes the whole hall in its color. */
  light(color: string, mine: boolean): void;
  draw(): void;
  /** Coarser while it is only a blurred backdrop, and drawn again. */
  soft(on: boolean): void;
  /** Resolves once the first picture is drawn. */
  ready: Promise<void>;
  dispose(): void;
};

/** Very dark team colors give no light, so they are lifted until they do. */
const glow = (hex: string) => {
  const c = new THREE.Color(hex), h = { h: 0, s: 0, l: 0 };
  c.getHSL(h);
  return h.l < 0.45 ? c.setHSL(h.h, h.s, 0.45) : c;
};

export function makeHall(canvas: HTMLCanvasElement, still = false): DraftHall {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(NIGHT);
  scene.fog = new THREE.Fog(NIGHT, 60, 150);
  const camera = new THREE.PerspectiveCamera(36, 1, 1, 220);
  camera.position.set(0, 8, 0);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  const solid = (color: string, emit?: string) => new THREE.MeshLambertMaterial({ color, ...(emit ? { emissive: emit } : {}) });
  const flat = (color: string) => new THREE.MeshBasicMaterial({ color, fog: false });
  const add = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number) => (o.position.set(x, y, z), scene.add(o), o);
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) =>
    add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z);
  /** Many of one shape in one draw call. */
  const many = (g: THREE.BufferGeometry, m: THREE.Material, at: THREE.Matrix4[]) => {
    const o = new THREE.InstancedMesh(g, m, at.length);
    at.forEach((x, i) => o.setMatrixAt(i, x));
    scene.add(o);
    return o;
  };
  const M = (x: number, y: number, z: number, k = 1, rz = 0) =>
    new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, rz)), new THREE.Vector3(k, k, k));

  // Floor, stage, steps and the edges of light.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 140).rotateX(-Math.PI / 2), solid("#1b1330"));
  add(floor, 0, 0, -50);
  box(46, FLOOR, 18, solid("#2a1d45"), 0, FLOOR / 2, FRONT - 9);
  const edge = flat(WARM), low = flat(CORAL);
  box(46.2, 0.2, 0.2, edge, 0, FLOOR, FRONT + 0.05);
  box(46.2, 0.14, 0.2, low, 0, 0.5, FRONT + 0.08);
  const step = solid("#33244f");
  for (let i = 0; i < 4; i++) box(8, 0.8, 1.3, step, 0, 0.4 + i * 0.8, FRONT + 4.6 - i * 1.3);
  for (let i = 0; i < 4; i++) box(8.1, 0.08, 0.1, edge, 0, 0.82 + i * 0.8, FRONT + 5.27 - i * 1.3);
  // The podium, off to one side.
  box(2.8, 3.6, 1.6, solid("#3b2862"), 7.4, FLOOR + 1.8, FRONT - 6);
  const pod = flat(TEAL);
  box(2, 0.16, 0.1, pod, 7.4, FLOOR + 2.7, FRONT - 5.15);

  // The screen: a sunburst and rings, and the league's own round mark. No words.
  const art = document.createElement("canvas");
  art.width = 1024;
  art.height = 576;
  const g = art.getContext("2d")!;
  let face: string[] = ["#3a1650", "#a8344a"], round: HTMLImageElement | null = null;
  const paint = () => {
    const bg = g.createLinearGradient(0, 0, 0, 576);
    bg.addColorStop(0, face[0]!);
    bg.addColorStop(1, face[1]!);
    g.fillStyle = bg;
    g.fillRect(0, 0, 1024, 576);
    g.save();
    g.translate(512, 288);
    g.fillStyle = "rgba(255,190,130,.18)";
    for (let i = 0; i < 20; i++) {
      g.beginPath();
      g.moveTo(0, 0);
      g.arc(0, 0, 700, (i / 20) * Math.PI * 2, ((i + 0.5) / 20) * Math.PI * 2);
      g.fill();
    }
    const sun = g.createRadialGradient(0, 0, 10, 0, 0, 330);
    sun.addColorStop(0, "rgba(255,230,190,.9)");
    sun.addColorStop(1, "rgba(255,110,80,0)");
    g.fillStyle = sun;
    g.fillRect(-512, -288, 1024, 576);
    for (const [rad, col, wide] of [[218, TEAL, 22], [262, WARM, 8]] as const) {
      g.strokeStyle = col;
      g.lineWidth = wide;
      g.beginPath();
      g.arc(0, 0, rad, 0, Math.PI * 2);
      g.stroke();
    }
    if (round) g.drawImage(round, -180, -180, 360, 360);
    g.restore();
  };
  paint();
  const screen = new THREE.CanvasTexture(art);
  screen.colorSpace = THREE.SRGBColorSpace;
  box(20.4, 11.6, 0.5, solid("#0a0712"), 0, 16.6, FRONT - 19.4);
  add(new THREE.Mesh(new THREE.PlaneGeometry(19.4, 10.9), new THREE.MeshBasicMaterial({ map: screen, fog: false })), 0, 16.6, FRONT - 19.1);

  // Columns of light beside the screen, coral and teal by turns.
  const cols = [flat(CORAL), flat(TEAL)];
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) box(0.5, 19, 0.3, cols[i % 2]!, s * (12.6 + i * 3.4), 12 + (i % 2), FRONT - 19 + i * 1.4);
  const wall = solid("#160d28");
  box(120, 60, 0.2, wall, 0, 30, FRONT - 22);

  // The rig overhead: two rails, the braces, the lamps.
  const steel = solid("#2c2244");
  box(50, 0.4, 0.4, steel, 0, 24.4, FRONT - 14);
  box(50, 0.4, 0.4, steel, 0, 22.9, FRONT - 14);
  many(new THREE.BoxGeometry(0.18, 2, 0.18), steel, Array.from({ length: 21 }, (_, i) => M(-25 + i * 2.5, 23.65, FRONT - 14, 1, i % 2 ? 0.7 : -0.7)));
  const lamps = [-12, -6, 0, 6, 12];
  many(new THREE.CylinderGeometry(0.45, 0.6, 1, 10), solid("#120d1c"), lamps.map((x) => M(x, 22.3, FRONT - 14)));
  many(new THREE.SphereGeometry(0.34, 10, 8), flat("#fff3da"), lamps.map((x) => M(x, 21.75, FRONT - 14)));
  // The glow round each lamp stands in for a bloom pass.
  const dot = document.createElement("canvas");
  dot.width = dot.height = 64;
  const d = dot.getContext("2d")!, rg = d.createRadialGradient(32, 32, 1, 32, 32, 32);
  rg.addColorStop(0, "rgba(255,240,210,.9)");
  rg.addColorStop(1, "rgba(255,200,140,0)");
  d.fillStyle = rg;
  d.fillRect(0, 0, 64, 64);
  const halo = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  for (const x of lamps) add(new THREE.Sprite(halo), x, 21.7, FRONT - 13.6).scale.setScalar(3.6);

  // Beams: soft cones, bright at the lamp and gone at the floor.
  const beams = [[-12, -5, WARM], [-6, -1, CORAL], [0, 0, WARM], [6, 1, TEAL], [12, 5, WARM]].map(([x, to, col]) => {
    const from = new THREE.Vector3(x as number, 21.6, FRONT - 14), at = new THREE.Vector3(to as number, FLOOR, FRONT - 6), len = from.distanceTo(at);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { c: { value: new THREE.Color(col as string) }, len: { value: len }, k: { value: 0.2 } },
      vertexShader: "varying float a; varying vec3 n; varying vec3 v; uniform float len; void main(){ a = -position.y / len; vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalize(normalMatrix * normal); v = -p.xyz; gl_Position = projectionMatrix * p; }",
      fragmentShader: "uniform vec3 c; uniform float k; varying float a; varying vec3 n; varying vec3 v; void main(){ float e = pow(abs(dot(normalize(n), normalize(v))) + 0.0001, 2.5); gl_FragColor = vec4(c * k * e * pow(max(1.0 - a, 0.0), 1.3), 1.0); }",
    });
    const cone = add(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 3.2, len, 20, 1, true).translate(0, -len / 2, 0), m), from.x, from.y, from.z);
    cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), at.sub(from).normalize());
    return m;
  });

  // Light.
  const sky = new THREE.HemisphereLight("#8a76c8", "#24121f", 1.5);
  const key = new THREE.DirectionalLight(WARM, 1.6), rim = new THREE.DirectionalLight(CORAL, 1.4);
  key.position.set(-8, 22, 6);
  rim.position.set(6, 14, -30);
  scene.add(sky, key, rim);

  // The house: rows of people as shapes, seen from behind, the middle aisle clear.
  const bodies: THREE.Matrix4[][] = [[], [], []], heads: THREE.Matrix4[][] = [[], [], []], seats: THREE.Matrix4[] = [];
  for (let row = 0; row < 9; row++) {
    const z = FRONT + 8 + row * 2.5;
    for (let i = -10; i <= 10; i++) {
      const x = i * 2.15 + (row % 2) * 1.07 + (rnd() - 0.5) * 0.3;
      if (Math.abs(x) < 3.6 || (z > -15 && Math.abs(x) < 6)) continue;
      const k = 0.88 + rnd() * 0.22, y = 2.1 * k + (rnd() < 0.08 ? 0.7 : 0), n = Math.floor(rnd() * 3);
      seats.push(M(x, 1.5, z + 0.62));
      bodies[n]!.push(M(x, y, z, k));
      heads[n]!.push(M(x + (rnd() - 0.5) * 0.2, y + 1.6 * k, z - 0.04, k));
    }
  }
  const torso = new THREE.CapsuleGeometry(0.72, 0.9, 3, 10).scale(1.05, 1, 0.66), head = new THREE.SphereGeometry(0.48, 10, 8);
  ["#3a2858", "#472c4a", "#23405a"].forEach((c, n) => {
    const m = solid(c, "#0d0712");
    many(torso, m, bodies[n]!);
    many(head, m, heads[n]!);
  });
  // Hair on every head, or from behind they are bare balls: a cap over the back and top, and on some a bigger cut or a knot. Which is whose goes by
  // their place in the list, so the seats stay where they were.
  const skulls = heads.flat();
  const cap = (r: number, far: number) => new THREE.SphereGeometry(r, 10, 6, 0, Math.PI * 2, 0, Math.PI * far).rotateX(0.55);
  const hair = ["#120c12", "#2b1a14", "#4a2c1c"].map((c) => solid(c, "#0d0712"));
  const crop = cap(0.505, 0.6);
  hair.forEach((m, n) => many(crop, m, skulls.filter((_, i) => i % 3 === n)));
  many(cap(0.62, 0.62).translate(0, 0.06, 0.04), hair[0]!, skulls.filter((_, i) => i % 5 === 1));
  many(new THREE.SphereGeometry(0.22, 8, 6).translate(0, 0.46, 0.2), hair[1]!, skulls.filter((_, i) => i % 7 === 3));
  many(new THREE.BoxGeometry(1.7, 1.9, 0.3), solid("#3a1838"), seats);

  let w = 0, h = 0, sharp = 1.5, dead = false, warm = false, frame = 0;
  const draw = () => {
    if (dead || !warm) return;
    const W = canvas.clientWidth, H = canvas.clientHeight;
    if (!W || !H) return;
    if (W !== w || H !== h) {
      w = W;
      h = H;
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, sharp));
      r.setSize(W, H, false);
      camera.aspect = W / H;
      camera.setViewOffset(W, H, 0, -H * 0.05, W, H);
      camera.updateProjectionMatrix();
    }
    r.render(scene, camera);
  };
  const soft = (on: boolean) => {
    sharp = on ? 1 : 1.5;
    w = 0;
    draw();
  };
  const mark = new Image();
  mark.onload = () => {
    if (dead) return;
    round = mark;
    paint();
    screen.needsUpdate = true;
    draw();
  };
  mark.src = BRAND_MARK;
  const watch = new ResizeObserver(draw);
  watch.observe(canvas);

  const light = (color: string, mine: boolean) => {
    const team = glow(color);
    edge.color.copy(team);
    low.color.copy(team);
    cancelAnimationFrame(frame);
    if (!mine) return draw();
    face = [`#${team.clone().multiplyScalar(0.25).getHexString()}`, `#${team.getHexString()}`];
    paint();
    screen.needsUpdate = true;
    wall.emissive.copy(team).multiplyScalar(0.09);
    const from = [sky.color.clone(), key.color.clone(), rim.color.clone(), ...beams.map((m) => (m.uniforms["c"]!.value as THREE.Color).clone()), ...cols.map((m) => m.color.clone()), pod.color.clone()];
    const to = [team.clone().lerp(new THREE.Color("#ffffff"), 0.35), team.clone().lerp(new THREE.Color(WARM), 0.5), team, ...beams.map(() => team), team, team.clone().lerp(new THREE.Color("#ffffff"), 0.55), team];
    const targets = [sky.color, key.color, rim.color, ...beams.map((m) => m.uniforms["c"]!.value as THREE.Color), ...cols.map((m) => m.color), pod.color];
    const t0 = performance.now();
    const turn = () => {
      const u = still ? 1 : Math.min(1, (performance.now() - t0) / 700);
      targets.forEach((c, i) => c.lerpColors(from[i]!, to[i]!, u));
      rim.intensity = 1.4 + u * 2.2;
      sky.intensity = 1.5 + u * 0.9;
      for (const m of beams) m.uniforms["k"]!.value = 0.2 + u * 0.18;
      draw();
      if (u < 1 && !dead) frame = requestAnimationFrame(turn);
    };
    turn();
  };

  const dispose = () => {
    dead = true;
    cancelAnimationFrame(frame);
    watch.disconnect();
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      for (const x of [m.material].flat()) {
        if (!x) continue;
        (x as THREE.MeshBasicMaterial).map?.dispose();
        x.dispose();
      }
      (o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).dispose();
    });
    r.dispose();
    r.forceContextLoss();
    // (Safari holds a dropped canvas's memory long after.)
    canvas.width = canvas.height = 1;
  };

  // The hall is still unseen, so it is warmed in small turns and the draft never stalls: the shaders first (off the main
  // thread where the phone can), then it is drawn a kind of thing at a time, which is when each is handed to the graphics.
  const turn = () => new Promise<void>((done) => window.setTimeout(done, 0));
  const ready = (async () => {
    await turn();
    await r.compileAsync(scene, camera);
    const kinds = new Map<string, THREE.Object3D[]>();
    for (const o of scene.children) {
      const m = (o as THREE.Mesh).material;
      if (!m) continue;
      const kind = o.type + ((o as THREE.InstancedMesh).isInstancedMesh ? "I" : "") + [m].flat()[0]!.type;
      (kinds.get(kind) ?? kinds.set(kind, []).get(kind)!).push(o);
      o.visible = false;
    }
    for (const group of kinds.values()) {
      await turn();
      if (dead) return;
      for (const o of group) o.visible = true;
      warm = true;
      draw();
      warm = false;
    }
    warm = true;
    draw();
  })();
  return { scene, camera, spot: new THREE.Vector3(0, FLOOR, FRONT - 6), light, draw, soft, ready, dispose };
}
