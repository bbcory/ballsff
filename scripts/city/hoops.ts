// The basketball part of town as pictures: /hoops.html?place=street|gym&hour=day|night&w=844&h=390 (corner-serve.ts serves it, hoops-shot.ts takes
// them). live=1 keeps drawing. walk=1: a thumb on the left, or the arrow keys, walks him; at the Cage, the Old Gym
// and the Shore "Go in" opens the real game, and he comes out at the same door. When it is done the page's title says "done" and window.STATS has the draws, triangles and memory of the last picture.
import { fitted, sliced } from "./slice";
import { SIGN_TOP } from "./out";
import { nextAt, second } from "./next-mark";
import { backTo } from "./from-career";
import { ElsewhereTale } from "./elsewhere-tale";
import * as THREE from "three";
import { sunPass } from "./sun";
import { daylight, FINISH, graded, lookAt, plain, setDay, sunOf } from "./town-day";
import { falling } from "./day-parts";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { letters } from "@/components/park/courts/kit";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
import { offChip, throwOut } from "./room-ready";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { Picture } from "@/components/rebuild/nba/gameday/picture";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { faces } from "./corner-paint";
import { shadowOf } from "./corner-scene";
import { alive, loadFull, person } from "./full";
import { nearFar } from "./near-far";
import { tonight } from "./hoops-boss";
import { repaint } from "./hoops-sheets";
import { PLACES } from "./hoops-scene";
import { SUN } from "./hoops-tools";
import { GYM_ST, HOOPS_ST, outOf, walksOn } from "./hoops-walk";
import { doorSays, openGame } from "./hoops-cage";
import { CAM, goes, paceOf, press, pressing, waited, putAt, turnTo, type Post } from "./walk-map";
import { ghostAt, ghostly } from "./ghost";
import { chatter } from "./chatter";
import { backOf, camOf, youWalk, turned, UP_TIP } from "./you-walk";
import { skateboard } from "./board-street";
import { follows } from "./board-ride";
import { FULL, NEAR } from "./people";
import { softFor, softStreet, softly } from "./soft";
import { across, bent, leaves, MEET, saysWay, shadersOf, town, waiter, waitSays, within } from "./town";
import { across as gateAcross, gate, ungate } from "./road-gate";
import { Body } from "./you-body";
import { streetBall } from "./street-ball-play";
import { him } from "./notice";
import { touching, SOMEBODY } from "./strollers";
import { cityYou } from "./city-you";

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
const FIT = q.get("fit") === "1";
let [W, Ht] = FIT ? [window.innerWidth, window.innerHeight] : [num("w", 844), num("h", 390)];
/** (In one town it is the hour of Coral Street, which is there first.) */
let night = town.on && town.night !== undefined ? town.night : q.get("hour") === "night";
if (!town.on) setDay(q.has("clock") ? lookAt(num("clock", 12)) : plain(night));
const WALK = q.get("walk") === "1";
const LIVE = q.get("live") === "1" || WALK;
const stats: Record<string, unknown> = {};
const said: string[] = [];
const tell = (w: string) => void said.push(w);
(window as unknown as Record<string, unknown>)[town.on ? "STATS_HOOPS" : "STATS"] = stats;
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = !LIVE;
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* a browser that keeps nothing */
}
const r = town.r ?? new THREE.WebGLRenderer({ canvas: document.getElementById("c") as HTMLCanvasElement, antialias: false, preserveDrawingBuffer: true });
if (!town.on) {
  r.setPixelRatio(num("pr", Math.min(2, window.devicePixelRatio || 1)));
  r.setSize(W, Ht);
}
r.info.autoReset = false;
await Promise.all([faces(), letters()]);
const keep = <T extends { dispose(): void }>(o: T): T => o;
const env = town.env ?? new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
type Id = keyof typeof PLACES;
/** A street standing: what is drawn, who moves in it, what holds one there, and how it goes away again. */
async function stand(id: Id, rest?: () => Promise<void>) {
  const trash: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(o: T): T => (trash.push(o), o);
  const scene = new THREE.Scene();
  const place = await PLACES[id]({ night, keep: own, aniso: Math.min(8, r.capabilities.getMaxAnisotropy()), live: LIVE, ...(rest ? { rest } : {}) });
  scene.add(place.group, ...place.lights);
  // (Rain and fog stand in these streets too: town-day.ts says on which evenings.)
  const air = falling(scene, own);
  scene.environment = env;
  // (Dark in its corners: soft.ts. Asked for beside the rest, and there when it is there.)
  void softFor(`hoops-${id}`);
  softStreet(scene, `hoops-${id}`, () => daylight.n.value, sunOf(SUN));
  softly(place.group);
  const street = id === "gym" ? GYM_ST : HOOPS_ST;
  // A ring on the ground at every door: gold, breathing, brighter as he comes near.
  const rings = (WALK ? street.doors : []).map((door) => {
    const gold = new THREE.Mesh(own(new THREE.RingGeometry(2.4, 3.2, 40).rotateX(-Math.PI / 2)), own(new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.7, depthWrite: false })));
    const shine = () => void gold.material.color.setRGB(1.5, 0.95, 0.2).lerp(new THREE.Color(3.6, 2.3, 0.6), daylight.n.value);
    shine(), daylight.told.add(shine), own({ dispose: () => void daylight.told.delete(shine) });
    gold.position.set(door.x, street.y(door.x, door.z) + 0.12, door.z);
    scene.add(gold);
    return { door, gold };
  });
  const movers: ((dt: number) => void)[] = [];
  // Whoever of the town's named people is here.
  if (q.get("four") !== "0")
    try {
      const here = [...FULL, ...NEAR].filter((p) => place.spots[p.id]);
      await loadFull([1], [...new Set(here.flatMap((p) => [p.day, p.night]).flatMap((o) => (o ? piecesOf(o) : [])))]);
      for (const p of here) {
        await rest?.();
        const [x, y, z, turn] = place.spots[p.id]!;
        const one = LIVE ? alive(p, night, 1, place.looks[p.id] ?? 0) : person(p, night, false, 1, place.looks[p.id] ?? 0);
        own({ dispose: one.gone });
        one.ath.root.position.set(x, one.seat ? y + 1.4 - one.seat : y, z);
        one.ath.root.rotation.y = turn;
        one.ath.root.updateMatrixWorld(true);
        ghostly(one.ath.root);
        scene.add(one.ath.root, shadowOf(x, z, night, own, y));
        if (LIVE) movers.push((dt) => one.step(dt, 0));
      }
    } catch (e) {
      tell("the people: " + String((e as Error)?.stack ?? e).slice(0, 400));
    }
  // A ball to play with, by the arch (only for somebody who can walk to it).
  // (Kept off until it is good enough to join: ball=1 in the address.)
  const ball = id === "street" && WALK && q.get("ball") === "1" ? streetBall({ light: place.light, keep: own, night }) : null;
  if (ball) scene.add(ball.group);
  // Everybody else who is near is in full too (near-far.ts).
  if (LIVE && q.get("four") !== "0")
    try {
      const rig = await nearFar(place.swaps, night, own, scene, () => cam, rest);
      movers.push((dt) => rig(0, dt));
    } catch (e) {
      tell("near: " + String((e as Error)?.stack ?? e).slice(0, 400));
    }
  return { id, scene, air, place, movers, street, rings, ball, // (The materials stay: they are a few numbers each, and with the last of a kind its shader would go, to be worked out again for the next street.)
    gone: () => throwOut(trash, true, scene),
    // (Only off the graphics chip for now, to be drawn again.)
    aside: () => offChip(trash, scene) };
}
type Stand = Awaited<ReturnType<typeof stand>>;
const t0 = performance.now();
/**
 * (With Coral Street walked in front of it: a few milliseconds of it between the pictures, more while they come on time. Behind the cover nobody
 * plays, so there it is large pieces: slice.ts.)
 */
