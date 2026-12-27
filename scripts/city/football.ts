// City · the football part: you walk in through the goal posts, down Field Street, in among the cars and up to the Lot; its gate opens the real
// five on five. A trial like Coral Street's walk (corner.ts), nothing in the app. football.config.ts says how to open it alone; in the town
// (town.html) it is the third part: Coral Street's player, picture maker and hour, come into past the top of that street.
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { finish, letters } from "@/components/park/courts/kit";
import { Picture } from "@/components/rebuild/nba/gameday/picture";
import { faces } from "./corner-paint";
import { atRing, backFor, camFor, FIELD_GROUND, groundAt, lineAt, yawAt } from "./football-map";
import { fieldStreet, type Part } from "./football-scene";
import { you as makeYou, type You } from "./street-you";
import { across, bent, leaves, MEET, saysWay, town, within } from "./town";
import { BODY, CAM, free, goes, paceOf, push, turnTo, walk, type Post } from "./walk-map";

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
let [W, Ht] = q.has("w") ? [num("w", 844), num("h", 390)] : [innerWidth, innerHeight];
(globalThis as { ARCADE_STILL?: boolean }).ARCADE_STILL = false;
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* a browser that keeps nothing */
}
const said: string[] = [];
const cv = document.getElementById("c") as HTMLCanvasElement;
const r = town.r ?? new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
if (!town.on) {
  r.setPixelRatio(num("pr", Math.min(2, devicePixelRatio || 1)));
  r.setSize(W, Ht);
}
r.info.autoReset = false;
await Promise.all([faces(), letters()]);
const env = town.env ?? new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;

/** The street at one hour. `rest`: built between the pictures of another street, a piece at a time. */
async function stand(night: boolean, rest?: () => Promise<void>) {
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(o: T): T => (trash.push(o), o);
  const scene = new THREE.Scene();
  const t0 = performance.now();
  const part: Part = await fieldStreet({ night, keep, ...(rest ? { rest } : {}), town: town.on, aniso: Math.min(8, r.capabilities.getMaxAnisotropy()), lite: q.get("lite") === "1" });
  const built = Math.round(performance.now() - t0);
  scene.add(part.group, ...part.lights);
  scene.environment = env;
  scene.environmentIntensity = night ? 0.12 : 0.3;
  let man: Pick<You, "put" | "step"> | null = null;
  if (town.on) man = { put: (...a) => town.you?.()?.put(...a), step: (...a) => town.you?.()?.step(...a) };
  else try {
    const you = await makeYou(night, keep);
    scene.add(you.root, you.dark);
    man = you;
  } catch (e) {
    said.push("you: " + String((e as Error)?.stack ?? e).slice(0, 400));
  }
  const cam = new THREE.PerspectiveCamera(38, W / Ht, 0.5, 9000);
  const grade = night ? { cool: "-0.012, 0.0, 0.03", warm: "0.02, 0.008, -0.004", edge: "0.3, 0.34, 0.55", edgeK: 0.5, sat: 1.14, punch: 0.2 } : { cool: "0.0, 0.008, 0.028", warm: "0.03, 0.014, -0.008", edge: "0.62, 0.52, 0.5", edgeK: 0.22, sat: 1.12, punch: 0.16 };
  const picture = town.on ? (town.picture ?? null) : Picture.can(r) ? keep(new Picture(4, finish(grade))) : null;
  const frame = () => {
    if (!town.on) r.setSize(W, Ht);
    cam.fov = num("fov", W > Ht ? 38 : 62);
    cam.aspect = W / Ht;
    cam.updateProjectionMatrix();
    if (!town.on) picture?.resize(r);
  };
  frame();
  return {
    night, part, man, cam, frame, built, scene,
    draw() {
      r.toneMappingExposure = night ? 1.12 : 1;
      r.info.reset();
      if (picture) picture.render(r, scene, cam);
      else r.render(scene, cam);
    },
    // (In the town the materials stay: a few numbers each, and with the last of a kind its shader would go, to be worked out again for the next street.)
    gone: () => trash.forEach((o) => (town.on && (o as { isMaterial?: boolean }).isMaterial ? undefined : o.dispose())),
  };
}
/** (In the town it is built once somebody walks toward it: town.field, below.) */
let now: Awaited<ReturnType<typeof stand>> = town.on ? (null as never) : await stand(q.get("hour") === "night");
const from = town.on ? [0, MEET.field.into] : q.get("at")?.split(",").map(Number);
/** (In the town `at` is a door's name, and he comes in from Coral Street.) */
const me = { x: from?.[0] ?? now.part.you[0], z: from?.[1] ?? now.part.you[2], heading: num("face", town.on ? Math.PI : now.part.you[3]), yaw: num("yaw", lineAt(from?.[0] ?? 0, from?.[1] ?? 0)), back: CAM.back as number, speed: 0, ring: false, away: false };
const thumb = { id: -1, x0: 0, y0: 0, dx: 0, dy: 0 };
const keys = new Set<string>();
const round = { side: 0 };
/** Come from Coral Street with the thumb held: how far the push is turned until it is lifted; and the way it was pushed. */
const held = { bend: 0, by: 0, on: false };

