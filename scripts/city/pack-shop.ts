/**
 * City · PACK DAY as a room: shelves of boxes, posters, the lamp, a glass counter and the man behind it, drawn like the street
 * (pack-room.ts lays the pack and the cards over it). The room is up at once; the man walks in when his clothes are there.
 */
import * as THREE from "three";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { loadPrints, loadStreet, piecesOf, type Outfit } from "@/components/park/clothes/wear";
import { faces } from "./corner-paint";
import { alive, loadFull } from "./full";
import { nightAt } from "./hour";
import { roomCover, roomShaders } from "./room-ready";
import { FULL } from "./people";
import { litMaker, roomLamps, shadowed, slabOf } from "./room-lit";
import { softFor, softStreet, softly } from "./soft";

const [WOOD, DARK, CREAM, NAVY, CORAL, TEAL, SUN, GOLD] = ["#b5814c", "#7d5530", "#efe2c8", "#27324f", "#e8735a", "#1f8f95", "#f0b84a", "#e9b949"];

/** What the man behind the counter needs. Ask for it on the street (before the door), and he is standing there when the room shows. */
let ready: Promise<void> | null = null;
export function packReady(): Promise<void> {
  ready ??= (async () => {
    const { lou, fit } = dress();
    await Promise.all([faces(), loadAthletes("nba"), loadHero(1), loadInk(), want("nba-offball")]);
    await loadFull([1], piecesOf(lou.day));
    await loadStreet(1, piecesOf(fit)).then(loadPrints);
  })();
  // (Broken off: asked for again next time.)
  ready.catch(() => (ready = null));
  return ready;
}
const dress = () => {
  const amos = FULL.find((p) => p.id === "city-amos")!, lou = FULL.find((p) => p.id === "city-lou")!;
  const fit: Outfit = { ...lou.day, top: "ltee", topA: "#3f6b4a", topB: "#f3e6cc", topX: "none", hat: "cap", low: "longs", lowA: "#4a4f58" };
  return { amos, lou, fit };
};