const breath = () => (document.title === "done" ? fitted() : sliced(220));
/** He starts in the football part: no street of this kind is built for that, only to be let go again. It comes when he walks up to it. */
const afield = town.on && q.get("place") === "field";
let now = (afield ? null : await stand(q.get("place") === "gym" ? "gym" : "street", town.on ? breath() : undefined)) as Stand;
stats["firstMs"] = Math.round(performance.now() - t0);
Object.assign(stats, now?.place.counts);

// (Without a street yet: where the camera and he are is set when he walks into it; only how wide it sees matters here.)
const view = (now ? (W > Ht ? now.place.cam.wide : now.place.cam.tall) : { fov: W > Ht ? 42 : 64, from: [0, 6, 34], to: [0, 8, -46], you: [0, 0, 14, Math.PI] }) as Stand["place"]["cam"]["wide"];

let you: { at: [number, number, number]; /** Into the street he has come to. */ into(s: THREE.Scene): void; put(x: number, y: number, z: number, heading: number): void; step(dt: number, speed: number): void; hands?(): Body | undefined } | null = null;
// The player in front, as on the first corner. (In one town with it: the very same one, in what he has on.)
const his = town.on ? town.you?.() : null;
if (his) you = { at: [view.you[0], view.you[2], view.you[3]], into: (s) => town.you?.()?.into(s), put: (...a) => town.you?.()?.put(...a), step: (...a) => town.you?.()?.step(...a), hands: () => town.you?.()?.hands?.() };
else if (q.get("man") !== "0")
  try {
    const wear: Outfit = { top: "tee", topA: "#f3e6cc", topB: "#e8735a", topP: "plain", low: "shorts", lowA: "#27324f", lowB: "#f3e6cc", hat: "none", hatA: "#27324f", hatB: "#f3e6cc", shoe: "#f4f4f0", shoeB: "#e8735a", sole: "#f4f4f0", shoes: "court", number: true, socks: "low" };
    await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1, piecesOf(wear)).then(loadPrints)]);
    const ap = appearanceOf({ id: "city-you", ht: 78, wt: 212 } as Parameters<typeof appearanceOf>[0]);
    const ath = new Athlete(6.5, ap.build, "arcade", true);
    const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: (await cityYou()).num, name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
    const man = withPaint("all", () => makeHero(ath, { ap, build: ap.build, gear: gearOfOutfit(wear), kit, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]));
    keep(man);
    // (Walking, his own legs take him.)
    if (!WALK) ath.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
    const d = new Drive();
    for (let i = 0; i < 90; i++) {
      ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i / 60, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
      ath.finish(d, 1 / 60, i === 0);
    }
    const [x, y, z, turn] = view.you;
    ath.root.position.set(x, y, z);
    ath.root.rotation.y = turn;
    ath.root.updateMatrixWorld(true);
    const dark = shadowOf(x, z, night, keep);
    now.scene.add(ath.root, dark);
    const body = new Body(ath);
    you = {
      at: [x, z, turn],
      into: (s) => void s.add(ath.root, dark),
      put(px, py, pz, heading) {
        ath.root.position.set(px, py, pz);
        ath.root.rotation.y = heading;
        dark.position.set(px, py + 0.06, pz);
      },
      step: (dt, speed) => body.step(dt, speed),
      hands: () => body,
    };
  } catch (e) {
    tell("the player: " + String((e as Error)?.stack ?? e).slice(0, 400));
  }

