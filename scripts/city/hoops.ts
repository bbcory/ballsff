// The basketball part of town as pictures: /hoops.html?place=street|gym&hour=day|night&w=844&h=390 (corner-serve.ts serves it, hoops-shot.ts takes
// them). live=1 keeps drawing. When it is done the page's title says "done" and window.STATS has the draws, triangles and memory of the last picture.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { finish, letters } from "@/components/park/courts/kit";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { Picture } from "@/components/rebuild/nba/gameday/picture";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { faces } from "./corner-paint";
import { shadowOf } from "./corner-scene";
import { alive, loadFull, person } from "./full";
import { PLACES } from "./hoops-scene";
import { FULL, NEAR } from "./people";

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
const FIT = q.get("fit") === "1";
const [W, Ht] = FIT ? [window.innerWidth, window.innerHeight] : [num("w", 844), num("h", 390)];
const night = q.get("hour") === "night";
const LIVE = q.get("live") === "1";
const stats: Record<string, unknown> = {};
const said: string[] = [];
const tell = (w: string) => void said.push(w);
(window as unknown as { STATS: unknown }).STATS = stats;
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = !LIVE;
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* a browser that keeps nothing */
}
const r = new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: false, preserveDrawingBuffer: true });
r.setPixelRatio(num("pr", Math.min(2, window.devicePixelRatio || 1)));
r.setSize(W, Ht);
r.info.autoReset = false;
await Promise.all([faces(), letters()]);
const keep = <T extends { dispose(): void }>(o: T): T => o;
const scene = new THREE.Scene();
const t0 = performance.now();
const place = PLACES[q.get("place") === "gym" ? "gym" : "street"]({ night, keep, aniso: Math.min(8, r.capabilities.getMaxAnisotropy()), live: LIVE });
stats["builtMs"] = Math.round(performance.now() - t0);
Object.assign(stats, place.counts);
scene.add(place.group, ...place.lights);
scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = night ? 0.12 : 0.3;

const view = W > Ht ? place.cam.wide : place.cam.tall;

// The player in front, as on the first corner.
if (q.get("man") !== "0")
  try {
    const wear: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#f4f4f0", shoes: "court", number: true, socks: "low" };
    await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1, piecesOf(wear)).then(loadPrints)]);
    const ap = appearanceOf({ id: "city-you", ht: 78, wt: 212 } as Parameters<typeof appearanceOf>[0]);
    const ath = new Athlete(6.5, ap.build, "arcade", true);
    const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: "7", name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
    const man = withPaint("all", () => makeHero(ath, { ap, build: ap.build, gear: gearOfOutfit(wear), kit, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]));
    keep(man);
    ath.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
    const d = new Drive();
    for (let i = 0; i < 90; i++) {
      ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i / 60, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
      ath.finish(d, 1 / 60, i === 0);
    }
    const [x, y, z, turn] = view.you;
    ath.root.position.set(x, y, z);
    ath.root.rotation.y = turn;
    ath.root.updateMatrixWorld(true);
    scene.add(ath.root, shadowOf(x, z, night, keep));
  } catch (e) {
    tell("the player: " + String((e as Error)?.stack ?? e).slice(0, 400));
  }

/** Whoever of the town's named people is here. */
const movers: ((dt: number) => void)[] = [];
if (q.get("four") !== "0")
  try {
    const here = [...FULL, ...NEAR].filter((p) => place.spots[p.id]);
    await loadFull([1], [...new Set(here.flatMap((p) => [p.day, p.night]).flatMap((o) => (o ? piecesOf(o) : [])))]);
    for (const p of here) {
      const [x, y, z, turn] = place.spots[p.id]!;
      const one = LIVE ? alive(p, night, 1, place.looks[p.id] ?? 0) : person(p, night, false, 1, place.looks[p.id] ?? 0);
      one.ath.root.position.set(x, one.seat ? y + 1.4 - one.seat : y, z);
      one.ath.root.rotation.y = turn;
      one.ath.root.updateMatrixWorld(true);
      scene.add(one.ath.root, shadowOf(x, z, night, keep, y));
      if (LIVE) movers.push((dt) => one.step(dt, 0));
    }
  } catch (e) {
    tell("the people: " + String((e as Error)?.stack ?? e).slice(0, 400));
  }

const cam = new THREE.PerspectiveCamera(num("fov", view.fov), W / Ht, 0.5, 9000);
cam.position.set(num("cx", view.from[0]), num("cy", view.from[1]), num("cz", view.from[2]));
cam.lookAt(num("lx", view.to[0]), num("ly", view.to[1]), num("lz", view.to[2]));
const grade = night ? { cool: "-0.012, 0.0, 0.03", warm: "0.02, 0.008, -0.004", edge: "0.3, 0.34, 0.55", edgeK: 0.5, sat: 1.14, punch: 0.2 } : { cool: "0.0, 0.008, 0.028", warm: "0.03, 0.014, -0.012", edge: "0.62, 0.5, 0.5", edgeK: 0.32, sat: 1.12, punch: 0.16 };
const picture = Picture.can(r) ? new Picture(4, finish(grade)) : null;
picture?.resize(r);
const draw = () => {
  r.toneMappingExposure = night ? 1.12 : 1.0;
  r.info.reset();
  if (picture) picture.render(r, scene, cam);
  else r.render(scene, cam);
};
for (let i = 0; i < 12; i++) {
  place.tick(num("t", 40) + i / 30);
  draw();
  if (i % 4 === 0) await new Promise((ok) => requestAnimationFrame(ok));
}
/** Every picture the scene holds, once each, with their smaller copies (as scripts/park/court.ts counts them). */
const count = () => {
  const seen = new Map<string, number>();
  const take = (v: unknown) => {
    const x = v as THREE.Texture | null;
    if (!x || !(x as { isTexture?: boolean }).isTexture) return;
    const im = x.image as { width?: number; height?: number } | undefined;
    if (!im?.width || !im.height) return;
    seen.set(x.uuid, im.width * im.height * 4 * (x.generateMipmaps ? 4 / 3 : 1));
  };
  scene.traverse((o) => {
    const ms2 = (o as THREE.Mesh).material;
    for (const m of Array.isArray(ms2) ? ms2 : ms2 ? [ms2] : []) {
      for (const v of Object.values(m)) take(v);
      for (const v of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) take((v as THREE.IUniform).value);
    }
  });
  Object.assign(stats, { hour: night ? "night" : "day", draws: r.info.render.calls, triangles: r.info.render.triangles, pictures: seen.size, MB: +([...seen.values()].reduce((a, b) => a + b, 0) / 1048576).toFixed(1), programs: r.info.programs?.length ?? 0, said });
};
count();
document.title = "done";
if (LIVE) {
  let last = performance.now();
  const go = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    place.tick(num("t", 40) + now / 1000);
    for (const m of movers) m(dt);
    draw();
    requestAnimationFrame(go);
  };
  requestAnimationFrame(go);
}
