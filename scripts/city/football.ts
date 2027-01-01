// City · the football part: you walk in through the goal posts, down Field Street, in among the cars and up to the Lot; its gate opens the real
// five on five. A trial like Coral Street's walk (corner.ts), nothing in the app. football.config.ts says how to open it alone; in the town
// (town.html) it is the third part: Coral Street's player, picture maker and hour, come into past the top of that street.
import { SIGN_TOP } from "./out";
import { nextAt, second } from "./next-mark";
import { ElsewhereTale } from "./elsewhere-tale";
import * as THREE from "three";
import { sunPass } from "./sun";
import { daylight, FINISH, graded, lookAt, plain, setDay, sunOf } from "./town-day";
import type { Athlete } from "@/components/rebuild/athlete/athlete";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { letters } from "@/components/park/courts/kit";
import { Picture } from "@/components/rebuild/nba/gameday/picture";
import { faces } from "./corner-paint";
import { atGate, FIELD_GROUND, goesInLot, LOT_OUT, groundAt, lineAt, SEAT } from "./football-map";
import { F_SUN, fieldStreet, type Part } from "./football-scene";
import { you as makeYou, type You } from "./street-you";
import { softFor, softStreet, softly } from "./soft";
import { across, bent, leaves, MEET, saysWay, shadersOf, town, waiter, within } from "./town";
import { across as gateAcross, gate, ungate } from "./road-gate";
import { offChip, throwOut } from "./room-ready";
import { CAM, free, goes, paceOf, press, pressing, waited, putAt, turnTo, walk, type Post } from "./walk-map";
import { him } from "./notice";
import { touching, SOMEBODY } from "./strollers";
import { ghostAt } from "./ghost";
import { chatter } from "./chatter";
import { backOf, camOf, youWalk, turned, UP_TIP } from "./you-walk";
import { skateboard } from "./board-street";
import { follows } from "./board-ride";
import { nearFar } from "./near-far";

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
  if (!town.on) setDay(q.has("clock") ? lookAt(num("clock", 12)) : plain(night));
  const scene = new THREE.Scene();
  const t0 = performance.now();
  const part: Part = await fieldStreet({ night, keep, ...(rest ? { rest } : {}), town: town.on, aniso: Math.min(8, r.capabilities.getMaxAnisotropy()), lite: q.get("lite") === "1" });
  const built = Math.round(performance.now() - t0);
  scene.add(part.group, ...part.lights);
  scene.environment = env;
  // (Dark in its corners: soft.ts.)
  void softFor("field");
  softStreet(scene, "field", () => daylight.n.value, sunOf(F_SUN));
  softly(part.group);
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
  const picture = town.on ? (town.picture ?? null) : Picture.can(r) ? keep(graded(new Picture(4, FINISH))) : null;
  const frame = () => {
    if (!town.on) r.setSize(W, Ht);
    cam.fov = num("fov", W > Ht ? 38 : 62);
    cam.aspect = W / Ht;
    cam.updateProjectionMatrix();
    if (!town.on) picture?.resize(r);
  };
  frame();
  // Whoever is near is in full (near-far.ts).
  let rig: ((t: number, dt: number) => void) | null = null;
  if (q.get("four") !== "0")
    try {
      rig = await nearFar(part.swaps, night, keep, scene, () => cam, rest);
    } catch (e) {
      said.push("near: " + String((e as Error)?.stack ?? e).slice(0, 400));
    }
  return {
    night, part, man, cam, frame, built, scene, rig,
    draw() {
      r.toneMappingExposure = 1 + 0.12 * daylight.n.value;
      scene.environmentIntensity = 0.3 - 0.18 * daylight.n.value;
      r.info.reset();
      sunPass(r, scene, cam, night);
      if (picture) picture.render(r, scene, cam);
      else r.render(scene, cam);
    },
    // (In the town the materials stay: room-ready.ts.)
    gone: () => throwOut(trash, town.on, scene),
    aside: () => offChip(trash, scene),
  };
}
/** (In the town it is built once somebody walks toward it: town.field, below.) */
let now: Awaited<ReturnType<typeof stand>> = town.on ? (null as never) : await stand(q.get("hour") === "night");
/** (Back from a game with a friend the town opens again at the Lot's gate: at=lot.) */
const atLot = town.on && q.get("at") === "lot";
const from = atLot ? [LOT_OUT.x, LOT_OUT.z] : town.on ? [0, MEET.field.into] : q.get("at")?.split(",").map(Number);
/** (In the town `at` is a door's name, and he comes in from Coral Street.) */
/** (`eye`: the way the picture looks, which a wall can turn from the player's own heading.) */
/** His career's next thing is at the gate and he stands by it (next-mark.ts). */
let careers = false;
const me = { eye: Math.PI, x: from?.[0] ?? now.part.you[0], z: from?.[1] ?? now.part.you[2], heading: num("face", town.on ? Math.PI : now.part.you[3]), yaw: num("yaw", lineAt(from?.[0] ?? 0, from?.[1] ?? 0)), back: CAM.back as number, speed: 0, ring: false, away: false, knock: 0, barred: atLot };
const round = pressing();
/** How far the camera has come over his shoulder (0 to 1): the kid's game. */
let shoulder = 0;
/** His thumbs and the camera they turn: one for all the streets. */
const hand = youWalk(cv);
const chat = chatter();
/** The skateboard (board-on.ts). */
const skate = skateboard(hand);
const wider = (by: number) => {
  const fov = num("fov", W > Ht ? 38 : 62) + by;
  if (Math.abs(now.cam.fov - fov) > 0.01) (now.cam.fov = fov), now.cam.updateProjectionMatrix();
};
if (!town.on || town.elsewhere) hand.look(me.yaw);
/** Come from Coral Street with the thumb held: how far the push is turned until it is lifted; and the way it was pushed. */
const held = { bend: 0, by: 0, on: false };