const make = (tag: string, css: string) => {
  const e = document.createElement(tag);
  e.style.cssText = css;
  document.body.append(e);
  return e;
};
const ring = make("div", "position:fixed;z-index:8;width:112px;height:112px;margin:-56px 0 0 -56px;border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(0,0,0,.14);display:none;pointer-events:none");
const knob = make("div", "position:fixed;z-index:8;width:52px;height:52px;margin:-26px 0 0 -26px;border-radius:50%;background:rgba(255,255,255,.8);display:none;pointer-events:none");
const BTN = "position:fixed;z-index:9;border:0;border-radius:14px;font:700 16px system-ui,sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation;";
const go = make("button", BTN + "right:max(16px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));min-height:60px;padding:10px 24px;background:#ffc648;color:#16203a;display:none;box-shadow:0 6px 18px rgba(0,0,0,.35)") as HTMLButtonElement;
go.innerHTML = `Go in<br><span style="font:600 12px system-ui,sans-serif;opacity:.8">The Lot · five on five</span>`;
const hour = make("button", BTN + "right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));min-height:44px;padding:0 16px;font-size:14px;background:rgba(14,24,44,.66);color:#fff") as HTMLButtonElement;
const label = () => (hour.textContent = now.night ? "Day" : "Night");
if (!town.on) label();
if (town.on) hour.style.display = "none";
const sign = make("div", "position:fixed;z-index:8;left:50%;top:max(14px,env(safe-area-inset-top));transform:translateX(-50%);padding:9px 16px;border-radius:12px;background:rgba(16,18,26,.86);color:#fff;font:700 15px system-ui,sans-serif;display:none;pointer-events:none;white-space:nowrap");
const dim = make("div", "position:fixed;inset:0;z-index:7;background:#0d1320;opacity:0;pointer-events:none;transition:opacity .3s;display:flex;align-items:center;justify-content:center;color:#f3e6cc;font:700 20px system-ui,sans-serif");
dim.textContent = "Opening the Lot";

