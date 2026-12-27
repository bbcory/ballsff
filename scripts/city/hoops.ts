// The basketball part of town as pictures: /hoops.html?place=street|gym&hour=day|night&w=844&h=390 (corner-serve.ts serves it, hoops-shot.ts takes
// them). live=1 keeps drawing. walk=1: a thumb on the left, or the arrow keys, walks him; at the Cage, the Old Gym
// and the Shore "Go in" opens the real game, and he comes out at the same door. When it is done the page's title says "done" and window.STATS has the draws, triangles and memory of the last picture.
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
import { BOSS } from "./hoops-paint";
import { PLACES } from "./hoops-scene";
import { GYM_ST, HOOPS_ST, walksOn } from "./hoops-walk";
import { cageBoss, doorSays, openGame } from "./hoops-cage";
import { CAM, camTurn, goes, paceOf, push, turnTo, type Post } from "./walk-map";
import { FULL, NEAR } from "./people";

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
const FIT = q.get("fit") === "1";
const [W, Ht] = FIT ? [window.innerWidth, window.innerHeight] : [num("w", 844), num("h", 390)];
const night = q.get("hour") === "night";
const WALK = q.get("walk") === "1";
const STREET = q.get("place") === "gym" ? GYM_ST : HOOPS_ST;
const LIVE = q.get("live") === "1" || WALK;
if (WALK) Object.assign(BOSS, cageBoss());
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

