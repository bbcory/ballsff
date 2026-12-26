// The City's first street corner, as a picture: /corner.html?hour=day|night&w=844&h=390 (corner-shot.ts opens it).
//   man=0 leaves the full player out; lite=1 the lighter build (nothing in the air). When it is done the page's title
//   says "done" and window.STATS has the draws, triangles and memory of the last picture.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { finish, letters } from "@/components/park/courts/kit";
import { gearOfOutfit, loadPrints, loadStreet, withPaint, type Outfit } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { Picture } from "@/components/rebuild/nba/gameday/picture";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { faces } from "./corner-paint";
import { corner, shadowOf } from "./corner-scene";
import { loadFull, person } from "./full";
import { FULL, NEAR } from "./people";

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
const night = q.get("hour") === "night";
const [W, Ht] = [num("w", 844), num("h", 390)];
const said: string[] = [];
const stats: Record<string, unknown> = { hour: night ? "night" : "day", w: W, h: Ht };
(window as unknown as { STATS: unknown }).STATS = stats;
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = true;
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* a browser that keeps nothing */
}

const cv = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
r.setPixelRatio(window.devicePixelRatio || 1);
r.setSize(W, Ht);
r.toneMappingExposure = night ? 1.12 : 1.0;
const trash: { dispose(): void }[] = [];
const keep = <T extends { dispose(): void }>(o: T): T => (trash.push(o), o);
await Promise.all([faces(), letters()]);

const scene = new THREE.Scene();
const t0 = performance.now();
const place = corner({ night, keep, aniso: Math.min(8, r.capabilities.getMaxAnisotropy()), lite: q.get("lite") === "1", upright: Ht > W });
stats["builtMs"] = Math.round(performance.now() - t0);
scene.add(place.group, ...place.lights);
const env = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = env;
scene.environmentIntensity = night ? 0.12 : 0.3;

// The player in front: a plain arcade man in street clothes, standing as he stands in the closet.
if (q.get("man") !== "0")
  try {
    const wear: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#f4f4f0", shoes: "court", number: true, socks: "low" };
    await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1).then(loadPrints)]);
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
    const [x, y, z, turn] = place.spots["you"]!;
    ath.root.position.set(x, y, z);
    ath.root.rotation.y = turn;
    ath.root.updateMatrixWorld(true);
    scene.add(ath.root, shadowOf(x, z, night, keep));
    stats["man"] = "there";
  } catch (e) {
    said.push("the player: " + String((e as Error)?.stack ?? e).slice(0, 400));
    stats["man"] = "failed";
  }

// The eight of the corner who are made in full: Lou hands Dee her fish, Coach Amos on the court's bench, Junie looks up at you, Dad
// on his way home, Renata and Moe laughing outside the shoe store, Mrs. Pell with Biscuit.
if (q.get("four") !== "0")
  try {
    await loadFull();
    const where = place.spots;
    // (The two furthest off take the lightest build.)
    const STEP: Record<string, 1 | -1> = { "city-dad": 1, "city-pell": -1 };
    const LOOK: Record<string, number> = { "city-dad": -47, "city-pell": -36, "city-moe": 75 };
    const far: Record<string, 1 | 2> = { "city-amos": 2, "city-dad": 2 };
    for (const p of [...FULL, ...NEAR]) {
      const spot = where[p.id];
      if (!spot) continue;
      // (Dad and Mrs. Pell are caught in a step, and both look over at you.)
      const one = person(STEP[p.id] ? { ...p, step: STEP[p.id]! } : p, night, false, far[p.id] ?? 1, LOOK[p.id] ?? 0);
      keep({ dispose: one.gone });
      const [x, y, z, turn] = spot;
      one.ath.root.position.set(x, one.seat ? 1.7 - one.seat : y, z);
      one.ath.root.rotation.y = turn;
      one.ath.root.updateMatrixWorld(true);
      scene.add(one.ath.root);
      if (!one.seat && p.id !== "city-lou") scene.add(shadowOf(x, z, night, keep, y));
    }
    stats["four"] = "there";
  } catch (e) {
    said.push("the four: " + String((e as Error)?.stack ?? e).slice(0, 400));
    stats["four"] = "failed";
  }

// The camera: behind the player and a little above, down the street to the sea. Upright it stands further back and looks up more.
const wide = W > Ht;
const cam = new THREE.PerspectiveCamera(num("fov", wide ? 38 : 66), W / Ht, 0.5, 9000);
cam.position.set(num("cx", wide ? 3.6 : 6), num("cy", wide ? 6.3 : 5.2), num("cz", wide ? 35 : 31));
cam.lookAt(num("lx", wide ? -0.5 : -9), num("ly", wide ? 6.4 : 11), num("lz", wide ? -60 : -40));

const grade = night ? { cool: "-0.012, 0.0, 0.03", warm: "0.02, 0.008, -0.004", edge: "0.3, 0.34, 0.55", edgeK: 0.5, sat: 1.14, punch: 0.2 } : { cool: "0.0, 0.008, 0.028", warm: "0.03, 0.014, -0.012", edge: "0.62, 0.5, 0.5", edgeK: 0.32, sat: 1.12, punch: 0.16 };
const picture = Picture.can(r) ? new Picture(4, finish(grade)) : null;
picture?.resize(r);
stats["glow"] = !!picture;
r.info.autoReset = false;
const draw = () => {
  r.info.reset();
  if (picture) picture.render(r, scene, cam);
  else r.render(scene, cam);
};
let ms = 0;
for (let i = 0; i < 24; i++) {
  place.tick(40 + i / 30);
  const a = performance.now();
  draw();
  if (i > 3) ms = Math.max(0, performance.now() - a);
  if (i % 8 === 0) await new Promise((ok) => requestAnimationFrame(ok));
}
/** Every picture the scene holds, once each, with their smaller copies (as scripts/park/court.ts counts them). */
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
Object.assign(stats, {
  draws: r.info.render.calls,
  triangles: r.info.render.triangles,
  pictures: seen.size,
  MB: +([...seen.values()].reduce((a, b) => a + b, 0) / 1048576).toFixed(1),
  programs: r.info.programs?.length ?? 0,
  lastPictureMs: +ms.toFixed(1),
  ...place.counts,
  said,
});
document.title = "done";
