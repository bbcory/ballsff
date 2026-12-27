/** What draws the squad (squad-stage.tsx). Loaded only when a squad is shown. Colors here are light and paint, not app theme. */
import { watchScreen } from "@/lib/rebuild/phone-report";
import { lendSurface, takeBack } from "@/components/rebuild/gameday/spare-surface";
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import * as THREE from "three";
import { letGo } from "@/components/rebuild/gameday/let-go";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { gearForGame, loadPrints, loadStreet, piecesOf, withPaint } from "@/components/park/clothes/wear";
import { arcadeAppearance } from "@/components/rebuild/nba/gameday/arcade-looks";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import type { StageMan } from "./squad-stage";
import { stageGuard } from "./stage-guard";

export type Stage = Awaited<ReturnType<typeof openStage>>;

/** What the camera is on: how high (a share of him), how much of him fills the picture from top to bottom, and at least from side to side. */
export type Part = "full" | "top" | "chest" | "arms" | "hands" | "legs" | "calves" | "head" | "feet" | "shoes";
type Shot = [high: number, tall: number, wide: number];
const PARTS: Record<Part, Shot> = { full: [0.55, 1.24, 0.66], top: [0.755, 0.68, 0.64], legs: [0.33, 0.74, 0.5], head: [0.925, 0.35, 0.35], chest: [0.72, 0.4, 0.4], arms: [0.68, 0.66, 0.72], hands: [0.47, 0.42, 0.72], calves: [0.17, 0.36, 0.42], feet: [0.095, 0.3, 0.47], shoes: [0.36, 0.8, 0.6] };
/** How each spot stands, so three men never stand alike. */
// (Basketball's own standing moves: the shared list of names only knows the ones both sports have.)
const POSES = ["i_hips", "i_tall", "i_shake"] as string[] as Move[];
interface Up {
  key: string;
  ath: Athlete;
  man: { meshes: THREE.SkinnedMesh[]; dispose(): void };
  seed: number;
}
/** `level`: how finely he is made (0 for one man close up). */
export async function openStage(LEVEL: 0 | 1 = 1, /** Built ahead in a picture nobody sees (warm.ts): not a screen for the phone report. */ ahead = false) {
  let paint = 0;
  const report = ahead ? null : watchScreen(LEVEL ? "Park menu" : "Closet", () => ({ level: LEVEL, sharp: r.getPixelRatio(), paint }));
  await Promise.all([loadAthletes("nba"), loadHero(LEVEL)]);
  const r = lendSurface();
  const canvas = r.domElement;
  const sharp = Math.min(2, window.devicePixelRatio || 1);
  if (r.getPixelRatio() !== sharp) r.setPixelRatio(sharp);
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
  let there = false;
  /** Paints being built for men just made: nothing is drawn until they are there. */
  let building = 0;
  let step = 4;
  let seats = 3;
  // How wide a place each man needs: a very heavy one more.
  let room = 4.3;
  // One man alone: where the camera is, where it is going, and how far he is turned.
  let at: Shot = [...PARTS.full];
  let to: Part = "full";
  let [turnNow, turnTo] = [0.3, 0.3];
  /** The camera on one man. */
  const frameOn = ([y, tall, wide]: Readonly<Shot>, H: number) => {
    const half = Math.tan((cam.fov * Math.PI) / 360);
    const d = Math.max((tall * H) / (2 * half), (wide * H) / (2 * half * cam.aspect));
    cam.position.set(0, y * H + d * 0.05, d);
    cam.lookAt(0, y * H, 0);
    cam.updateProjectionMatrix();
  };
  const size = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    if (canvas.width !== Math.floor(w * sharp) || canvas.height !== Math.floor(h * sharp)) r.setSize(w, h, false);
    cam.aspect = w / h;
    if (seats === 1) return;
    // Far enough back for the tallest man and for a third of the width each.
    const half = Math.tan((cam.fov * Math.PI) / 360);
    const d = Math.max(8.1 / (2 * half), (3 * room) / (2 * half * cam.aspect));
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
  /** The paint for everything there is in the closet: begun once he stands there in his own, and used by everybody made after that. */
  let everything: Promise<void> | null = null;
  const keep: Up[] = [];
  const lost = () => r.getContext().isContextLost();
  /** Builds somebody's paint off the frame. A card that let go of the picture never says it is done, so that is watched for: it was 45 seconds of nothing, for every tap. */
  const built = (o: THREE.Object3D): Promise<void> =>
    new Promise((ok) => {
      const began = performance.now(), end = () => ((paint += (performance.now() - began) / 1000), clearInterval(id), clearTimeout(late), ok());
      const id = setInterval(() => (dead || lost()) && end(), 250);
      const late = setTimeout(end, 45000);
      // (It throws at once on a picture that is lost already.)
      Promise.resolve()
        .then(() => r.compileAsync(o, cam, o === scene ? null : scene))
        .then(end, end);
    });
  const drop = (i: number) => {
    const u = up[i];
    if (!u) return;
    u.man.dispose();
    u.ath.root.removeFromParent();
    up[i] = undefined;
  };
  /** Makes one man, standing nowhere yet. */
  const make = (m: StageMan, k: string): Up => {
    const ap = appearanceOf({ id: m.id, ht: m.ht, wt: m.wt, ...(m.look ? { look: m.look } : {}) } as Parameters<typeof appearanceOf>[0]);
    const ath = new Athlete(m.ht / 12, ap.build, "arcade", true);
    const seed = [...m.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    const blue = "#1d4ed8";
    const man = makeHero(ath, { ap: arcadeAppearance(ap, m.id), build: ap.build, gear: gearForGame(m.outfit, [LEVEL]), level: LEVEL, seed, kit: { body: blue, edge: "#f8fafc", ink: "#f8fafc", word: "", num: m.num ?? "1", name: "", shoe: m.outfit?.shoe ?? "#f8fafc", accent: m.outfit?.shoeB ?? blue, sole: m.outfit?.sole ?? "#f8fafc", sock: "#f8fafc", side: 1 } });
    return { key: k, ath, man, seed };
  };
  /** One step of standing there. */
  const stand = (u: Up, dt: number, t: number, pose: string) => {
    const a = u.ath;
    const mesh = u.man.meshes[0]!;
    const first = !mesh.userData["seen"];
    mesh.userData["seen"] = true;
    a.shape[0] = a.shape[1] = "easy";
    a.root.updateMatrixWorld(true);
    a.move({ dt, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: first, clock: t + (u.seed % 7), seed: (u.seed % 97) / 97, hoops: true, stand: pose as Move });
    const d = new Drive();
    d.look = 0;
    a.finish(d, dt, first);
    a.flow(dt, first);
  };
  const show = async (men: readonly StageMan[]) => {
    const need = men.some((x) => x.wt > 270) ? 5 : 4.3;
    if (seats !== men.length || room !== need) {
      seats = men.length;
      room = need;
      size();
    }
    const mine = ++turn;
    // (Clothes that don't come: he stands there in a uniform.)
    await Promise.all(men.map((m) => (m.outfit ? loadStreet(LEVEL, piecesOf(m.outfit)).catch(() => undefined) : null)));
    if (dead || mine !== turn) return;
    let fresh = false;
    const worn = everything ? "all" : men.map((m) => m.outfit);
    men.forEach((m, i) => {
      const k = JSON.stringify(m);
      if (up[i]?.key === k) return;
      drop(i);
      const u = withPaint(worn, () => make(m, k));
      // (The shape of somebody, not a person yet.)
      if (m.dark) for (const x of u.man.meshes) x.material = shape;
      scene.add(u.ath.root);
      up[i] = u;
      fresh = true;
    });
    // His paint is seconds of work for a phone the first time: built off the frame, with the last picture left standing
    // (or the word that he is on his way), where it used to freeze the page. A phone that can't goes straight on.
    if (fresh) {
      building++;
      void built(scene).then(() => void building--);
    }
    for (let i = men.length; i < up.length; i++) drop(i);
  };
  let raf = 0;
  let last = 0;
  /** Drawing them threw: said once, and no more frames (the screen stands without them). */
  const guard = stageGuard(() => cancelAnimationFrame(raf));
  const frame = (t: number) => {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    guard.run(() => draw(t));
  };
  const draw = (t: number) => {
    if (document.hidden || t - last < 15) return;
    const dt = Math.min(0.05, (t - last) / 1000 || 0);
    last = t;
    const alone = seats === 1 ? up[0] : undefined;
    if (alone) {
      const k = 1 - Math.exp(-dt * 8);
      turnNow += (turnTo - turnNow) * k;
      at = at.map((v, i) => v + (PARTS[to][i]! - v) * k) as Shot;
      alone.ath.root.position.set(0, 0, 0);
      alone.ath.root.rotation.y = turnNow;
      frameOn(at, alone.ath.H);
    }
    up.forEach((u, i) => {
      if (!u) return;
      if (u !== alone) {
        u.ath.root.position.set((i - (up.length - 1) / 2) * step, 0, i === 1 ? 0.5 : 0);
        // The two outside turn a little toward the middle.
        u.ath.root.rotation.y = (1 - i) * 0.24;
      }
      stand(u, dt, t / 1000, alone ? "i_tall" : POSES[i % 3]!);
    });
    if (building || lost()) return;
    r.render(scene, cam);
    there ||= up.some(Boolean);
    if (there) report?.up(), report?.frame(t);
  };
  raf = requestAnimationFrame(frame);
  return {
    canvas,
    // (With somebody already standing there, one who can't be made leaves the picture as it is.)
    show: (m: readonly StageMan[]) => void show(m).catch((e: unknown) => (there ? console.error("squad stage", e) : guard.fail(e))),
    /** Called once if they can't be drawn, at once if that has happened already. */
    broke: guard.broke,
    /** Whether somebody has been drawn yet (the first picture of a man is the long one: the screen says so meanwhile). */
    there: () => there,
    lost,
    /**
     * Gets the paint of every garment, print and pattern ready behind him, once (seconds, off the frame). The small pictures wait for it; asked
     * for before he stands there it would only keep him waiting.
     */
    ahead(m: StageMan): Promise<void> {
      return (everything ??= (async () => {
        const u = withPaint("all", () => make(m, "ahead"));
        await built(u.ath.root);
        // (Kept until the end: a paint nobody uses any more is thrown away.)
        if (dead) u.man.dispose();
        else keep.push(u);
      })());
    },
    /** One man alone: turn him (radians), and come closer to a part of him. */
    spin: (by: number) => void (turnTo += by),
    look(p: Part, turn = 0.3) {
      to = p;
      // Back round to the front, the short way.
      turnTo = Math.round((turnTo - turn) / (Math.PI * 2)) * Math.PI * 2 + turn;
    },
    /** A small picture of a man in something, for a shelf: drawn between two frames, so nothing shows of it. Empty when it can't be. */
    async shot(m: StageMan, part: Part, turn = 0.3): Promise<string> {
      if (m.outfit) await Promise.all([loadStreet(LEVEL, piecesOf(m.outfit)), loadPrints()]).catch(() => undefined);
      if (dead) return "";
      // (His paint first, off the frame: this draws him at once, and the first time that stood the page still for seconds.)
      const u = withPaint(everything ? "all" : [m.outfit], () => make(m, "shot"));
      await everything;
      await built(u.ath.root);
      while (building && !dead) await new Promise((ok) => setTimeout(ok, 60));
      await new Promise((ok) => requestAnimationFrame(ok));
      const px = Math.min(canvas.width, canvas.height, 224);
      const out = document.createElement("canvas");
      const g = out.getContext("2d");
      if (dead || lost() || px < 32 || !g) {
        u.man.dispose();
        return "";
      }
      const [was, aspect] = [up.map((x) => x?.ath.root.visible), cam.aspect];
      for (const x of up) if (x) x.ath.root.visible = false;
      scene.add(u.ath.root);
      u.ath.root.rotation.y = turn;
      for (let i = 0; i < 3; i++) stand(u, 1 / 60, 1, "i_tall");
      cam.aspect = 1;
      frameOn(PARTS[part], u.ath.H);
      const dpr = r.getPixelRatio();
      r.setViewport(0, 0, px / dpr, px / dpr);
      r.render(scene, cam);
      out.width = out.height = px;
      g.drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, px, px);
      u.man.dispose();
      u.ath.root.removeFromParent();
      up.forEach((x, i) => x && (x.ath.root.visible = was[i] ?? true));
      cam.aspect = aspect;
      r.setViewport(0, 0, canvas.width / dpr, canvas.height / dpr);
      if (up[0] && seats === 1) frameOn(at, up[0].ath.H);
      else size();
      r.render(scene, cam);
      const picture = out.toDataURL("image/webp", 0.85);
      // (Its memory back now: Safari keeps a dropped canvas's until it gets round to it, and a closet makes dozens a visit.)
      out.width = out.height = 1;
      return picture;
    },
    stop() {
      if (dead) return;
      report?.close();
      dead = true;
      cancelAnimationFrame(raf);
      watch.disconnect();
      letGo(r, scene);
      up.forEach((_, i) => drop(i));
      for (const u of keep) u.man.dispose();
      floor.geometry.dispose();
      floor.material.dispose();
      shape.dispose();
      takeBack(r);
    },
  };
}