/** One step of everything: him by the thumb, the camera behind him, the ring. */
function stride(dt: number, t: number) {
  const key = { x: +(keys.has("ArrowRight") || keys.has("d")) - +(keys.has("ArrowLeft") || keys.has("a")), y: +(keys.has("ArrowUp") || keys.has("w")) - +(keys.has("ArrowDown") || keys.has("s")) };
  const len = Math.hypot(key.x, key.y);
  const p = thumb.id >= 0 ? push(thumb.dx, thumb.dy) : len ? { x: key.x / len, y: key.y / len, much: keys.has("Shift") ? 1 : 0.7 } : { x: 0, y: 0, much: 0 };
  held.on = p.much > 0;
  held.bend = bent(held.bend, held.by, held.on ? Math.atan2(p.y, p.x) : null);
  if (held.on && !held.bend) held.by = Math.atan2(p.y, p.x);
  if (held.bend) [p.x, p.y] = [p.x * Math.cos(held.bend) - p.y * Math.sin(held.bend), p.x * Math.sin(held.bend) + p.y * Math.cos(held.bend)];
  const want = paceOf(p.much);
  const walkers: Post[] = now.part.walkers(t).map(([x, z]) => ({ name: "a walker", x, z, r: 0.9 }));
  const all: Post[] = [...now.part.stood.map(([x, z]) => ({ name: "somebody", x, z, r: 0.9 })), ...walkers];
  // (Somebody who walks has come into him: out of their way, as far as the street lets him.)
  for (const w of walkers) {
    const [dx, dz] = [me.x - w.x, me.z - w.z], d = Math.hypot(dx, dz), need = w.r + BODY;
    if (d >= need) continue;
    const [tx, tz] = [w.x + (d > 0.01 ? dx / d : 1) * (need + 0.02), w.z + (d > 0.01 ? dz / d : 0) * (need + 0.02)];
    if (free(tx, tz, [], FIELD_GROUND)) [me.x, me.z] = [tx, tz];
  }
  let went = 0;
  if (want > 0 && dt > 0) {
    const way = goes(p, me.yaw);
    me.heading += turnTo(me.heading, way) * Math.min(1, dt * 9);
    const [x, z] = walk(me.x, me.z, Math.sin(way) * want * dt, Math.cos(way) * want * dt, all, round, FIELD_GROUND);
    went = Math.hypot(x - me.x, z - me.z) / dt;
    [me.x, me.z] = [x, z];
  }
  me.speed = went;
  if (!q.has("yaw")) me.yaw = yawAt(me.yaw, me.x, me.z, me.heading, went > 0.5, dt);
  const y = groundAt(me.x, me.z);
  now.man?.put(me.x, y, me.z, me.heading);
  now.man?.step(dt, went);
  const wants = backFor(me.x, y, me.z, me.yaw, all);
  me.back = dt ? me.back + (wants - me.back) * Math.min(1, dt * (wants < me.back ? 7 : 1.6)) : wants;
  const c = camFor(me.x, y, me.z, me.yaw, me.back);
  if (Ht > W) c.to[1] = -3;
  now.cam.position.set(...c.from);
  now.cam.lookAt(...c.to);
  if (town.on) {
    const says = saysWay("field", me.x, me.z, me.heading, () => true);
    if (sign.textContent !== says) (sign.textContent = says), (sign.style.display = says ? "block" : "none");
    if (leaves("field", me.z)) return void ((sign.textContent = ""), (sign.style.display = "none"), town.cross("coral", me.x, held.on ? held.by : null));
  }
  const at = atRing(me.x, me.z);
  if (at !== me.ring) (me.ring = at), (go.style.display = at ? "block" : "none");
}

const start = performance.now();
const clock = () => num("t", 40) + (performance.now() - start) / 1000;
let was = clock();
const gaps: number[] = [];
let last = 0;
/** The town's picture has another size now (the phone was turned). */
const size = new THREE.Vector2();
const fits = () => {
  r.getSize(size);
  if (size.x !== W || size.y !== Ht) ([W, Ht] = [size.x, size.y]), now.frame();
};
const loop = (at: number) => {
  requestAnimationFrame(loop);
  if (me.away || (town.on && town.at !== "field")) return void ((last = 0), (was = clock()));
  if (town.on) fits();
  const t = clock(), dt = Math.min(0.1, Math.max(0, t - was));
  was = t;
  now.part.tick(t);
  stride(q.get("still") === "1" ? 0 : dt, t);
  now.draw();
  if (last) gaps.push(at - last), gaps.length > 600 && gaps.shift();
  last = at;
};
if (town.on) {
  town.field = {
    async build(rest) {
      now = await stand(town.night ?? q.get("hour") === "night", rest);
      await rest();
      await r.compileAsync(now.scene, now.cam);
      await new Promise((ok) => requestAnimationFrame(ok));
      seen();
    },
    gone: () => now.gone(),
  };
  /** Drawn whole before anybody sees it, as Hoops Street: what a first picture costs is paid here. (hoops.ts draws Coral Street again after it.) */
  const seen = () => {
    const c = camFor(0, 0, MEET.field.into, Math.PI, CAM.back), culled: THREE.Object3D[] = [];
    now.part.tick(clock());
    now.cam.position.set(...c.from);
    now.cam.lookAt(...c.to);
    now.scene.traverse((o) => (o.frustumCulled ? void ((o.frustumCulled = false), culled.push(o)) : undefined));
    now.draw();
    for (const o of culled) o.frustumCulled = true;
  };
  town.come.field = (x, push2) => {
    fits();
    if (Number.isFinite(x)) Object.assign(me, { x: across(x), z: MEET.field.into, heading: Math.PI, yaw: Math.PI, back: CAM.back, ring: false });
    held.bend = push2 === null ? 0 : turnTo(push2, Math.PI / 2);
    held.by = push2 ?? 0;
    town.you?.()?.into(now.scene);
    show(thumb.id >= 0);
    was = clock();
    Object.assign(window, { WALK: me });
  };
} else {
  now.part.tick(was);
  stride(0, was);
  for (let i = 0; i < 40; i++) now.man?.step(1 / 60, 0);
  now.draw();
}

