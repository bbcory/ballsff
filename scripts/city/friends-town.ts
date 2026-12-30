// The City with friends, the town's side (BB Players/CITY-FRIENDS.md, step 1): says where this player is and draws whoever else is on the
// same wire: walking, standing, on their board. Loaded only when somebody is in a friends room (town-page.ts), or by the test page (friends.ts).
import { cleanSay, cleanThem, legsChannel, SAY_EVERY, SAYS, sayChannel, type Walking } from "@/lib/park/net/city-friends";
import { taken } from "./near-far";
import { Mesh, Vector3, type Camera, type Object3D } from "three";
import { hello as greet } from "./gait";
import { Speech } from "./speech";
import { BI } from "@/components/rebuild/athlete/athlete";
import { LegPhone, type Truth } from "./legs";
import { makeBoard, type Board } from "./board";
import { BoardBody, LASTS } from "./board-body";
import { cityYou } from "./city-you";
import { he, pals } from "./notice";
import { you as manOf } from "./street-you";
import { town, type Spot } from "./town";
import { groundY } from "./walk-map";
import { turned } from "./you-walk";

/** Feet to a metre: the town is drawn in feet, a leg says metres. */
const FT = 3.281;
/** A wave takes this long (seconds), and a line stays this long (ms). */
const WAVES = 1.8, STAYS = 3200;
/** (The camera of the street he is on, taken from whatever of his is drawn: no street has to hand it over.) */
function watched(root: Object3D, seen: (c: Camera) => void) {
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const was = o.onBeforeRender;
    o.onBeforeRender = function (this: Mesh, ...a: Parameters<Mesh["onBeforeRender"]>) {
      was.apply(this, a);
      seen(a[2]);
    };
  });
}

/** Not heard this long (ms): their app is put away or the net is gone. They are not drawn until they are heard again. */
const QUIET = 8000;

type Ground = { scene: import("three").Scene; y: (x: number, z: number) => number };
type Friend = { root: { visible: boolean }; /** (For the checks: how high their hips are over where they are put, feet.) */ hips(): number; draw(at: Ground, dt: number, x: number, z: number, speed: number, turn: number, board: boolean): void; wave(): void; gone(): void; x: number; z: number; turn: number; speed: number; heard: number };

async function make(them: NonNullable<ReturnType<typeof cleanThem>>["you"]): Promise<Friend> {
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(o: T): T => (trash.push(o), o);
  const man = await manOf(!!town.night, keep as never, them);
  const athlete = (man.body!() as unknown as { ath: ConstructorParameters<typeof BoardBody>[0] }).ath;
  let deck: Board | null = null, his: BoardBody | null = null, waving = WAVES, since = 0, doing: "glide" | "stand" = "stand", for_ = 0;
  const f: Friend = {
    root: man.root,
    hips: () => athlete.bones[BI.hips]!.getWorldPosition(new Vector3()).y - man.root.position.y,
    x: 0, z: 0, turn: 0, speed: 0, heard: performance.now(),
    draw(at, dt, x, z, speed, turn, on) {
      // (A street built again takes what stood in it along: put back.)
      if (man.root.parent !== at.scene) at.scene.add(man.root, man.dark);
      man.put(x, at.y(x, z), z, turn);
      man.dark.visible = man.root.visible;
      man.step(dt, on ? 0 : speed);
      // (His right arm: the board is in his left.)
      if (!on && (waving += dt) < WAVES) greet(athlete, 1, waving / WAVES, "wave");
      if (on && !his) {
        deck = makeBoard(keep as never);
        his = new BoardBody(athlete, deck);
      }
      if (!deck || !his) return;
      if (deck.root.parent !== at.scene) at.scene.add(deck.root);
      deck.root.visible = on && man.root.visible;
      // (He gets on first, as anybody does: the board's moves start from there, a second of it, and each state counts its own seconds.)
      since = on ? since + dt : 0;
      const ground = (ax: number, az: number) => at.y(ax, az);
      // (Moving, both feet are on the board: standing's foot stays on the street, and on a board that rolls on it dragged him down to the ground.)
      const now = speed > (doing === "glide" ? 1 : 2) ? "glide" : "stand";
      for_ = now === doing && since >= LASTS.on ? for_ + dt : 0;
      doing = now;
      if (on) his.step(dt, since < LASTS.on ? { state: "on", t: since, speed, lean: 0, touch: false, foot: 0, ground } : { state: doing, t: for_, speed, lean: 0, touch: false, foot: 0, ground });
      else his.step(dt, { state: "off", t: 0, speed, lean: 0, touch: false, foot: 0 });
    },
    wave: () => void (waving = 0),
    gone() {
      for (const o of [man.root, man.dark, ...(deck ? [deck.root] : [])]) o.removeFromParent();
      for (const t of trash.splice(0)) t.dispose();
    },
  };
  return f;
}

