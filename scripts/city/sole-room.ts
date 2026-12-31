/**
 * City · SOLE DOCTOR from the inside: your own pair on the bench, turning slowly, two rows of colours and "Put them on". Opened from Hoops Street
 * (hoops.ts) and fetched only then. The pair is your player from the ankles down, as THE SHOE WALL's pictures are made. The rules: sole.ts.
 */
import * as THREE from "three";
import { keepOutfit, myOutfit } from "@/components/park/clothes/mine";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, BI, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { roomSound } from "@/components/rebuild/gameday/audio/rooms";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { cityYou } from "./city-you";
import { OUT, OUT_CSS } from "./out";
import { forgetful, roomCover, roomShaders } from "./room-ready";
import { COLOURS, DOCTOR_HELLOS, DOCTOR_SAYS, laced, paintLace, paintSole } from "./sole";
import { town } from "./town";

/** What the Doctor wears. */
const DOCTOR: Outfit = { top: "tee", topA: "#1f6f74", topB: "#f3e6cc", topP: "plain", low: "shorts", lowA: "#2a211a", lowB: "#f3e6cc", hat: "none", hatA: "#1f6f74", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#1f6f74", sole: "#eeeeee" };

export async function soleRoom(host: HTMLElement, out: () => void, night = false): Promise<void> {
  const shell = host.appendChild(document.createElement("div"));
  shell.style.cssText = "position:fixed;inset:0;z-index:30;background:#2a1f1c;overflow:hidden;touch-action:manipulation";
  const cover = roomCover(shell, "SOLE DOCTOR");
  const r = new THREE.WebGLRenderer({ canvas: shell.appendChild(Object.assign(document.createElement("canvas"), { style: "display:block" })) as HTMLCanvasElement, antialias: true });
  r.debug.checkShaderErrors = false;
  r.localClippingEnabled = true;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const forget = forgetful(r);
  const things: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(o: T): T => (things.push(o), o);
  let man: { meshes: THREE.Object3D[]; dispose(): void } | null = null;
  let shut = false;
  const close = () => {
    if (shut) return;
    shut = true;
    r.setAnimationLoop(null);
    removeEventListener("resize", fit);
    shell.remove();
    man?.dispose();
    for (const t of things) t.dispose();
    r.dispose();
    r.forceContextLoss();
    forget();
  };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(night ? "#2a1f1c" : "#4a3428");
  const lamp = new THREE.DirectionalLight("#ffd9a0", 2.6);
  lamp.position.set(2, 6, 4);
  scene.add(lamp, new THREE.HemisphereLight("#fff1d8", "#5a3a2a", 1.1));
  const solid = (g: THREE.BufferGeometry, c: string, x: number, y: number, z: number, glow = false) => {
    const m = new THREE.Mesh(keep(g), keep(glow ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 })));
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };
  const block = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => solid(new THREE.BoxGeometry(w, h, d), c, x, y, z);
  const rod = (r: number, long: number, c: string, x: number, y: number, z: number) => solid(new THREE.CylinderGeometry(r, r, long, 14), c, x, y, z);
  // The bench, its drawers down to the floor, and the wall behind the man.
  block(4.6, 0.26, 2.2, "#9a663c", 0, -0.14, 0);
  block(4.3, 2.9, 1.9, "#6f4526", 0, -1.72, -0.05);
  for (const y of [-0.75, -1.55, -2.35]) for (const x of [-1.05, 1.05]) (block(1.9, 0.68, 0.06, "#835432", x, y, 0.93), block(0.5, 0.08, 0.08, "#d9a94a", x, y + 0.12, 0.99));
  block(9, 8, 0.12, night ? "#3a2a22" : "#57392a", 0, 0.6, -2.9);
  // His tools on the wall: a hammer, a brush, three bottles; and three lasts on a shelf.
  rod(0.05, 0.9, "#c89a62", -1.35, 2.05, -2.75);
  block(0.5, 0.2, 0.18, "#5c6472", -1.35, 2.55, -2.75);
  block(0.62, 0.2, 0.16, "#b98a58", 1.3, 2.5, -2.75);
  block(0.56, 0.16, 0.12, "#1d1a18", 1.3, 2.32, -2.75);
  block(3.4, 0.1, 0.5, "#8a5a34", 0, 0.95, -2.6);
  for (const [x, c] of [[-1.45, "#e8532a"], [-1.15, "#2f5fd0"], [-0.85, "#2f8f5b"]] as const) (rod(0.11, 0.42, c, x, 1.21, -2.6), rod(0.045, 0.12, "#f4f4f0", x, 1.48, -2.6));
  for (const x of [0.6, 1.05, 1.5]) {
    const last = solid(new THREE.CapsuleGeometry(0.13, 0.3, 4, 12), "#d9b98a", x, 1.16, -2.55);
    last.rotation.z = Math.PI / 2 - 0.15;
    last.scale.set(1, 1, 0.8);
    rod(0.06, 0.2, "#d9b98a", x - 0.14, 1.34, -2.55);
  }
  // The lamp on its cord, whole, and its warm light on the bench.
  rod(0.02, 1.4, "#14161b", 0.95, 3.75, -0.7);
  solid(new THREE.CylinderGeometry(0.16, 0.5, 0.36, 24, 1, true), "#e8a23c", 0.95, 2.9, -0.7).material.side = THREE.DoubleSide;
  solid(new THREE.SphereGeometry(0.16, 16, 12), "#fff0c0", 0.95, 2.76, -0.7, true);
  const warm = new THREE.PointLight("#ffc46a", 9, 7, 1.6);
  warm.position.set(0.7, 2.3, 0);
  scene.add(warm);
  /** The pair is shown a little bigger than it was made: the cut at the ankle is in the room's measure, so it grows with them. */
  const BIG = 1.3;
  const turn = new THREE.Group();
  turn.scale.setScalar(BIG);
  scene.add(turn);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  function fit() {
    const [w, h] = [innerWidth, innerHeight];
    r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    r.setSize(w, h);
    cam.aspect = w / h;
    // (Upright the colours take the lower part: the bench sits in the upper.)
    cam.setViewOffset(w, h, 0, w > h ? 0 : h * (h < 700 ? 0.19 : 0.08), w, h);
    // (The whole pair is in the picture however it is turned; from a little above, so the laces are seen.)
    const far = Math.max(7.5, 6 / cam.aspect);
    cam.position.set(0, 0.6 + far * 0.34, far);
    cam.lookAt(0, 0.6, 0);
    cam.updateProjectionMatrix();
  }
  fit();
  addEventListener("resize", fit);

  let wear: Outfit, num: string, ht: number, wt: number, look: Awaited<ReturnType<typeof cityYou>>["look"];
  try {
    const you = await cityYou();
    [wear, num, ht, wt, look] = [you.wear, you.num, you.ht, you.wt, you.look];
    await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1, [...piecesOf(wear), ...piecesOf(DOCTOR)]).then(loadPrints)]);
  } catch (e) {
    close();
    throw e;
  }
  const ap = appearanceOf({ id: "city-you", ht, wt, ...(look ? { look } : {}) } as Parameters<typeof appearanceOf>[0]);
  /** What closes a shoe where the man was cut off: its dark lining, a padded edge and the tongue, fitted to the cut itself. */
  let trim: { dispose(): void }[] = [], mine: { dispose(): void }[] = [];
  keep({ dispose: () => mine.forEach((g) => g.dispose()) });
  function collar(meshes: THREE.Mesh[], side: number, top: number, o: Outfit): THREE.Mesh[] {
    const v = new THREE.Vector3(), box = new THREE.Box3().makeEmpty();
    for (const mesh of meshes) {
      const n = mesh.geometry.getAttribute("position").count;
      for (let i = 0; i < n; i++) {
        mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld);
        if (Math.abs(v.y - top) < 0.06 && v.x * side > 0) box.expandByPoint(v);
      }
    }
    if (box.isEmpty()) return [];
    const [c, s] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())];
    const [rx, rz] = [(s.x / 2) * 0.9, (s.z / 2) * 0.92];
    const part = (g: THREE.BufferGeometry, colour: string) => {
      const mat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.7 });
      trim.push(g, mat);
      return new THREE.Mesh(g, mat);
    };
    const lining = part(new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2), "#2a2420");
    lining.scale.set(rx, 1, rz);
    lining.position.set(c.x, top - 0.012, c.z);
    const edge = part(new THREE.TorusGeometry(1, 0.13, 10, 32).rotateX(Math.PI / 2), o.shoe);
    edge.scale.set(rx, Math.min(rx, rz), rz);
    edge.position.set(c.x, top - 0.02, c.z);
    const tongue = part(new THREE.CapsuleGeometry(rx * 0.5, rz * 0.35, 4, 12), o.shoe);
    tongue.scale.set(1, 1, 0.3);
    tongue.rotation.x = 0.8;
    tongue.position.set(c.x, top + rz * 0.04, c.z + rz * 0.95);
    // Three laces over the front of the opening, each as wide as the shoe is there.
    const laces = [0.18, 0.44, 0.68].map((at) => {
      const wide = 2 * rx * Math.sqrt(1 - at * at);
      const lace = part(new THREE.CapsuleGeometry(rx * 0.09, wide, 3, 8).rotateZ(Math.PI / 2), o.lace ?? o.soleMade ?? o.sole);
      lace.position.set(c.x, top + rx * 0.08, c.z + rz * at);
      return lace;
    });
    return [lining, edge, tongue, ...laces];
  }
  /** His pair as `o` paints it: the man standing, and everything over the ankle cut away. */
  function pair(o: Outfit) {
    const a = new Athlete(6.5, ap.build, "arcade", true);
    const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num, name: "", shoe: o.shoe, accent: o.shoeB, sole: o.sole, sock: "#ffffff" };
    const m = withPaint([o], () => makeHero(a, { ap, build: ap.build, gear: gearOfOutfit(o), kit, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]));
    const d = new Drive();
    a.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
    for (let k = 0; k < 40; k++) {
      a.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: k === 0, clock: k / 60, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
      a.finish(d, 1 / 60, k === 0);
    }
    // (His feet side by side, as a pair stands in a box: shoe.ts.)
    const ahead = new THREE.Vector3(0, 0, 1);
    a.root.updateMatrixWorld(true);
    for (const [t, f, n] of [[BI.thighp, BI.footp, 1], [BI.thighn, BI.footn, -1]] as const) (a.bones[t]!.rotateOnWorldAxis(ahead, -n * 0.1), a.root.updateMatrixWorld(true), a.bones[f]!.rotateOnWorldAxis(ahead, n * 0.1));
    a.root.updateMatrixWorld(true);
    const at = a.bones[BI.footp]!.getWorldPosition(new THREE.Vector3()).add(a.bones[BI.footn]!.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
    a.root.position.set(-at.x, 0, -at.z - 0.15);
    const top = o.shoes === "hightop" || o.shoes === "boots" ? 0.8 : 0.46;
    const cut = [new THREE.Plane(new THREE.Vector3(0, -1, 0), top * BIG)];
    for (const mesh of m.meshes) for (const mat of [(mesh as THREE.Mesh).material].flat()) Object.assign(mat, { side: THREE.DoubleSide, clippingPlanes: cut });
    a.root.updateMatrixWorld(true);
    const shoes = new THREE.Group();
    shoes.add(a.root);
    for (const side of [1, -1]) shoes.add(...collar(m.meshes as THREE.Mesh[], side, top, o));
    for (const old of [...turn.children]) turn.remove(old);
    for (const g of mine) g.dispose();
    mine = trim;
    trim = [];
    turn.add(shoes);
    man?.dispose();
    man = m as unknown as typeof man;
  }
  const now = { sole: wear!.soleMade ? wear!.sole : null, lace: wear!.lace ?? null } as { sole: string | null; lace: string | null };
  const painted = (o: Outfit) => paintLace(paintSole(o, now.sole), now.lace);
  pair(painted(wear!));

  // The Doctor himself, behind his bench; he says one line as you come in.
  const who = appearanceOf({ id: "sole-doctor", ht: 72, wt: 190 } as Parameters<typeof appearanceOf>[0]);
  const doc = new Athlete(4.9, who.build, "arcade", true);
  const coat = { body: DOCTOR.topA, edge: DOCTOR.topB, ink: DOCTOR.topB, word: "", num: "", name: "", shoe: DOCTOR.shoe, accent: DOCTOR.shoeB, sole: DOCTOR.sole, sock: "#ffffff" };
  const doctor = withPaint([DOCTOR], () => makeHero(doc, { ap: who, build: who.build, gear: gearOfOutfit(DOCTOR), kit: coat, level: 1, seed: 11 } as Parameters<typeof makeHero>[1]));
  keep(doctor as unknown as { dispose(): void });
  const still = new Drive();
  doc.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
  for (let k = 0; k < 40; k++) {
    doc.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: k === 0, clock: k / 60, seed: 0.7 } as Parameters<Athlete["move"]>[0]);
    doc.finish(still, 1 / 60, k === 0);
  }
  doc.root.position.set(-0.95, -2.9, -2.1);
  scene.add(doc.root);
  const hello = shell.appendChild(document.createElement("div"));
  hello.style.cssText = "position:absolute;left:84px;right:16px;top:max(12px,env(safe-area-inset-top));padding:12px 14px;border-radius:14px;background:#fffdf6;color:#1b2740;text-align:center;font:800 16px system-ui,sans-serif;pointer-events:none;transition:opacity .4s";
  hello.textContent = DOCTOR_HELLOS[Math.floor(Math.random() * DOCTOR_HELLOS.length)]!;
  const hush = setTimeout(() => (hello.style.opacity = "0"), 4500);
  keep({ dispose: () => clearTimeout(hush) });

  // ── the colours ──
  const panel = shell.appendChild(document.createElement("div"));
  panel.style.cssText = "position:absolute;left:0;right:0;bottom:max(12px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;align-items:center;color:#fff;font:700 14px system-ui,sans-serif";
  /** A short screen has smaller buttons, so the pair stays clear of them. */
  const SIZE = innerHeight < 700 ? 36 : 44;
  const chips = (name: "sole" | "lace", title: string) => {
    const row = panel.appendChild(document.createElement("div"));
    row.style.cssText = "display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;max-width:340px;padding:0 8px";
    const head = row.appendChild(document.createElement("div"));
    head.textContent = title;
    head.style.cssText = "width:100%;text-align:center;letter-spacing:.08em";
    const all: [string | null, HTMLButtonElement][] = [];
    const mark = () => all.forEach(([c, b]) => ((b.style.outline = c === now[name] ? "3px solid #fff" : "1px solid rgba(255,255,255,.35)"), b.setAttribute("aria-pressed", String(c === now[name]))));
    for (const c of [null, ...COLOURS]) {
      const b = row.appendChild(document.createElement("button"));
      b.style.cssText = `height:${SIZE}px;min-width:${SIZE}px;border:0;border-radius:${SIZE / 2}px;outline-offset:2px;touch-action:manipulation;${c ? `width:${SIZE}px;background:${c}` : "padding:0 12px;background:#14161b;color:#fff;font:700 13px system-ui,sans-serif"}`;
      if (c) b.setAttribute("aria-label", `${title.toLowerCase()} ${c}`);
      else b.textContent = "As made";
      b.onclick = () => {
        now[name] = c;
        mark();
        roomSound("shoeOn");
        pair(painted(wear!));
      };
      all.push([c, b]);
    }
    mark();
  };
  chips("sole", "SOLES");
  if (laced(wear!)) chips("lace", "LACES");
  const done = panel.appendChild(document.createElement("button"));
  done.textContent = "Put them on";
  done.style.cssText = "height:56px;min-width:220px;border:0;border-radius:16px;background:#f0b84a;color:#20242c;font:800 20px system-ui,sans-serif;touch-action:manipulation";
  const leave = shell.appendChild(document.createElement("button"));
  leave.style.cssText = OUT_CSS;
  leave.textContent = OUT;
  /** Out without putting them on: nothing changes. */
  leave.onclick = () => (close(), out());
  let front = false;
  done.onclick = () => {
    front = true;
    panel.style.display = leave.style.display = hello.style.display = "none";
    const says = shell.appendChild(document.createElement("div"));
    says.style.cssText = "position:absolute;left:16px;right:16px;bottom:18%;padding:14px;border-radius:14px;background:#fffdf6;color:#1b2740;text-align:center;font:800 18px system-ui,sans-serif";
    says.textContent = DOCTOR_SAYS[Math.floor(Math.random() * DOCTOR_SAYS.length)]!;
    // (Kept in the closet first: a phone that cuts off here has them on the next time.)
    keepOutfit(painted(myOutfit()));
    const dressed = town.shoes?.(painted);
    void Promise.all([dressed, new Promise((ok) => setTimeout(ok, 1400))]).catch(() => undefined).finally(() => (close(), out()));
  };

  await roomShaders(r, scene, cam, false);
  cover.gone();
  let last = performance.now();
  r.setAnimationLoop((t: number) => {
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
    last = t;
    turn.rotation.y = front ? 0 : turn.rotation.y + dt * 0.6;
    r.render(scene, cam);
  });
}