const make = (tag: string, css: string) => {
  const e = document.createElement(tag);
  e.style.cssText = css;
  document.body.append(e);
  return e;
};
const BTN = "position:fixed;z-index:9;border:0;border-radius:14px;font:700 16px system-ui,sans-serif;-webkit-user-select:none;user-select:none;touch-action:manipulation;";
const go = make("button", BTN + "right:max(16px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));min-height:60px;padding:10px 24px;background:#ffc648;color:#16203a;display:none;box-shadow:0 6px 18px rgba(0,0,0,.35)") as HTMLButtonElement;
go.innerHTML = `Go in<br><span style="font:600 12px system-ui,sans-serif;opacity:.8">The Lot · five on five</span>`;
/** The kid's game (street-catch.ts): its button, where the gate's would be, and what it says. */
const play = make("button", BTN + "right:max(16px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));min-width:132px;min-height:60px;padding:10px 24px;background:#ffc648;color:#16203a;display:none;box-shadow:0 6px 18px rgba(0,0,0,.35)") as HTMLButtonElement;
const cheer = make("div", "position:fixed;z-index:8;left:50%;top:20%;transform:translateX(-50%);padding:9px 16px;border-radius:12px;background:rgba(16,18,26,.86);color:#fff;font:700 17px system-ui,sans-serif;display:none;pointer-events:none;white-space:nowrap");
play.onpointerdown = (e) => {
  e.stopPropagation();
  now.part.catching.tap(me, clock());
};
const hour = make("button", BTN + "right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));min-height:44px;padding:0 16px;font-size:14px;background:rgba(14,24,44,.66);color:#fff") as HTMLButtonElement;
const label = () => (hour.textContent = now.night ? "Day" : "Night");
if (!town.on) label();
if (town.on) hour.style.display = "none";
const sign = make("div", `position:fixed;z-index:8;left:50%;top:${SIGN_TOP};transform:translateX(-50%);padding:9px 16px;border-radius:12px;background:rgba(16,18,26,.86);color:#fff;font:700 15px system-ui,sans-serif;display:none;pointer-events:none;width:max-content;max-width:calc(100vw - 132px);text-align:center`);
const dim = make("div", "position:fixed;inset:0;z-index:7;background:#0d1320;opacity:0;pointer-events:none;transition:opacity .3s;display:flex;align-items:center;justify-content:center;color:#f3e6cc;font:700 20px system-ui,sans-serif");
dim.textContent = "Opening the Lot";