/** Runs for as long as the page does; does nothing while `told` gives nothing. */
export async function friendsIn(told: () => Walking | undefined, log?: (what: unknown) => void) {
  const mine = await cityYou();
  const me = { x: 0, y: 0, z: 0, turn: 0, set: false };
  // Where this player is: taken from what the street puts him at.
  const own = town.you!()!;
  const put = own.put.bind(own);
  own.put = (x, y, z, turn) => (!document.documentElement.dataset["within"] && Object.assign(me, { x, z, turn, y, set: true }), put(x, y, z, turn));
  // His own wave, on top of whatever his legs do.
  const step = own.step.bind(own);
  let mineWaving = WAVES;
  own.step = (dt, speed) => {
    step(dt, speed);
    const athlete = (own.hands?.() as unknown as { ath?: Parameters<typeof greet>[0] } | undefined)?.ath;
    if (athlete && !he.board && (mineWaving += dt) < WAVES) greet(athlete, 1, mineWaving / WAVES, "wave");
  };

  // Lines over heads, as everybody else's in the City (speech.ts). Number 0 here is this player.
  let camera: Camera | null = null;
  const lines = new Map<number, { bubble: Speech; until: number }>();
  const speaks = (who: number, name: string, n: number) => {
    const line = SAYS[n];
    if (!line) return;
    const l = lines.get(who) ?? { bubble: new Speech(() => undefined), until: 0 };
    lines.set(who, l);
    l.bubble.say(`friend-${who}`, name.toUpperCase(), line);
    l.until = performance.now() + STAYS;
  };
  const hush = (who: number) => (lines.get(who)?.bubble.hide(), lines.delete(who));
  const v = new Vector3();
  const onScreen = (x: number, y: number, z: number): [number, number] | null => {
    if (!camera) return null;
    v.set(x, y, z).project(camera);
    return v.z > 1 || v.z < -1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1 ? null : [(v.x * 0.5 + 0.5) * window.innerWidth, (0.5 - v.y * 0.5) * window.innerHeight];
  };
  const place = (who: number, x: number, y: number, z: number, shown: boolean, now: number) => {
    const l = lines.get(who);
    if (!l) return;
    if (now > l.until) return void hush(who);
    const mouth = shown ? onScreen(x, y + 5.2, z) : null;
    if (!mouth) return l.bubble.hide();
    const head = onScreen(x, y + 6.4, z)?.[1] ?? mouth[1] - 30;
    l.bubble.at(mouth, head, onScreen(x, y + 9.7, z)?.[1] ?? 0, []);
  };

  let room: { is: Walking; phone: LegPhone } | null = null;
  const friends = new Map<number, Friend | null>();
  const drop = (w: number) => {
    friends.get(w)?.gone();
    friends.delete(w);
    room?.phone.seen.delete(w);
    hush(w);
  };
  // (`need`: this phone has not got the other yet, so they are to say who they are again: after a game the town here is new.)
  const hello = () => room?.is.wire.send(`who-${room.is.code}`, { w: room.is.w, you: mine, need: told()?.here.some((w) => !friends.has(w)) ?? false });
  const join = (is: Walking) => {
    const phone = new LegPhone(is.w, is.wire, legsChannel(is.code), performance.timeOrigin, () => performance.now());
    room = { is, phone };
    // (A town built again, after a game, doesn't say the last thing over.)
    saidK = is.say?.k ?? 0;
    is.wire.join(sayChannel(is.code), (said) => {
      const s = cleanSay(said), now = performance.now();
      const t = told();
      // (No faster from them than the button allows; nothing from somebody hidden or not in the room.)
      if (!s || !t || !t.here.includes(s.w) || t.hidden.includes(s.w) || now - (spokeAt.get(s.w) ?? -1e9) < SAY_EVERY * 0.8) return;
      spokeAt.set(s.w, now);
      friends.get(s.w)?.wave();
      speaks(s.w, t.names[s.w] ?? "Friend", s.n);
    });
    is.wire.join(`who-${is.code}`, (said) => {
      const them = cleanThem(said);
      if (!them || them.w === is.w) return;
      const asked = (said as { need?: unknown }).need === true;
      const known = friends.has(them.w);
      if (!known) friends.set(them.w, null);
      if (asked) hello();
      if (known) return;
      void make(them.you).then(
        // (Left again while they were being made: let go of them.)
        (f) => (room?.is.code === is.code && friends.has(them.w) ? (watched(f.root as Object3D, (c) => (camera = c)), friends.set(them.w, f)) : f.gone()),
        () => friends.delete(them.w),
      );
    });
  };
  const leave = () => {
    if (!room) return;
    for (const w of [...friends.keys()]) drop(w);
    room.is.wire.leave(`who-${room.is.code}`);
    room.is.wire.leave(sayChannel(room.is.code));
    hush(0);
    room.is.wire.leave(room.phone.channel);
    room = null;
    pals.length = 0;
  };

  // (This town is put away, for a game or for good: off the line at once. The line lives on in the app's page, and a listener left on it
  // from here would keep the next town from ever hearing them.)
  let dead = false;
  window.addEventListener("pagehide", () => ((dead = true), leave()));
  const spokeAt = new Map<number, number>();
  let mine0: Object3D | null = null, saidK = 0;
  let last = performance.now(), was = { x: 0, z: 0 }, way = 0, speed = 0, said = 0, gate = "", part = 0;
  const loop = () => {
    if (dead) return;
    requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const is = told();
    if (room && (!is || is.code !== room.is.code || is.w !== room.is.w)) leave();
    if (is && !room) join(is);
    taken.n = friends.size;
    pals.length = 0;
    if (!room || !is || !me.set || dt <= 0) return;
    for (const w of [...friends.keys()]) if (!is.here.includes(w)) drop(w);
    if (is.say && is.say.k !== saidK) {
      saidK = is.say.k;
      is.wire.send(sayChannel(is.code), { w: is.w, n: is.say.n });
      mineWaving = 0;
      speaks(0, "You", is.say.n);
    }
    // (Said again every two seconds while somebody in the room has not been heard from: a first word can be lost.)
    if (is.here.some((w) => !friends.has(w)) && now - said > 2000) (said = now), hello();
    const spot: Spot | null | undefined = town.at === "hoops" ? town.court?.() : town.at === "field" ? town.lot?.() : null;
    const g = spot?.gate ?? "";
    if (g !== gate) is.atGate?.((gate = g));
    const street = spot?.street ?? 0;
    const at: Ground | null = spot ? { scene: spot.scene, y: spot.ground } : town.at === "coral" && town.scene ? { scene: town.scene, y: (x) => groundY(x) } : null;
    const away = !at || !!document.documentElement.dataset["within"];
    // (Into the other street is not a run across town.)
    if (street !== part) (part = street), (was = { x: me.x, z: me.z }), (speed = 0);
    const [dx, dz] = [me.x - was.x, me.z - was.z];
    const step = Math.hypot(dx, dz);
    speed += (Math.min(40, step / dt) - speed) * Math.min(1, dt * 12);
    if (step > 0.01) way = Math.atan2(dz, dx);
    was = { x: me.x, z: me.z };
    // (A man's turn is from +z toward +x; a leg's way is from +x toward +z. Off the street he is "through a door": not drawn.)
    const truth: Truth = { x: me.x / FT, z: me.z / FT, h: way, p: away ? 0 : speed / FT, door: away ? 0 : -1, face: Math.PI / 2 - me.turn, board: !away && he.board, street };
    const { phone } = room;
    phone.walk(now, dt);
    phone.say(now, truth);
    for (const [w, s] of phone.seen) {
      const f = friends.get(w);
      if (!f) continue;
      const heard = s.leg.t !== (f as Friend & { t?: number }).t;
      if (heard) (f.heard = now), ((f as Friend & { t?: number }).t = s.leg.t);
      const hidden = is.hidden.includes(w);
      if (hidden) hush(w);
      f.root.visible = !hidden && !away && (s.leg.d ?? -1) < 0 && (s.leg.q ?? 0) === street && now - f.heard < QUIET;
      const [x, z] = [s.x * FT, s.z * FT];
      // (First seen: they are there, not come running from the corner of the map.)
      if (!f.x && !f.z) [f.x, f.z] = [x, z];
      const moved = Math.hypot(x - f.x, z - f.z);
      f.speed += (Math.min(40, moved / dt) - f.speed) * Math.min(1, dt * 10);
      const moving = f.speed > 0.6;
      const want = moving && moved > 1e-4 ? Math.atan2(x - f.x, z - f.z) : Math.PI / 2 - ((s.leg.f ?? s.leg.h) / 256) * 2 * Math.PI;
      f.turn = turned(f.turn, want, f.speed, dt);
      [f.x, f.z] = [x, z];
      // (Both of them come in on the same spot: somebody standing inside the player is drawn a step to one side, or is not seen at all.)
      const aside = !moving && speed < 0.6 && Math.hypot(x - me.x, z - me.z) < 1.5 ? 2.2 : 0;
      if (at) f.draw(at, dt, x + aside, z, moving ? f.speed : 0, f.turn, !!s.leg.b && f.root.visible);
      // (The people who walk go round him too: strollers.ts.)
      if (f.root.visible) pals.push({ x: x + aside, z, r: 1.4, vx: moving ? Math.sin(f.turn) * f.speed : 0, vz: moving ? Math.cos(f.turn) * f.speed : 0 });
      if (at) place(w, x + aside, at.y(x, z), z, f.root.visible, now);
    }
    place(0, me.x, me.y, me.z, !away, now);
    log?.({ me: [me.x, me.z], on: he.board, gave: taken.gave, see: [...friends].flatMap(([w, f]) => (f ? [[w, f.x, f.z]] : [])), low: [...friends].flatMap(([, f]) => (f?.root.visible ? [[Math.round(f.speed), Math.round(f.hips() * 100) / 100]] : [])) });
  };
  requestAnimationFrame(loop);
  return { friends };
}
