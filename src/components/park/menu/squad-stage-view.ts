/** What draws the squad (squad-stage.tsx). Loaded only when a squad is shown. Colors here are light and paint, not app theme. */
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import * as THREE from "three";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { gearForGame, loadStreet, piecesOf } from "@/components/park/clothes/wear";
import { arcadeAppearance } from "@/components/rebuild/nba/gameday/arcade-looks";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import type { StageMan } from "./squad-stage";

const LEVEL = 1;
/** How each spot stands, so three men never stand alike. */
// (Basketball's own standing moves: the shared list of names only knows the ones both sports have.)
const POSES = ["i_hips", "i_tall", "i_shake"] as string[] as Move[];
interface Up {
  key: string;
  ath: Athlete;
  man: { meshes: THREE.SkinnedMesh[]; dispose(): void };
  seed: number;
}
export async function openStage(canvas: HTMLCanvasElement) {
  await Promise.all([loadAthletes("nba"), loadHero(LEVEL)]);
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xfff0dd, 3);
  key.position.set(4, 13, 9);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.normalBias = 0.03;
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -6 });
  const [cool, warm] = [new THREE.DirectionalLight(0x9fc4ff, 2.4), new THREE.DirectionalLight(0xffd9a0, 1.6)];
  cool.position.set(-6, 6, -7);
  warm.position.set(6, 5, -7);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.ShadowMaterial({ opacity: 0.42 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(new THREE.HemisphereLight(0xe6ecff, 0x6a5a48, 1.3), key, cool, warm, floor);
  const shape = new THREE.MeshBasicMaterial({ color: 0x2a3042 });
  const cam = new THREE.PerspectiveCamera(22, 1, 0.1, 200);
  const up: (Up | undefined)[] = [];
  let step = 4;
  const size = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    r.setSize(w, h, false);
    cam.aspect = w / h;
    // Far enough back for the tallest man and for a third of the width each.
    const half = Math.tan((cam.fov * Math.PI) / 360);
    const d = Math.max(8.1 / (2 * half), (3 * 3.95) / (2 * half * cam.aspect));
    step = (2 * d * half * cam.aspect) / 3;
    cam.position.set(0, 4.4, d);
    cam.lookAt(0, 3.6, 0);
    cam.updateProjectionMatrix();
  };
  const watch = new ResizeObserver(size);
  watch.observe(canvas);
  size();
  let dead = false;
  let turn = 0;
  const drop = (i: number) => {
    const u = up[i];
    if (!u) return;
    u.man.dispose();
    u.ath.root.removeFromParent();
    up[i] = undefined;
  };
  const show = async (men: readonly StageMan[]) => {
    const mine = ++turn;
    // (Clothes that don't come: he stands there in a uniform.)
    await Promise.all(men.map((m) => (m.outfit ? loadStreet(LEVEL, piecesOf(m.outfit)).catch(() => undefined) : null)));
    if (dead || mine !== turn) return;
    men.forEach((m, i) => {
      const k = JSON.stringify(m);
      if (up[i]?.key === k) return;
      drop(i);
      const ap = appearanceOf({ id: m.id, ht: m.ht, wt: m.wt, ...(m.look ? { look: m.look } : {}) } as Parameters<typeof appearanceOf>[0]);
      const ath = new Athlete(m.ht / 12, ap.build, "arcade", true);
      const seed = [...m.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
      const blue = "#1d4ed8";
      const man = makeHero(ath, { ap: arcadeAppearance(ap, m.id), build: ap.build, gear: gearForGame(m.outfit, [LEVEL]), level: LEVEL, seed, kit: { body: blue, edge: "#f8fafc", ink: "#f8fafc", word: "", num: m.num ?? "1", name: "", shoe: m.outfit?.shoe ?? "#f8fafc", accent: m.outfit?.shoeB ?? blue, sole: m.outfit?.sole ?? "#f8fafc", sock: "#f8fafc", side: 1 } });
      // (The shape of somebody, not a person yet.)
      if (m.dark) for (const x of man.meshes) x.material = shape;
      scene.add(ath.root);
      up[i] = { key: k, ath, man, seed };
    });
    for (let i = men.length; i < up.length; i++) drop(i);
  };
  let raf = 0;
  let last = 0;
  const frame = (t: number) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    if (document.hidden || t - last < 15) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    up.forEach((u, i) => {
      if (!u) return;
      const a = u.ath;
      a.root.position.set((i - (up.length - 1) / 2) * step, 0, i === 1 ? 0.5 : 0);
      // The two outside turn a little toward the middle.
      a.root.rotation.y = (1 - i) * 0.24;
      a.shape[0] = a.shape[1] = "easy";
      a.root.updateMatrixWorld(true);
      const first = !u.man.meshes[0]!.userData["seen"];
      a.move({ dt, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: first, clock: t / 1000 + (u.seed % 7), seed: (u.seed % 97) / 97, hoops: true, stand: POSES[i % 3]! });
      const d = new Drive();
      d.look = 0;
      a.finish(d, dt, first);
      a.flow(dt, first);
      u.man.meshes[0]!.userData["seen"] = true;
    });
    r.render(scene, cam);
  };
  raf = requestAnimationFrame(frame);
  return {
    show: (m: readonly StageMan[]) => void show(m),
    stop() {
      dead = true;
      cancelAnimationFrame(raf);
      watch.disconnect();
      up.forEach((_, i) => drop(i));
      floor.geometry.dispose();
      floor.material.dispose();
      shape.dispose();
      r.dispose();
      r.forceContextLoss();
    },
  };
}