/** A scene of his career that waits at the Lot's gate (elsewhere-tale.ts). */
const lotTale = new ElsewhereTale("THE LOT", {
  scene: () => now?.scene, night: () => !!now?.night, me, wide: () => W > Ht,
  view: (v) => {
    now.cam.position.set(...v.from);
    now.cam.lookAt(...v.to);
    if (Math.abs(now.cam.fov - v.deg) > 0.01) (now.cam.fov = v.deg), now.cam.updateProjectionMatrix();
    ghostAt(v.to[0], v.to[1] - 3.2, v.to[2]);
  },
  behind: () => {
    const c = camOf(me.x, groundAt(me.x, me.z), me.z, me.yaw, hand.view(0).pitch, me.back, SEAT);
    if (Ht > W) c.to[1] -= UP_TIP;
    return { from: c.from, to: c.to, deg: W > Ht ? 38 : 62 };
  },
  turn: (yaw) => (hand.look(yaw), (me.yaw = yaw)),
  body: (dt, speed) => (now.man?.put(me.x, groundAt(me.x, me.z), me.z, me.heading), now.man?.step(dt, speed)),
  told: (on) => {
    hand.release();
    if (on) skate?.over();
    else wider(0);
    go.style.display = play.style.display = cheer.style.display = sign.style.display = "none";
    (me.ring = false), (sign.textContent = play.textContent = "");
  },
});
/** One step of everything: him by the thumb, the camera behind him, the ring. */
const atEnd = waiter();
function stride(dt: number, t: number) {
  const p = hand.push();
  if (lotTale.step(dt, p.much === 0 && !me.away && !now.part.catching.playing())) return;
  held.on = p.much > 0;
  held.bend = bent(held.bend, held.by, held.on ? Math.atan2(p.y, p.x) : null);
  if (held.on && !held.bend) held.by = Math.atan2(p.y, p.x);
  if (held.bend) [p.x, p.y] = [p.x * Math.cos(held.bend) - p.y * Math.sin(held.bend), p.x * Math.sin(held.bend) + p.y * Math.cos(held.bend)];
  const view = hand.view(dt);
  if (!q.has("yaw")) me.yaw = view.yaw;
  const want = hand.speed(dt, paceOf(p.much), p.much > 0 ? turnTo(me.heading, goes(p, me.eye)) : 0);
  const walkers: Post[] = now.part.walkers(t).map(([x, z]) => ({ name: "a walker", x, z, r: SOMEBODY }));
  // (They go round him: strollers.ts.)
  const all: Post[] = [...now.part.stood.map(([x, z]) => ({ name: "somebody", x, z, r: SOMEBODY })), ...walkers].filter((w) => !touching(w, me));
  const [kx, kz] = now.part.catching.kid();
  all.push({ name: "the kid", x: kx, z: kz, r: 0.9 });
  let went = 0;
  skate?.shows(!me.away && !now.part.catching.playing(), me, me.speed);
  if (skate?.on) went = skate.step(me, dt, p.much > 0 ? goes(p, me.eye) : null, p.much, { step: (x, z, dx, dz, keep) => walk(x, z, dx, dz, all, keep, FIELD_GROUND), y: groundAt }, [...FIELD_GROUND.posts, ...all]);
  else if (want > 0.05 && dt > 0) {
    const way = p.much > 0 ? goes(p, me.eye) : me.heading;
    me.heading = turned(me.heading, way, want, dt);
  }
  if (!skate?.on) [me.x, me.z, went] = press(round, me.x, me.z, me.heading, want, dt, (x, z, dx, dz, keep) => walk(x, z, dx, dz, all, keep, FIELD_GROUND));
  me.speed = went;
  now.rig?.(t, dt);
  careers = nextAt("lot", now.scene, me.x, me.z, t, sign.style.display === "block" && sign.style.visibility !== "hidden");
  sign.style.visibility = careers ? "hidden" : "";
  second(go, careers, "Five on five, not kept");
  // (His body: in the town it is Coral Street's man.)
  const bod = (town.on ? (town.you?.() as unknown as You | undefined) : (now.man as You | null))?.body?.() as unknown as { ath?: Athlete } | undefined;
  const says2 = now.part.catching.tick(me, t, bod?.ath ?? null) ?? "";
  if (cheer.textContent !== says2) (cheer.textContent = says2), (cheer.style.display = says2 ? "block" : "none");
  const offer = now.part.catching.offers(me) ?? "";
  if (play.textContent !== offer) (play.textContent = offer), (play.style.display = offer ? "block" : "none");
  const y = groundAt(me.x, me.z);
  if (skate?.on && now.man) skate.draw(now.man, now.scene, me, y, dt);
  else if (now.man) (now.man.put(me.x, y, me.z, me.heading), now.man.step(dt, went), skate?.walks(now.man, now.scene, dt));
  him(me.x, y, me.z);
  ghostAt(me.x, y, me.z);
  const wants = backOf(me.x, me.z, me.yaw, SEAT);
  me.back = dt ? follows(me.back, wants, dt, !!skate?.on) : wants;
  const ride = skate?.sees(dt);
  const c = camOf(me.x, y, me.z, me.yaw, view.pitch, me.back + (ride?.back ?? 0), SEAT);
  if (ride) {
    c.from[1] -= ride.down;
    wider(ride.wide);
  }
  me.eye = c.seen;
  if (Ht > W) c.to[1] -= UP_TIP;
  // While he plays the camera comes a step nearer and lower, over his throwing shoulder, and eases back after.
  shoulder = dt ? shoulder + ((now.part.catching.playing() ? 1 : 0) - shoulder) * Math.min(1, dt * 3.5) : shoulder;
  const k = shoulder * shoulder * (3 - 2 * shoulder);
  const mixed = (a: readonly number[], b: readonly number[]) => a.map((v, i) => v + (b[i]! - v) * k) as [number, number, number];
  now.cam.position.set(...mixed(c.from, [me.x + 2.8, y + 7.6, me.z + 10.5]));
  now.cam.lookAt(...mixed(c.to, [me.x + 0.6, y + 3.6 - (Ht > W ? 6 : 0), me.z - 20]));
  // (Not while he plays catch: the words would be in the way of the ball.)
  if (now.part.catching.playing()) chat.hush();
  else chat.step(t, "field", now.night, { x: me.x, y, z: me.z }, now.cam);
  // (Over only once Coral Street stands: town.ts waiter.)
  // (A start here: Coral Street is put up behind play. One who comes near its end and finds it not there asks again.)
  if (town.on && me.z > MEET.field.out - 10 && town.there.coral?.() === false) town.behind?.();
  if (town.on) {
    const open = town.there.coral?.() !== false, way = { axis: "z" as const, at: MEET.field.out, side: 1 as const };
    gate("field-coral", now.scene, () => { const [from, to] = gateAcross((x, z) => free(x, z, [], FIELD_GROUND), way); return { ...way, from, to }; }, open, now.night, dt, me, r);
    town.hurry = !open && me.z > MEET.field.out - 14 && Math.cos(me.heading) > 0.3;
  }
  const shut = town.on && me.z > MEET.field.out - 1 ? atEnd(town.there.coral?.() !== false, performance.now()) : "over";
  if (town.on && leaves("field", me.z)) {
    if (shut !== "over") (me.z = MEET.field.out), waited(round);
    else return void ((sign.textContent = ""), (sign.style.display = "none"), town.cross("coral", me.x, held.on ? held.by : null));
  }
  const at = atGate(me.x, me.z);
  if (at !== me.ring) (me.ring = at), (go.style.display = at ? "block" : "none");
  // (The gate's sign is its handle too, as at the other doors.)
  const asks = at ? "THE LOT" : lotTale.sign() ? lotTale.sign() : town.on ? saysWay("field", me.x, me.z, me.heading, () => town.there.coral?.() !== false, shut === "long") : "";
  if (sign.textContent !== asks) {
    (sign.textContent = asks), (sign.style.display = asks ? "block" : "none");
    // (The way on is said for three seconds; the gate's words stay while he is at it.)
    if (asks && !at) setTimeout(() => sign.textContent === asks && (sign.style.display = "none"), 3000);
  }
  sign.style.pointerEvents = at ? "auto" : "none";
  // Walking at it: in. (Out again with the thumb still held, not until he has let it go once.)
  if (p.much === 0) me.barred = false;
  // (Short steps at it add up: a lifted thumb lets the count run down slowly, it does not start again.)
  const going = !me.barred && goesInLot(me.x, me.z, me.heading, p.much > 0);
  me.knock = going ? me.knock + dt : Math.max(0, me.knock - dt * 0.15);
  // (Where his career's game is, walking in starts nothing: the two buttons say which is which.)
  if (going && me.knock >= 0.12 && !careers) void enter();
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
  if (me.away || (town.on && town.at !== "field")) return void (chat.hush(), (last = 0), (was = clock()), (play.textContent = cheer.textContent = ""), (play.style.display = cheer.style.display = "none"));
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
  town.lot = () => (now ? { street: 3, scene: now.scene, ground: (x, z) => groundAt(x, z), gate: !busy && me.ring ? "lot" : "" } : null);
  town.redraw = () => now?.draw();
  town.field = {
    async build(rest) {
      now = await stand(town.night ?? q.get("hour") === "night", rest);
      await rest();
      await shadersOf(r, town.picture?.target ?? null, now.scene, now.cam, now.scene, !now.night);
      await new Promise((ok) => requestAnimationFrame(ok));
      seen();
    },
    // (On a start here, behind the cover: him in his place, and every shader he and the street now want asked for at once. Made at the
    // first picture seen instead, one after another, they held it half a second and more.)
    async warm() {
      if (!now) return;
      stride(0, clock());
      await shadersOf(r, town.picture?.target ?? null, now.scene, now.cam, now.scene, !now.night);
    },
    // (Let go of here too: held in `now`, all its shapes stayed until the next one was built.)
    gone: () => (lotTale.gone(), now?.gone(), (now = null as never)),
    aside: () => now?.aside(),
    back: () => seen(),
  };
  /** Drawn whole before anybody sees it, as Hoops Street: what a first picture costs is paid here. (hoops.ts draws Coral Street again after it.) */
  const seen = () => {
    const c = camOf(0, 0, MEET.field.into, Math.PI, 0, CAM.back, SEAT), culled: THREE.Object3D[] = [];
    now.part.tick(clock());
    now.cam.position.set(...c.from);
    now.cam.lookAt(...c.to);
    now.scene.traverse((o) => (o.frustumCulled ? void ((o.frustumCulled = false), culled.push(o)) : undefined));
    now.draw();
    for (const o of culled) o.frustumCulled = true;
  };
  town.come.field = (x, push2) => {
    skate?.over();
    fits();
    if (Number.isFinite(x)) {
      const [ax, az] = putAt(across(x), MEET.field.into, now.part.stood.map(([x, z]) => ({ name: "somebody", x, z, r: SOMEBODY })), (a, b, more) => free(a, b, more, FIELD_GROUND));
      Object.assign(me, { x: ax, z: az, heading: Math.PI, yaw: Math.PI, back: CAM.back, ring: false });
    }
    hand.look(Math.PI);
    held.bend = push2 === null ? 0 : turnTo(push2, Math.PI / 2);
    held.by = push2 ?? 0;
    town.you?.()?.into(now.scene);
    was = clock();
    Object.assign(window, { WALK: me });
    void lotTale.look();
  };
} else {
  void lotTale.look();
  now.part.tick(was);
  stride(0, was);
  for (let i = 0; i < 40; i++) now.man?.step(1 / 60, 0);
  now.draw();
}