const cam = new THREE.PerspectiveCamera(num("fov", view.fov), W / Ht, 0.5, 9000);
cam.position.set(num("cx", view.from[0]), num("cy", view.from[1]), num("cz", view.from[2]));
cam.lookAt(num("lx", view.to[0]), num("ly", view.to[1]), num("lz", view.to[2]));
const picture = town.on ? (town.picture ?? null) : Picture.can(r) ? graded(new Picture(4, FINISH)) : null;
if (!town.on) picture?.resize(r);
/** How wide this street's camera sees on foot; it follows the way the phone is held. */
let sees = cam.fov;
const sized = new THREE.Vector2();
/**
 * The town's picture has another shape now (the phone was turned): corner.ts sizes the renderer, this street's own camera follows. Without
 * this a turn on Hoops Street or at the Old Gym left the old shape, and the picture stood squashed until he walked off and back.
 */
const fits = () => {
  r.getSize(sized);
  if (sized.x === W && sized.y === Ht) return;
  [W, Ht] = [sized.x, sized.y];
  sees = num("fov", now?.place.cam[W > Ht ? "wide" : "tall"].fov ?? (W > Ht ? 42 : 64));
  [cam.fov, cam.aspect] = [sees, W / Ht];
  cam.updateProjectionMatrix();
};
const draw = () => {
  if (town.on) fits();
  now.air(performance.now() / 1000);
  r.toneMappingExposure = 1 + 0.12 * daylight.n.value;
  now.scene.environmentIntensity = 0.3 - 0.18 * daylight.n.value;
  r.info.reset();
  sunPass(r, now.scene, cam, night);
  if (picture) picture.render(r, now.scene, cam);
  else r.render(now.scene, cam);
};
/** A street drawn once, out of sight, before anybody goes there: what a first picture costs is paid here and not at the corner. */
/**
 * Its pictures go to the graphics chip before its first picture, one between two pictures of the screen: all with that first one, the page stood
 * still for most of a second (seen on the Macs).
 */
const carried = async (s: Stand) => {
  const all = new Set<THREE.Texture>();
  const take = (v: unknown) => {
    const t = v as THREE.Texture | null;
    if (t?.isTexture && !t.isRenderTargetTexture && (t.image as { width?: number } | null | undefined)?.width) all.add(t);
  };
  s.scene.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    for (const one of Array.isArray(m) ? m : m ? [m] : []) {
      for (const v of Object.values(one)) take(v);
      for (const u of Object.values((one as THREE.ShaderMaterial).uniforms ?? {})) take((u as THREE.IUniform).value);
    }
  });
  for (const t of all) {
    r.initTexture(t);
    await new Promise((ok) => requestAnimationFrame(ok));
  }
};
const seen = (s: Stand) => {
  const [was, culled] = [now, [] as THREE.Object3D[]];
  // (All of it, also what would be behind the camera.)
  s.scene.traverse((o) => (o.frustumCulled ? void ((o.frustumCulled = false), culled.push(o)) : undefined));
  now = s;
  draw();
  now = was;
  for (const o of culled) o.frustumCulled = true;
};
/**
 * At most two streets stand (the lead's rule for the town): the one he is in, and the one whose way in is nearest to him. When that changes the old
 * one is let go and the new one is built piece by piece between the pictures, a few milliseconds at a time.
 */