export function packShop(host: HTMLElement): () => void {
  const asked = new URLSearchParams(location.search).get("hour"), night = asked ? asked === "night" : nightAt(null);
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
  host.prepend(canvas);
  let r: THREE.WebGLRenderer;
  try {
    r = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    // (No picture to be had: the pack opens without its room.)
    canvas.remove();
    return () => {};
  }
  r.debug.checkShaderErrors = false;
  r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
  const trash: { dispose(): void }[] = [], keep = <T extends { dispose(): void }>(o: T) => (trash.push(o), o);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 0.5, 90);
  scene.background = new THREE.Color(night ? "#2a1d22" : "#c9a67c");
  // (The two lamps, and what comes in from the street behind whoever stands here.)
  r.toneMapping = THREE.ACESFilmicToneMapping;
  roomLamps(scene, r, [{ at: [-2.6, 9.6, 0.5], to: [-3.4, 2, -7.4] }, { at: [6.5, 9.6, 0.5], to: [6, 2, -7.4] }].map((l) => ({ ...(l as { at: [number, number, number]; to: [number, number, number] }), much: night ? 460 : 380 })), night);
  const door = new THREE.DirectionalLight(night ? "#9fb0e8" : "#fff3df", night ? 0.6 : 1.2);
  door.position.set(4, 7, 12);
  scene.add(door);
  void softFor("pack");
  softStreet(scene, "pack", 1);

  const k = litMaker(keep);
  const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: string, lit = false) => k.box(x0, x1, y0, y1, z0, z1, c, lit);
  // Floor, the back wall in Fresh Cuts' way: warm above, teal panels below.
  scene.add(slabOf(keep, "wood", "#e6cfa6", [-22, -0.4, -9], [22, 0, 8], { rough: 0.4 }), slabOf(keep, "plaster", "#e8a87c", [-22, 0, -8.6], [22, 14, -8.2]), slabOf(keep, "metal", "#1c7f86", [-22, 0, -8.6], [22, 2.6, -8.05], { rough: 0.5 }));
  // Three shelves of sealed boxes, binders among them.
  const inks = [CORAL, TEAL, SUN, NAVY, "#f6efe2", "#58a85a"];
  for (const [row, y] of [2.9, 4.5, 6.1].entries()) {
    box(-20, 20, y - 0.22, y, -8.2, -7.2, DARK);
    let x = -19.6;
    for (let i = 0; x < 19.5; i++) {
      const w = [1.1, 0.42, 1.5, 0.42, 0.42, 0.9][(i + row * 2) % 6]!, h = w < 0.5 ? 1.2 + ((i * 3) % 3) * 0.08 : 0.8 + ((i * 7 + row) % 4) * 0.14, c = inks[(i * 5 + row) % 6]!;
      box(x, x + w, y, y + h, -8, -7.4, c);
      if (w > 0.8) box(x + 0.14, x + w - 0.14, y + h * 0.3, y + h * 0.66, -7.4, -7.37, i % 2 ? CREAM : GOLD);
      x += w + 0.14;
    }
  }
  // Framed cards over the shelves, and two lamps.
  for (let i = -4; i <= 4; i++) {
    const x = i * 3.4 + 1.7;
    box(x - 0.75, x + 0.75, 7.3, 9.4, -8.2, -8.05, GOLD);
    box(x - 0.6, x + 0.6, 7.45, 9.25, -8.05, -8.02, inks[(i + 6) % 4]!);
    box(x - 0.28, x + 0.28, 8.1, 8.8, -8.02, -8, CREAM);
  }
  for (const x of [-2.6, 6.5]) {
    box(x - 0.03, x + 0.03, 6.9, 12, -3.5, -3.44, "#1b1e26");
    k.add(new THREE.CylinderGeometry(0.28, 0.85, 0.6, 20), "#1d2740", new THREE.Matrix4().makeTranslation(x, 6.7, -3.47), true);
    k.add(new THREE.SphereGeometry(0.3, 14, 10), "#ffe7b0", new THREE.Matrix4().makeTranslation(x, 6.42, -3.47), true);
  }
  // The counter: wood below, a glass case on it with cards standing in a row, a brass edge.
  box(-20, 20, 0, 1.5, -1.6, 0, WOOD);
  for (let x = -19; x < 20; x += 2.6) box(x, x + 2.1, 0.25, 1.25, 0, 0.05, DARK);
  box(-20, 20, 1.5, 2.75, -1.6, -1.5, "#16313f");
  box(-20, 20, 1.5, 1.62, -1.5, 0, "#f6efe2");
  for (let x = -19, i = 0; x < 19; x += 1.15, i++) {
    box(x, x + 0.72, 1.66, 2.62, -0.9, -0.84, inks[i % 6]!);
    box(x + 0.1, x + 0.62, 1.95, 2.5, -0.84, -0.82, CREAM);
  }
  // (The glass on top: one sees into the case, and it catches the lamps.)
  const glass = new THREE.Mesh(keep(new THREE.BoxGeometry(40, 0.08, 1.8)), keep(new THREE.MeshStandardMaterial({ color: "#cfeaf2", roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.45 })));
  glass.position.set(0, 2.8, -0.8);
  scene.add(glass);
  box(-20, 20, 2.75, 2.82, 0.1, 0.18, GOLD);
  scene.add(k.mesh());
  softly(scene);
  (window as { PACK?: unknown }).PACK = { scene };

  let man: ReturnType<typeof alive> | null = null, dead = false, frame = 0, last = 0;
  // (Not before its shaders are made: drawn at once, the game stood still 2 s going in.)
  let shown = false;
  const draw = () => !dead && shown && r.render(scene, cam);
  const lay = () => {
    const [w, h] = [host.clientWidth || innerWidth, host.clientHeight || innerHeight];
    r.setSize(w, h, false);
    cam.aspect = w / h;
    cam.position.set(0, 7.4, 13.5);
    cam.lookAt(0, 5.2, 0);
    // (The eye's level sits near the top of the screen: the shop above, the counter under the cards.)
    cam.setViewOffset(w, h, 0, h * (h > w ? 0.16 : 0.11), w, h);
    if (man) man.ath.root.position.x = -Math.min(7.2, (w / h) * 3.4);
    draw();
  };
  lay();
  const watch = new ResizeObserver(lay);
  watch.observe(host);

  // (Nobody pops in: the words stay over the room until he stands in it. Back stays on top of them. A man who never comes is not waited for.)
  const cover = roomCover(host, "PACK DAY"), late = setTimeout(() => ((shown = true), draw(), cover.gone()), 8000);
  void (async () => {
    await packReady();
    if (dead) return;
    const { amos, lou, fit } = dress();
    const { pack: _p, reach: _r, serves: _s, holds: _h, walrus: _w, ...plain } = { ...amos, serves: false } as typeof amos & { pack?: unknown };
    man = alive({ ...plain, id: "city-cards", name: "", size: 0.98, look: { ...amos.look, skin: "#8d5a3c" }, day: fit, night: fit, pose: "i_tall", holds: null, bow: 0.06, tilt: [-0.15, 0, 0] } as typeof lou, night, 1, -42);
    man.ath.root.position.set(0, 0, -3);
    man.ath.root.rotation.y = 0.25;
    scene.add(man.ath.root);
    shadowed(man.ath.root);
    softly(man.ath.root);
    await roomShaders(r, scene, cam, false);
    if (dead) return;
    shown = true;
    lay();
    cover.gone();
    // (He breathes and looks about; twelve pictures a second is plenty behind a counter.)
    const run = (now: number) => {
      if (dead) return;
      frame = requestAnimationFrame(run);
      if (now - last < 80) return;
      man!.step(Math.min(0.2, (now - (last || now)) / 1000), 0);
      last = now;
      draw();
    };
    frame = requestAnimationFrame(run);
  })().catch(() => ((shown = true), draw(), cover.gone()));

  return () => {
    dead = true;
    clearTimeout(late);
    cover.gone();
    cancelAnimationFrame(frame);
    watch.disconnect();
    for (const o of trash) o.dispose();
    r.dispose();
    // (Handed back at once: a phone runs out after a few, and the street wants its own back.)
    r.forceContextLoss();
    canvas.remove();
  };
}