addEventListener("resize", () => {
  if (town.on || q.has("w") || innerWidth < 50) return;
  [W, Ht] = [innerWidth, innerHeight];
  now.frame();
});

// Through the gate: the street goes dark and stands still, the real game opens over it; leaving it, he stands in the ring again.
let busy = false;
async function enter() {
  me.knock = 0;
  if (busy) return;
  busy = true;
  dim.style.opacity = "1";
  go.style.display = sign.style.display = "none";
  try {
    // (He stands where he went in while the game is fetched: a held thumb walks him no further.)
    me.away = true;
    hand.release();
    const { openLot } = await import("./football-door");
    within(true);
    openLot(now.night, () => {
      Object.assign(me, { ...LOT_OUT, away: false, ring: false, yaw: LOT_OUT.heading, eye: LOT_OUT.heading, back: CAM.back, speed: 0, barred: true });
      hand.look(LOT_OUT.heading);
      sign.textContent = "";
      within(false);
      busy = false;
      dim.style.opacity = "0";
    });
  } catch (e) {
    said.push("the gate: " + String((e as Error)?.stack ?? e).slice(0, 400));
    [busy, me.away, me.ring, me.barred, dim.style.opacity] = [false, false, false, true, "0"];
  }
}
go.onclick = () => void enter();
sign.onclick = () => me.ring && !careers && void enter();
hour.onclick = async () => {
  if (busy) return;
  busy = true;
  hour.textContent = "…";
  await new Promise((ok) => setTimeout(ok, 30));
  const old = now;
  now = await stand(!old.night);
  lotTale.gone();
  old.gone();
  void lotTale.look();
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