let next: Stand | null = null;
/** What waits before the Cage goes with its street (elsewhere-tale.ts). Up here: the walking, made further down, says how. */
let letCage = () => {};
/** Which one that is. (Coral Street is a street like the others, but stands by itself: corner.ts.) */
let nextId: Id | "coral" | null = town.on && (!town.elsewhere || town.asLive) ? "coral" : null;
let building: Id | "coral" | null = null;
/** near=90: the next street only from so many feet on (to try letting go and building with two streets). */
const NEAR_BY = num("near", 1e9);
/** A start elsewhere, and Coral Street has not stood yet: it is asked for first. */
let unbuilt = !!(town.on && town.elsewhere && !town.asLive);
/** When a street last failed to be built: not tried again at once (town.ts waiter says so meanwhile, and he can turn around). */
let failed = -Infinity;
async function ready(id: Id | "coral" | null) {
  if (building || nextId === id || (id && performance.now() - failed < 3000)) return;
  if (nextId === "coral") town.coral?.gone();
  if (next?.id === "street") letCage();
  next?.gone();
  next = nextId = null;
  if (!id) return;
  building = id;
  const t = performance.now();
  /** The longest pieces of it (ms), for STATS. */
  const pieces: [string, number][] = [];
  // (In the log: when a street is begun and when it stands; with ?pieces=1 also every piece, with where it came from and its time.)
  console.log("street begun", id);
  const rest = fitted((ms) => {
    const from = new Error().stack?.split("\n")[3]?.match(/([\w-]+\.ts)[^:]*:(\d+)/)?.slice(1, 3).join(":") ?? "";
    pieces.push([from, Math.round(ms)]);
    if (q.has("pieces")) console.log("piece", pieces.length, id, from, Math.round(ms), "ms, at", Math.round(performance.now() - t));
  }, undefined, undefined, undefined, undefined, undefined, undefined, () => !!town.hurry, () => !!town.asLive);
  try {
    if (id === "coral") {
      await town.coral?.build(rest);
      // (Its first picture went to the screen: what he stands in goes back over it at once.)
      if (now) draw();
      else town.redraw?.();
    } else await other(id, rest, pieces);
    nextId = id;
    if (id === "coral") unbuilt = false;
    console.log("street stands", id, Math.round(performance.now() - t), "ms,", pieces.length, "pieces");
  } catch (e) {
    failed = performance.now();
    console.error("a street was not built", id, e);
    return;
  } finally {
    building = null;
  }
  (stats["built"] ??= [] as unknown[]) && (stats["built"] as unknown[]).push([id, Math.round(performance.now() - t), pieces.sort((a, b) => b[1] - a[1]).slice(0, 8)]);
}
async function other(id: Id, rest: () => Promise<void>, pieces: [string, number][]) {
  // (Behind the cover too it lets go between its parts, in large pieces: in one go, the page stood still 5 s on a start on Hoops or Gym Street.)
  const early = sliced(220);
  const s = await stand(id, () => (document.title === "done" ? rest() : early()));
  await rest();
  const c0 = performance.now();
  await shadersOf(r, picture?.target ?? null, s.scene, cam, s.scene, !night);
  pieces.push(["shaders, not in the way", Math.round(performance.now() - c0)]);
  await new Promise((ok) => requestAnimationFrame(ok));
  s.place.tick(num("t", 40));
  await carried(s);
  const d0 = performance.now();
  seen(s);
  // (The screen never shows it: this is what stands on it again.)
  if (!town.on || town.at === "hoops") draw();
  pieces.push(["first picture", Math.round(performance.now() - d0)]);
  next = s;
}
/** What stands beside Coral Street, while he is there or in the football part: one of the two, never both. */
let beside: "hoops" | "field" | null = afield ? null : "hoops";
if (town.on) {
  town.there.hoops = () => beside === "hoops" && !building;
  town.there.field = () => beside === "field" && !building;
  town.beside = async (part) => {
    // (A start elsewhere: nothing stands beside yet, and the football part is asked for by the page itself.)
    if (part === "coral" || building || beside === part || town.at !== "coral" || (nextId !== "coral" && !town.elsewhere) || !town.field || performance.now() - failed < 3000) return;
    building = "street";
    try {
    const t = performance.now();
    let worst = 0;
    const rest = document.title === "done" ? fitted((ms) => void (worst = Math.max(worst, ms))) : sliced(220);
    if (part === "field") {
      letCage();
      now?.gone();
      // (Nor held: with all its shapes' numbers it stayed in memory for as long as the football part was being built, and after.)
      now = null as never;
      await town.field.build(rest);
    } else {
      town.field.gone();
      const s = await stand("street", rest);
      await rest();
      await shadersOf(r, picture?.target ?? null, s.scene, cam, s.scene, !night);
      await new Promise((ok) => requestAnimationFrame(ok));
      s.place.tick(num("t", 40));
      await carried(s);
      seen(s);
      now = s;
    }
    if (town.at === "coral") town.draw?.();
    beside = part;
    (stats["built"] ??= [] as unknown[]) && (stats["built"] as unknown[]).push([part, Math.round(performance.now() - t), Math.round(worst)]);
    } catch (e) {
      // (Neither stands now: the one before was let go for it. Tried again, from the start.)
      [beside, failed] = [null, performance.now()];
      console.error("a street was not built", part, e);
    } finally {
      building = null;
    }
  };
}
// (A start elsewhere: Coral Street is put up as soon as he can walk. Not from Gym Street, which it doesn't meet.)
if (town.on && town.elsewhere && !town.asLive) town.behind = () => void (!now || now.id === "street" ? ready("coral") : undefined);
if (town.on)
  // (Nothing is built again: what stands goes through evening and morning by itself, day-parts.ts. Who is out there is of the hour it is built at, next time.)
  town.turned = async () => void (night = !!town.night);
