// The City with friends, the town's side (BB Players/CITY-FRIENDS.md, step 1): says where this player is and draws whoever else is on the
// same wire: walking, standing, on their board. Loaded only when somebody is in a friends room (town-page.ts), or by the test page (friends.ts).
import { cleanThem, legsChannel, type Walking } from "@/lib/park/net/city-friends";
import { taken } from "./friends-take";
import { LegPhone, type Truth } from "./legs";
import { makeBoard, type Board } from "./board";
import { BoardBody, LASTS } from "./board-body";
import { cityYou } from "./city-you";
import { he } from "./notice";
import { you as manOf } from "./street-you";
import { town } from "./town";
import { groundY } from "./walk-map";
import { turned } from "./you-walk";

/** Feet to a metre: the town is drawn in feet, a leg says metres. */
const FT = 3.281;
/** Not heard this long (ms): their app is put away or the net is gone. They are not drawn until they are heard again. */
const QUIET = 8000;

type Ground = { scene: import("three").Scene; y: (x: number, z: number) => number };
type Friend = { root: { visible: boolean }; draw(at: Ground, dt: number, x: number, z: number, speed: number, turn: number, board: boolean): void; gone(): void; x: number; z: number; turn: number; speed: number; heard: number };

async function make(them: NonNullable<ReturnType<typeof cleanThem>>["you"]): Promise<Friend> {
  const trash: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(o: T): T => (trash.push(o), o);
  const man = await manOf(!!town.night, keep as never, them);
  const athlete = (man.body!() as unknown as { ath: ConstructorParameters<typeof BoardBody>[0] }).ath;
  let deck: Board | null = null, his: BoardBody | null = null, since = 0;
  const f: Friend = {
    root: man.root,
    x: 0, z: 0, turn: 0, speed: 0, heard: performance.now(),
    draw(at, dt, x, z, speed, turn, on) {
      // (A street built again takes what stood in it along: put back.)
      if (man.root.parent !== at.scene) at.scene.add(man.root, man.dark);
      man.put(x, at.y(x, z), z, turn);
      man.dark.visible = man.root.visible;
      man.step(dt, on ? 0 : speed);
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
      if (on) his.step(dt, { state: since < LASTS.on ? "on" : "stand", t: since < LASTS.on ? since : since - LASTS.on, speed, lean: 0, touch: false, foot: 0, ground });
      else his.step(dt, { state: "off", t: 0, speed, lean: 0, touch: false, foot: 0 });
    },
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
  const me = { x: 0, z: 0, turn: 0, set: false };
  // Where this player is: taken from what the street puts him at.
  const own = town.you!()!;
  const put = own.put.bind(own);
  own.put = (x, y, z, turn) => (town.at !== "field" && !document.documentElement.dataset["within"] && Object.assign(me, { x, z, turn, set: true }), put(x, y, z, turn));

  let room: { is: Walking; phone: LegPhone } | null = null;
  const friends = new Map<number, Friend | null>();
  const drop = (w: number) => {
    friends.get(w)?.gone();
    friends.delete(w);
    room?.phone.seen.delete(w);
  };
  // (`need`: this phone has not got the other yet, so they are to say who they are again: after a game the town here is new.)
  const hello = () => room?.is.wire.send(`who-${room.is.code}`, { w: room.is.w, you: mine, need: told()?.here.some((w) => !friends.has(w)) ?? false });
  const join = (is: Walking) => {
    const phone = new LegPhone(is.w, is.wire, legsChannel(is.code), performance.timeOrigin, () => performance.now());
    room = { is, phone };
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
        (f) => (room?.is.code === is.code && friends.has(them.w) ? friends.set(them.w, f) : f.gone()),
        () => friends.delete(them.w),
      );
    });
  };
  const leave = () => {
    if (!room) return;
    for (const w of [...friends.keys()]) drop(w);
    room.is.wire.leave(`who-${room.is.code}`);
    room.is.wire.leave(room.phone.channel);
    room = null;
  };

  let last = performance.now(), was = { x: 0, z: 0 }, way = 0, speed = 0, said = 0, gate = "", part: string = town.at;
  const loop = () => {
    requestAnimationFrame(loop);
    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const is = told();
    if (room && (!is || is.code !== room.is.code || is.w !== room.is.w)) leave();
    if (is && !room) join(is);
    taken.n = friends.size;
    if (!room || !is || !me.set || dt <= 0) return;
    for (const w of [...friends.keys()]) if (!is.here.includes(w)) drop(w);
    // (Said again every two seconds while somebody in the room has not been heard from: a first word can be lost.)
    if (is.here.some((w) => !friends.has(w)) && now - said > 2000) (said = now), hello();
    const court = town.at === "hoops" ? town.court : undefined;
    const g = court?.gate() ?? "";
    if (g !== gate) is.atGate?.((gate = g));
    const scene = town.at === "coral" ? town.scene : court?.scene();
    const at: Ground | null = scene ? { scene, y: court ? court.ground : (x) => groundY(x) } : null;
    const away = !at || !!document.documentElement.dataset["within"];
    // (Into the other street is not a run across town.)
    if (town.at !== part) (part = town.at), (was = { x: me.x, z: me.z }), (speed = 0);
    const [dx, dz] = [me.x - was.x, me.z - was.z];
    const step = Math.hypot(dx, dz);
    speed += (Math.min(40, step / dt) - speed) * Math.min(1, dt * 12);
    if (step > 0.01) way = Math.atan2(dz, dx);
    was = { x: me.x, z: me.z };
    // (A man's turn is from +z toward +x; a leg's way is from +x toward +z. Off the street he is "through a door": not drawn.)
    const truth: Truth = { x: me.x / FT, z: me.z / FT, h: way, p: away ? 0 : speed / FT, door: away ? 0 : -1, face: Math.PI / 2 - me.turn, board: !away && he.board, other: town.at === "hoops" };
    const { phone } = room;
    phone.walk(now, dt);
    phone.say(now, truth);
    for (const [w, s] of phone.seen) {
      const f = friends.get(w);
      if (!f) continue;
      const heard = s.leg.t !== (f as Friend & { t?: number }).t;
      if (heard) (f.heard = now), ((f as Friend & { t?: number }).t = s.leg.t);
      f.root.visible = !away && (s.leg.d ?? -1) < 0 && !!s.leg.q === (town.at === "hoops") && now - f.heard < QUIET;
      const [x, z] = [s.x * FT, s.z * FT];
      const moved = Math.hypot(x - f.x, z - f.z);
      f.speed += (Math.min(40, moved / dt) - f.speed) * Math.min(1, dt * 10);
      const moving = f.speed > 0.6;
      const want = moving && moved > 1e-4 ? Math.atan2(x - f.x, z - f.z) : Math.PI / 2 - ((s.leg.f ?? s.leg.h) / 256) * 2 * Math.PI;
      f.turn = turned(f.turn, want, f.speed, dt);
      [f.x, f.z] = [x, z];
      if (at) f.draw(at, dt, x, z, moving ? f.speed : 0, f.turn, !!s.leg.b && f.root.visible);
    }
    log?.({ me: [me.x, me.z], on: he.board, see: [...friends].flatMap(([w, f]) => (f ? [[w, f.x, f.z]] : [])) });
  };
  requestAnimationFrame(loop);
  return { friends };
}