cv.style.touchAction = "none";
const show = (on: boolean) => (ring.style.display = knob.style.display = on && (!town.on || town.at === "field") ? "block" : "none");
const place = () => {
  const k = Math.min(1, 56 / (Math.hypot(thumb.dx, thumb.dy) || 1));
  [knob.style.left, knob.style.top] = [`${thumb.x0 + thumb.dx * k}px`, `${thumb.y0 + thumb.dy * k}px`];
};
cv.addEventListener("pointerdown", (e) => {
  if (thumb.id >= 0 || e.clientX > innerWidth * 0.6) return;
  Object.assign(thumb, { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 });
  cv.setPointerCapture(e.pointerId);
  [ring.style.left, ring.style.top] = [`${e.clientX}px`, `${e.clientY}px`];
  place();
  show(true);
});
cv.addEventListener("pointermove", (e) => e.pointerId === thumb.id && (([thumb.dx, thumb.dy] = [e.clientX - thumb.x0, e.clientY - thumb.y0]), place()));
const up = (e: PointerEvent) => e.pointerId === thumb.id && ((thumb.id = -1), show(false));
cv.addEventListener("pointerup", up);
cv.addEventListener("pointercancel", up);
const name = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
addEventListener("keydown", (e) => keys.add(name(e)));
addEventListener("keyup", (e) => keys.delete(name(e)));
addEventListener("blur", () => keys.clear());
addEventListener("resize", () => {
  if (town.on || q.has("w") || innerWidth < 50) return;
  [W, Ht] = [innerWidth, innerHeight];
  now.frame();
});

// Through the gate: the street goes dark and stands still, the real game opens over it; leaving it, he stands in the ring again.
let busy = false;
go.onclick = async () => {
  if (busy) return;
  busy = true;
  dim.style.opacity = "1";
  go.style.display = "none";
  try {
    const { openLot } = await import("./football-door");
    me.away = true;
    within(true);
    openLot(() => {
      Object.assign(me, { away: false, ring: false });
      within(false);
      busy = false;
      dim.style.opacity = "0";
    });
  } catch (e) {
    said.push("the gate: " + String((e as Error)?.stack ?? e).slice(0, 400));
    [busy, me.ring, dim.style.opacity] = [false, false, "0"];
  }
};
hour.onclick = async () => {
  if (busy) return;
  busy = true;
  hour.textContent = "…";
  await new Promise((ok) => setTimeout(ok, 30));
  const old = now;
  now = await stand(!old.night);
  old.gone();
  busy = false;
  label();
};
requestAnimationFrame(loop);
Object.assign(window as unknown as Record<string, unknown>, {
  ...(town.on ? {} : { WALK: me }),
  [town.on ? "STATS_FIELD" : "STATS"]: () => {
    if (!now) return { said };
    const s = [...gaps].sort((a, b) => a - b);
    return { said, hour: now.night ? "night" : "day", builtMs: now.built, draws: r.info.render.calls, triangles: r.info.render.triangles, ...now.part.counts, apart: [s[s.length >> 1], s[Math.floor(s.length * 0.95)]].map((x) => +(x ?? 0).toFixed(1)) };
  },
});
if (!town.on) document.title = "done";