/** (The one he comes into from Coral Street has to have been drawn once too, out of sight.) */
if (town.on && now) {
  await shadersOf(r, picture?.target ?? null, now.scene, cam, now.scene, !night);
  now.place.tick(num("t", 40));
  await carried(now);
  seen(now);
  town.draw?.();
  // (Turned while this was still coming.)
  void town.turned?.();
}
for (let i = 0; i < (town.on ? 0 : 12); i++) {
  now.place.tick(num("t", 40) + i / 30);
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
  now.scene.traverse((o) => {
    const ms2 = (o as THREE.Mesh).material;
    for (const m of Array.isArray(ms2) ? ms2 : ms2 ? [ms2] : []) {
      for (const v of Object.values(m)) take(v);
      for (const v of Object.values((m as THREE.ShaderMaterial).uniforms ?? {})) take((v as THREE.IUniform).value);
    }
  });
  Object.assign(stats, { hour: night ? "night" : "day", draws: r.info.render.calls, triangles: r.info.render.triangles, pictures: seen.size, MB: +([...seen.values()].reduce((a, b) => a + b, 0) / 1048576).toFixed(1), programs: r.info.programs?.length ?? 0, said });
};
if (!town.on) count();
/** What the graphics chip holds right now. */
(window as unknown as { INFO: () => unknown }).INFO = () => ({ shapes: r.info.memory.geometries, pictures: r.info.memory.textures, streets: nextId ? [beside === "field" ? "field" : now?.id, nextId] : [now?.id], building });
if (!town.on) document.title = "done";
if (LIVE) {
  let last = performance.now();
  /** The real game is on: the street stands still and costs nothing. */
  let inside = false;
  const chat = chatter();
  const step = WALK && you ? strolls(you) : null;
  const go = (at: number) => {
    requestAnimationFrame(go);
    // (Never backwards: a picture's own time can be a little before the moment this was started.)
    const dt = Math.min(0.1, Math.max(0, (at - last) / 1000));
    last = at;
    if (inside || (town.on && town.at !== "hoops")) return chat.hush();
    now.place.tick(num("t", 40) + at / 1000);
    for (const m of now.movers) m(dt);
    step?.(dt, at / 1000);
    draw();
  };
  requestAnimationFrame(go);

  /** Walking: the thumb, what holds him, the camera behind him, the ring at the Cage's gate and its button. */
  function strolls(u: NonNullable<typeof you>) {
    let map = (now ? walksOn(now.street) : null) as ReturnType<typeof walksOn>;
    /** (`eye`: the way the picture looks, which a wall can turn from the player's own heading.) */
    const me = { eye: Math.PI, x: u.at[0], z: u.at[1], heading: u.at[2], yaw: Math.PI, back: CAM.back as number };
    const round = pressing();
    const el = (tag: string, css: string) => {
      const e = document.createElement(tag);
      e.style.cssText = "position:fixed;z-index:8;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;" + css;
      document.body.append(e);
      return e;
    };
    const enter = el("button", "right:max(18px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));min-width:132px;height:64px;border:0;border-radius:16px;background:#f0b84a;color:#20242c;font:800 20px system-ui,sans-serif;display:none;box-shadow:0 4px 18px rgba(0,0,0,.4)") as HTMLButtonElement;
    enter.textContent = "Go in";
    const sign = el("div", `left:50%;top:${SIGN_TOP};transform:translateX(-50%);padding:9px 16px;border-radius:12px;background:rgba(16,18,26,.86);color:#fff;font:700 15px system-ui,sans-serif;display:none;pointer-events:none;width:max-content;max-width:calc(100vw - 132px);text-align:center`);
    const cv = r.domElement;
    const hand = youWalk(cv);
    /** The skateboard (board-on.ts), and the picture as wide as it is on foot. */
    const skate = skateboard(hand), foot = { v: 0, get fov() { return sees; } };
    const wider = (by: number) => {
      if (Math.abs(cam.fov - foot.fov - by) > 0.01) (cam.fov = foot.fov + by), cam.updateProjectionMatrix();
    };
    // (Built while he still walks Coral Street it leaves his camera alone: one camera for all the streets.)
    if (!town.on || town.elsewhere || town.at === "hoops") hand.look(me.yaw);
    if (town.on) (town.where ??= {}).hoops = () => ({ place: now?.id === "gym" ? "gym" : "street", x: me.x, z: me.z, heading: me.heading });
    // The corner: a blink of dark, and he is in the other street, still going. The thumb that was held carries him straight on, whichever
    // way the new street lies on the screen, until it is lifted (`bend`: how far the push is turned).
    const blink = el("div", "inset:0;background:#0b0d14;opacity:0;transition:opacity .14s;pointer-events:none");
    let [bend, turning, pushed, pushing] = [0, false, 0, false];
    const corner = (to: (typeof now.street.exits)[number]) => {
      if (turning) return;
      turning = true;
      drop();
      blink.style.opacity = "1";
      setTimeout(async () => {
        // (Not standing yet, for somebody who ran: it stays dark until it does.)
        while (next?.id !== to.to || building) (void ready(to.to), await new Promise((ok) => setTimeout(ok, 30)));
        [now, next] = [next, now];
        nextId = next.id;
        map = walksOn(now.street);
        u.into(now.scene);
        [here, bend] = [null, turnTo(pushed, Math.PI / 2)];
        enter.style.display = sign.style.display = "none";
        skate?.over();
        Object.assign(me, { x: to.at[0], z: to.at[1], heading: to.at[2], yaw: to.at[2] });
        hand.look(to.at[2]);
        me.back = backOf(me.x, me.z, me.yaw, map.seat);
        blink.style.opacity = "0";
        turning = false;
      }, 150);
    };
    let here: (typeof now.street.doors)[number] | null = null;
    // The ball in the street: its button (held for a shot), the bar over it, and what is called.
    const act = el("button", "right:max(18px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));min-width:132px;height:64px;border:0;border-radius:16px;background:#f0b84a;color:#20242c;font:800 20px system-ui,sans-serif;display:none;box-shadow:0 4px 18px rgba(0,0,0,.4);touch-action:none") as HTMLButtonElement;
    // (The bar stands beside him, placed each picture.)
    const gauge = el("div", "left:0;top:0;width:16px;height:130px;border-radius:8px;background:rgba(16,18,26,.86);overflow:hidden;display:none;pointer-events:none");
    const [sweet, mark] = [document.createElement("div"), document.createElement("div")];
    sweet.style.cssText = "position:absolute;left:0;right:0;background:#f0b84a";
    mark.style.cssText = "position:absolute;left:0;right:0;height:4px;margin-bottom:-2px;background:#fff";
    gauge.append(sweet, mark);
    const call = el("div", "left:50%;top:max(58px,calc(env(safe-area-inset-top) + 44px));transform:translateX(-50%);padding:8px 14px;border-radius:12px;background:#fffdf6;color:#1b2740;font:800 16px system-ui,sans-serif;display:none;pointer-events:none;white-space:nowrap");
    let clock = 0;
    act.onpointerdown = (e) => {
      e.preventDefault();
      act.setPointerCapture(e.pointerId);
      now.ball?.down(me, clock);
    };
    act.onpointerup = act.onpointercancel = () => now.ball?.up(me, clock);
    /** Off this street, or into the Cage: the ball is put back. */
    const drop = () => {
      now.ball?.reset();
      const b = u.hands?.();
      if (b) b.ball = false;
      act.style.display = gauge.style.display = call.style.display = "none";
    };
    /** How far the picture has turned to the rim (0..1), and the rim it turns to. */
    let turnedTo = 0, atRim: readonly [number, number, number] | null = null, aside = 6;
    const besides = new THREE.Vector3();
    const playBall = (dt: number, t: number) => {
      const play = now.ball, body = u.hands?.();
      if (!play || !body) return void (act.style.display = gauge.style.display = call.style.display = "none");
      const words = play.tick(me, t, dt, body.ath);
      body.ball = play.holding();
      const can = inside ? null : play.offers(me);
      if (act.textContent !== (can ?? "")) act.textContent = can ?? "";
      act.style.display = can ? "block" : "none";
      const m = play.bar(t);
      gauge.style.display = m ? "block" : "none";
      if (m) {
        Object.assign(sweet.style, { bottom: `${m.gold[0] * 100}%`, height: `${(m.gold[1] - m.gold[0]) * 100}%` });
        mark.style.bottom = `${m.at * 100}%`;
      }
      if (call.textContent !== (words ?? "")) call.textContent = words ?? "";
      call.style.display = words ? "block" : "none";
    };
    /** The Cage's game files, asked for as he comes near (hoops-warm.ts). */
    let asked = false;
    const warm = (far: number) => {
      if (far >= 45 || asked || inside) return;
      asked = true;
      void import("./hoops-warm").then((m) => m.fetchCage());
    };
    // Coral Street, past the top of this one: out there, and in again from there.
    let way = "";
    const [atEnd, atCorner] = [waiter(), waiter()];
    const leave = () => {
      drop();
      [here, enter.style.display, sign.style.display] = [null, "none", "none"];
      town.cross("coral", me.x, bend || pushing ? pushed : null);
    };
    town.there.coral = () => nextId === "coral" && !building && !town.folk;
    // (While he is in a room of Coral Street's, the part beside it is the second one: its shapes and pictures leave the graphics chip, and go back after.)
    let gone: typeof beside | null = null;
    if (town.on) {
      town.aside = () => {
        if (gone || town.at !== "coral" || building || nextId !== "coral") return;
        gone = beside;
        if (gone === "field") town.field?.aside();
        else now.aside();
      };
      town.back = () => {
        const was = gone;
        if (!was) return;
        gone = null;
        // (Nothing is built again: it goes back up to the graphics chip, in one picture nobody sees.)
        if (was === "hoops") seen(now);
        else town.field?.back();
        town.draw?.();
      };
    }
    if (town.on)
      town.come.hoops = (x, push2) => {
        skate?.over();
        fits();
        (window as unknown as { WALK: unknown }).WALK = me;
        // (Not from there: out of a door, or put here.)
        if (Number.isFinite(x)) {
          // (It is Hoops Street that stands beside Coral Street, always.)
          map = walksOn(now.street);
          const [ax, az] = putAt(across(x), MEET.hoops.into, now.place.stood.map(([x, z]) => ({ name: "somebody", x, z, r: SOMEBODY })), map.free);
          Object.assign(me, { x: ax, z: az, heading: Math.PI, yaw: Math.PI, back: CAM.back });
          hand.look(Math.PI);
          bend = push2 === null ? 0 : turnTo(push2, Math.PI / 2);
          pushed = push2 ?? 0;
        }
        // (Back from what he started out here: where he stood.)
        const b = Number.isFinite(x) ? null : backTo(now.id === "gym" ? "gym" : "street");
        if (b) Object.assign(me, { x: b.x, z: b.z, heading: b.heading, yaw: b.heading }), hand.look(b.heading);
        u.into(now.scene);
        void cageTale.look();
      };
    /** A scene of his career that waits before the Cage (elsewhere-tale.ts). */
    const cageTale = new ElsewhereTale("THE CAGE", {
      scene: () => now?.scene as THREE.Scene, night: () => night, me, wide: () => W > Ht,
      view: (v) => {
        cam.position.set(...v.from);
        cam.lookAt(...v.to);
        if (Math.abs(cam.fov - v.deg) > 0.01) (cam.fov = v.deg), cam.updateProjectionMatrix();
        ghostAt(v.to[0], v.to[1] - 3.2, v.to[2]);
      },
      behind: () => {
        const c = camOf(me.x, now.street.y(me.x, me.z), me.z, me.yaw, hand.view(0).pitch, me.back, map.seat);
        if (Ht > W) c.to[1] -= UP_TIP;
        return { from: c.from, to: c.to, deg: foot.fov };
      },
      turn: (yaw) => (hand.look(yaw), (me.yaw = yaw)),
      body: (dt, speed) => (u.put(me.x, now.street.y(me.x, me.z), me.z, me.heading), u.step(dt, speed)),
      told: (on) => {
        hand.release();
        if (on) skate?.over();
        else wider(0);
        enter.style.display = sign.style.display = "none";
        here = null;
      },
    });
    letCage = () => cageTale.gone();
    if (!town.on) void cageTale.look();
    const goIn = () => {
      const at = here;
      if (inside || !at) return;
      inside = true;
      drop();
      within(true);
      hand.release();
      enter.style.display = sign.style.display = "none";
      const comeOut = () => {
        Object.assign(me, outOf(at.id));
        // (The Cage: along the street, so its fence is neither between the camera and him nor where the thumb leads.)
        hand.look(me.yaw);
        [here, inside] = [null, false];
        within(false);
      };
      // (Its code is fetched here, at the door, and not before: nothing of it is in the City's loading.)
      if (at.id === "sole") return void import("./sole-room").then((m) => m.soleRoom(document.body, comeOut, night)).catch((e) => (tell("SOLE DOCTOR: " + String(e)), comeOut()));
      openGame(at.id, night, r.domElement.toDataURL("image/jpeg", 0.72), async () => {
        // (Another team's night now: the wall, the board, their shirts and their lane. The street is built anew in the dark, without loading anything.)
        if (at.id === "cage" && tonight()) {
          blink.style.transition = "none";
          blink.style.opacity = "1";
          const old = now, t1 = performance.now();
          repaint(Math.min(8, r.capabilities.getMaxAnisotropy()));
          const t2 = performance.now();
          now = await stand("street");
          const t3 = performance.now();
          u.into(now.scene);
          now.place.tick(num("t", 40));
          seen(now);
          cageTale.gone();
          old.gone();
          void cageTale.look();
          stats["anotherTeam"] = { paint: Math.round(t2 - t1), street: Math.round(t3 - t2), firstPicture: Math.round(performance.now() - t3) };
          requestAnimationFrame(() => Object.assign(blink.style, { transition: "opacity .3s", opacity: "0" }));
        }
        comeOut();
      });
    };
    enter.onclick = goIn;
    town.court = () => (now ? { street: now.id === "street" ? 1 : 2, scene: now.scene, ground: (x, z) => now.street.y(x, z), gate: !inside && now.id === "street" && here?.id === "cage" ? "cage" : "" } : null);
    window.addEventListener("keydown", (e) => (e.key === "Enter" ? goIn() : undefined));
    // Out of the gate again.
    const from = now?.street.doors.find((d) => d.id === q.get("at"));
    if (from) (Object.assign(me, { x: from.x - 1, z: from.z, ...outOf(from.id) }), hand.look(me.yaw));
    (window as unknown as Record<string, unknown>)[town.on ? "WALK_HOOPS" : "WALK"] = me;
    return (dt: number, t: number) => {
      const p = hand.push();
      pushing = p.much > 0;
      bend = bent(bend, pushed, pushing ? Math.atan2(p.y, p.x) : null);
      if (pushing && !bend) pushed = Math.atan2(p.y, p.x);
      if (bend) [p.x, p.y] = [p.x * Math.cos(bend) - p.y * Math.sin(bend), p.x * Math.sin(bend) + p.y * Math.cos(bend)];
      if (now.id === "street" && cageTale.step(dt, p.much === 0 && !turning && !now.ball?.still())) return;
      const view = hand.view(dt);
      me.yaw = view.yaw;
      clock = t;
      const want = turning || now.ball?.still() ? (hand.stop(), 0) : hand.speed(dt, paceOf(p.much), p.much > 0 ? turnTo(me.heading, goes(p, me.eye)) : 0);
      const others: Post[] = now.place.stood.map(([x, z]) => ({ name: "somebody", x, z, r: SOMEBODY }));
      const walkers: Post[] = now.place.walkers(num("t", 40) + t).map(([x, z]) => ({ name: "a walker", x, z, r: SOMEBODY }));
      if (now.ball) others.push({ name: "the kid", x: now.ball.kid()[0], z: now.ball.kid()[1], r: 0.6 });
      now.place.about.may = (x, z) => map.free(x, z);
      const all = [...others, ...walkers.filter((w) => !touching(w, me))];
      let went = 0;
      skate?.shows(!now.ball?.still(), me, foot.v);
      const before = [me.x, me.z] as const;
      if (skate?.on) went = skate.step(me, turning ? 0 : dt, p.much > 0 ? goes(p, me.eye) : null, p.much, { step: (x, z, dx, dz, keep) => map.walk(x, z, dx, dz, all, keep), y: now.street.y }, [...now.street.posts, ...all]);
      else if (want > 0.05 && dt > 0) {
        const way = p.much > 0 ? goes(p, me.eye) : me.heading;
        me.heading = turned(me.heading, way, want, dt);
      }
      if (!skate?.on) [me.x, me.z, went] = press(round, me.x, me.z, me.heading, want, dt, (x, z, dx, dz, keep) => map.walk(x, z, dx, dz, all, keep));
      const out = now.street.exits.find((e) => me.x > e.from.x0 && me.x < e.from.x1 && me.z > e.from.z0 && me.z < e.from.z1);
      // (The same rule between Hoops Street and Gym Street: till the other stands he stays where he was, this side of the way through.)
      let closed = "";
      if (out) {
        const how = atCorner(next?.id === out.to && !building, performance.now());
        if (how === "over") corner(out);
        else (closed = waitSays(out.to, how)), ([me.x, me.z] = before), (went = 0), waited(round), void ready(out.to);
      }
      // (Over only once Coral Street stands: town.ts waiter.)
      // (A way that is not open is seen to be shut: road-gate.ts. Before it, what is being built is hurried.)
      let waits = false;
      if (town.on) {
        const at = now, free = (x: number, z: number) => map.free(x, z);
        if (at.id === "street") {
          // (No barrier where Coral Street stands and only its people are still coming.)
          const open = town.there.coral?.() !== false || !!town.folk, way = { axis: "z" as const, at: MEET.hoops.out, side: 1 as const };
          gate("hoops-coral", at.scene, () => { const [from, to] = gateAcross(free, way); return { ...way, from, to }; }, open, night, dt, me, r);
          waits ||= !open && me.z > MEET.hoops.out - 14 && Math.cos(me.heading) > 0.3;
        } else ungate("hoops-coral");
        at.street.exits.forEach((e) => {
          const open = next?.id === e.to && !building, north = e.from.x1 - e.from.x0 > e.from.z1 - e.from.z0;
          const way = north ? { axis: "z" as const, at: e.from.z0, side: 1 as const } : { axis: "x" as const, at: e.from.x1, side: -1 as const };
          gate(at.id + "-" + e.to, at.scene, () => { const [from, to] = gateAcross(free, way, north ? e.from.x0 : e.from.z0, north ? e.from.x1 : e.from.z1); return { ...way, from, to }; }, open, night, dt, me, r);
          waits ||= !open && Math.hypot(Math.max(e.from.x0 - me.x, 0, me.x - e.from.x1), Math.max(e.from.z0 - me.z, 0, me.z - e.from.z1)) < 14;
        });
        town.hurry = waits;
      }
      const shut = town.on && now.id === "street" && me.z > MEET.hoops.out - 1 ? atEnd(town.there.coral?.() !== false, performance.now()) : "over";
      if (town.on && now.id === "street" && leaves("hoops", me.z)) {
        if (shut !== "over") (me.z = MEET.hoops.out), (went = 0), waited(round);
        else leave();
      }
      const y = now.street.y(me.x, me.z);
      foot.v = went;
      if (skate?.on) skate.draw(u, now.scene, me, y, dt);
      else (u.put(me.x, y, me.z, me.heading), u.step(dt, went), skate?.walks(u, now.scene, dt));
      playBall(dt, t);
      him(me.x, y, me.z);
      ghostAt(me.x, y, me.z);
      const mine = now.id === "gym" && nextAt("gym", now.scene, me.x, me.z, t, sign.style.display === "block" && sign.style.visibility !== "hidden");
      sign.style.visibility = mine ? "hidden" : "";
      second(enter, mine, "Pickup game, not kept");
      const wants = backOf(me.x, me.z, me.yaw, map.seat);
      me.back = follows(me.back, wants, dt, !!skate?.on);
      const ride = skate?.sees(dt);
      const c = camOf(me.x, y, me.z, me.yaw, view.pitch, me.back + (ride?.back ?? 0), map.seat);
      if (ride) {
        c.from[1] -= ride.down;
        wider(ride.wide);
      }
      me.eye = c.seen;
      if (Ht > W) c.to[1] -= UP_TIP;
      // A shot: the picture turns calmly so that the rim, the ball and he are in it, once, and back after.
      const rim = now.ball?.aimed(t) ?? null;
      if (rim && (rim !== atRim || turnedTo < 0.02)) {
        // (From the side of him where no pole or palm stands before the rim.)
        atRim = rim;
        const dx = rim[0] - me.x, dz = rim[2] - me.z, d = Math.hypot(dx, dz) || 1;
        const clear = (s: number) => {
          const ax = me.x - (dx / d) * 21 + (dz / d) * 6 * s, az = me.z - (dz / d) * 21 - (dx / d) * 6 * s, [bx, bz] = [rim[0] - ax, rim[2] - az];
          return Math.min(...now.street.posts.map((p) => {
            const u = Math.max(0, Math.min(1, ((p.x - ax) * bx + (p.z - az) * bz) / (bx * bx + bz * bz)));
            return Math.hypot(p.x - ax - bx * u, p.z - az - bz * u);
          }));
        };
        aside = clear(1) >= clear(-1) ? 6 : -6;
      }
      turnedTo += ((rim ? 1 : 0) - turnedTo) * Math.min(1, dt * 3);
      if (turnedTo > 0.002 && atRim) {
        const dx = atRim[0] - me.x, dz = atRim[2] - me.z, d = Math.hypot(dx, dz) || 1, k = turnedTo * turnedTo * (3 - 2 * turnedTo);
        const from = [Math.min(25, Math.max(-22, me.x - (dx / d) * 21 + (dz / d) * aside)), y + 8, Math.min(40, me.z - (dz / d) * 21 - (dx / d) * aside)];
        const to = [me.x + dx * 0.5, y + (Ht > W ? -1.4 : 8), me.z + dz * 0.5];
        for (let i = 0; i < 3; i++) [c.from[i], c.to[i]] = [c.from[i]! + (from[i]! - c.from[i]!) * k, c.to[i]! + (to[i]! - c.to[i]!) * k];
      }
      cam.position.set(...c.from);
      cam.lookAt(...c.to);
      chat.step(t, now.id === "gym" ? "gym" : "hoops", night, { x: me.x, y, z: me.z }, cam);
      if (gauge.style.display === "block") {
        cam.updateMatrixWorld();
        besides.set(me.x, y + 4, me.z).project(cam);
        gauge.style.transform = `translate(${Math.min(window.innerWidth - 24, ((besides.x + 1) / 2) * window.innerWidth + 52)}px,${((1 - besides.y) / 2) * window.innerHeight - 90}px)`;
      }
      const on = closed ? closed : town.on && !turning && town.at === "hoops" && now.id === "street" ? cageTale.sign() ? cageTale.sign() : saysWay("hoops", me.x, me.z, me.heading, () => town.there.coral?.() !== false, shut === "long") : "";
      if (on !== way) {
        [way, sign.textContent, sign.style.display] = [on, on, on ? "block" : "none"];
        // (Said for three seconds: a door's words, written since, stay.)
        if (on) setTimeout(() => sign.textContent === on && (sign.style.display = "none"), 3000);
      }
      // (Which street is the nearest from here.)
      const off = (f: { x0: number; x1: number; z0: number; z1: number }) => Math.hypot(Math.max(f.x0 - me.x, 0, me.x - f.x1), Math.max(f.z0 - me.z, 0, me.z - f.z1));
      const near = [...now.street.exits.map((e) => ({ to: e.to as Id | "coral", far: off(e.from) })), ...(town.on && now.id === "street" ? [{ to: "coral" as const, far: MEET.hoops.out - me.z }] : [])].sort((a, b) => a.far - b.far)[0];
      // (Until Coral Street has stood once, it goes first wherever the other way is the nearer one by a little: only at that way through itself is it not.)
      if (near && !turning && (near.far < NEAR_BY || (nextId && near.far < NEAR_BY + 30))) void ready(unbuilt && now.id === "street" && near.far > 20 ? "coral" : near.to);
      else if (!turning && nextId && near && near.far > NEAR_BY + 30) void ready(null);
      const cage = now.street.doors.find((d) => d.id === "cage");
      if (cage) warm(Math.hypot(me.x - cage.x, me.z - cage.z));
      for (const { door, gold } of now.rings) gold.material.opacity = Math.min(1, 0.45 + Math.max(0, 1 - Math.hypot(me.x - door.x, me.z - door.z) / 30) * 0.5) * (0.82 + 0.18 * Math.sin(t * 3));
      const at = map.door(me.x, me.z);
      if (at !== here) {
        here = at;
        enter.style.display = sign.style.display = at ? "block" : "none";
        if (at) sign.textContent = doorSays(at.id);
      }
    };
  }
}