let you: { at: [number, number, number]; put(x: number, y: number, z: number, heading: number): void; step(dt: number, speed: number): void } | null = null;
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
    scene.add(ath.root, dark);
    let [clock, pace, first] = [0, 0, true];
    you = {
      at: [x, z, turn],
      put(px, py, pz, heading) {
        ath.root.position.set(px, py, pz);
        ath.root.rotation.y = heading;
        dark.position.set(px, py + 0.06, pz);
      },
      step(dt, speed) {
        clock += dt;
        const was = pace;
        pace += (speed - pace) * Math.min(1, dt * 8);
        ath.move({ dt, vf: pace / ath.H, vl: 0, af: dt > 0 ? (pace - was) / dt / ath.H : 0, al: 0, low: false, ball: false, stand: "i_tall" as never, snap: first, clock, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
        ath.finish(d, dt, first);
        first = false;
        ath.root.updateMatrixWorld(true);
      },
    };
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
  /** The real game is on: the street stands still and costs nothing. */
  let inside = false;
  const step = WALK && you ? strolls(you) : null;
  const go = (now: number) => {
    requestAnimationFrame(go);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (inside) return;
    place.tick(num("t", 40) + now / 1000);
    for (const m of movers) m(dt);
    step?.(dt, now / 1000);
    draw();
  };
  requestAnimationFrame(go);

  /** Walking: the thumb, what holds him, the camera behind him, the ring at the Cage's gate and its button. */
  function strolls(u: NonNullable<typeof you>) {
    const map = walksOn(STREET);
    const me = { x: u.at[0], z: u.at[1], heading: u.at[2], yaw: Math.PI, back: CAM.back as number };
    const round = { side: 0 };
    const thumb = { id: -1, x0: 0, y0: 0, dx: 0, dy: 0 };
    const keys = new Set<string>();
    const el = (tag: string, css: string) => {
      const e = document.createElement(tag);
      e.style.cssText = "position:fixed;z-index:8;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;" + css;
      document.body.append(e);
      return e;
    };
    const ring = el("div", "width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(0,0,0,.18);display:none;pointer-events:none");
    const knob = el("div", "width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(255,255,255,.8);display:none;pointer-events:none");
    const enter = el("button", "right:max(18px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));min-width:132px;height:64px;border:0;border-radius:16px;background:#f0b84a;color:#20242c;font:800 20px system-ui,sans-serif;display:none;box-shadow:0 4px 18px rgba(0,0,0,.4)") as HTMLButtonElement;
    enter.textContent = "Go in";
    const sign = el("div", "left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);padding:9px 16px;border-radius:12px;background:rgba(16,18,26,.86);color:#fff;font:700 15px system-ui,sans-serif;display:none;pointer-events:none;white-space:nowrap");
    const show = (on: boolean) => (ring.style.display = knob.style.display = on ? "block" : "none");
    const cv = r.domElement;
    cv.style.touchAction = "none";
    const move = () => {
      const len = Math.hypot(thumb.dx, thumb.dy), k = len > 56 ? 56 / len : 1;
      Object.assign(knob.style, { left: `${thumb.x0 + thumb.dx * k}px`, top: `${thumb.y0 + thumb.dy * k}px` });
    };
    cv.addEventListener("pointerdown", (e) => {
      if (thumb.id >= 0 || e.clientX > window.innerWidth * 0.6) return;
      Object.assign(thumb, { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 });
      cv.setPointerCapture(e.pointerId);
      Object.assign(ring.style, { left: `${e.clientX}px`, top: `${e.clientY}px` });
      move();
      show(true);
    });
    cv.addEventListener("pointermove", (e) => {
      if (e.pointerId !== thumb.id) return;
      [thumb.dx, thumb.dy] = [e.clientX - thumb.x0, e.clientY - thumb.y0];
      move();
    });
    const off = (e: PointerEvent) => {
      if (e.pointerId === thumb.id) (thumb.id = -1), show(false);
    };
    cv.addEventListener("pointerup", off);
    cv.addEventListener("pointercancel", off);
    window.addEventListener("keydown", (e) => keys.add(e.key));
    window.addEventListener("keyup", (e) => keys.delete(e.key));
    window.addEventListener("blur", () => keys.clear());
    // A ring on the ground at every door: gold, breathing, brighter as he comes near.
    const rings = STREET.doors.map((door) => {
      const gold = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: night ? new THREE.Color(3.6, 2.3, 0.6) : new THREE.Color(1.5, 0.95, 0.2), transparent: true, opacity: 0.7, depthWrite: false }));
      gold.position.set(door.x, STREET.y(door.x, door.z) + 0.12, door.z);
      scene.add(gold);
      return { door, gold };
    });
    let here: (typeof STREET.doors)[number] | null = null;
    const goIn = () => {
      const at = here;
      if (inside || !at) return;
      inside = true;
      thumb.id = -1;
      keys.clear();
      show(false);
      enter.style.display = sign.style.display = "none";
      const boss = BOSS.name;
      openGame(at.id, () => {
        // (He has beaten that one: another team is on the wall now. The street is built anew behind the last picture.)
        if (at.id === "cage" && cageBoss().name !== boss) return void location.replace(`${location.pathname}?${new URLSearchParams([...q].filter(([k]) => k !== "at").concat([["at", "cage"]]))}`);
        Object.assign(me, { heading: at.id === "shore" ? 0 : -Math.PI / 2 });
        [here, inside] = [null, false];
      });
    };
    enter.onclick = goIn;
    window.addEventListener("keydown", (e) => (e.key === "Enter" ? goIn() : undefined));
    // Out of the gate again.
    const from = STREET.doors.find((d) => d.id === q.get("at"));
    if (from) Object.assign(me, { x: from.x - 1, z: from.z, heading: -Math.PI / 2 });
    (window as unknown as { WALK: unknown }).WALK = me;
    const others: Post[] = place.stood.map(([x, z]) => ({ name: "somebody", x, z, r: 0.9 }));
    return (dt: number, t: number) => {
      const held = (k: string) => (keys.has(k) ? 1 : 0);
      const key = { x: held("ArrowRight") - held("ArrowLeft"), y: held("ArrowUp") - held("ArrowDown") };
      const p = thumb.id >= 0 ? push(thumb.dx, thumb.dy) : key.x || key.y ? { x: key.x / Math.hypot(key.x, key.y), y: key.y / Math.hypot(key.x, key.y), much: 1 } : { x: 0, y: 0, much: 0 };
      const want = paceOf(p.much);
      const walkers: Post[] = place.walkers(num("t", 40) + t).map(([x, z]) => ({ name: "a walker", x, z, r: 0.9 }));
      const all = [...others, ...walkers];
      [me.x, me.z] = map.shove(me.x, me.z, walkers, others);
      let went = 0;
      if (want > 0 && dt > 0) {
        const way = goes(p, me.yaw);
        me.heading += turnTo(me.heading, way) * Math.min(1, dt * 9);
        const [x, z] = map.walk(me.x, me.z, Math.sin(way) * want * dt, Math.cos(way) * want * dt, all, round);
        went = Math.hypot(x - me.x, z - me.z) / dt;
        [me.x, me.z] = [x, z];
      }
      me.yaw = camTurn(me.yaw, me.heading, went > 0.5, dt);
      const y = STREET.y(me.x, me.z);
      u.put(me.x, y, me.z, me.heading);
      u.step(dt, went);
      const wants = map.camBack(me.x, y, me.z, me.yaw, all);
      me.back += (wants - me.back) * Math.min(1, dt * (wants < me.back ? 7 : 1.6));
      const c = map.camAt(me.x, y, me.z, me.yaw, me.back);
      if (Ht > W) c.to[1] = -3;
      cam.position.set(...c.from);
      cam.lookAt(...c.to);
      for (const { door, gold } of rings) gold.material.opacity = Math.min(1, 0.45 + Math.max(0, 1 - Math.hypot(me.x - door.x, me.z - door.z) / 30) * 0.5) * (0.82 + 0.18 * Math.sin(t * 3));
      const at = map.door(me.x, me.z);
      if (at !== here) {
        here = at;
        enter.style.display = sign.style.display = at ? "block" : "none";
        if (at) sign.textContent = doorSays(at.id);
      }
    };
  }
}
