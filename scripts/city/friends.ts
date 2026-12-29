// The City with friends, the bare test (BB Players/CITY-FRIENDS.md). A test page only; nothing in the app loads it.
//   friends.html?hour=day&board=1&who=1&wire=ws://127.0.0.1:5399
// The town as it is, and whoever else is on the same wire drawn in it: walking, standing, on their board.
import { myOutfit, keepOutfit } from "@/components/park/clothes/mine";
import { LegPhone, type Truth } from "./legs";
import type { Wire } from "../../src/lib/park/net/types";

const q = new URLSearchParams(location.search);
const who = Number(q.get("who") ?? 1);
/** Each test phone in its own clothes and size, so that one can be told from another. */
const DRESS = [["#e2574c", "#f3e6cc"], ["#2f6fd0", "#ffffff"], ["#2c9c5a", "#101318"], ["#e3a72f", "#101318"]] as const;
keepOutfit({ ...myOutfit(), topA: DRESS[(who - 1) % 4]![0], topB: DRESS[(who - 1) % 4]![1], num: String(who * 11) });
const mine = () => ({ ht: 72 + who * 3, wt: 190 + who * 10, num: String(who * 11), wear: myOutfit() });

await import("./town-page");
const [{ town }, { he }, { groundY }, street, board, body, { turned }] = await Promise.all([
  import("./town"),
  import("./notice"),
  import("./walk-map"),
  import("./street-you"),
  import("./board"),
  import("./board-body"),
  import("./you-walk"),
]);

/** Feet to a metre: the town is drawn in feet, a leg says metres. */
const FT = 3.281;
const ws = new WebSocket(q.get("wire") ?? "ws://127.0.0.1:5399");
await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));
const ears = new Map<string, (m: unknown) => void>();
const wire: Wire = {
  join: (channel, hear) => void (ears.set(channel, hear), ws.send(JSON.stringify({ join: channel }))),
  send: (channel, m) => ws.readyState === 1 && ws.send(JSON.stringify({ c: channel, m })),
} as Wire;
ws.onmessage = (e) => {
  const { c, m } = JSON.parse(String(e.data)) as { c: string; m: unknown };
  ears.get(c)?.(m);
};
const phone = new LegPhone(who, wire, "city-TEST-coral", 0, () => performance.now());

// Who the others are: said on coming in, and again whenever somebody new says so.
type Friend = { put(x: number, z: number, turn: number): void; step(dt: number, speed: number, on: boolean, now: number): void; x: number; z: number; turn: number; speed: number };
const friends = new Map<number, Friend | null>();
const hello = () => wire.send("city-TEST-who", { w: who, you: mine() });
wire.join("city-TEST-who", (m) => {
  const { w, you } = m as { w: number; you: ReturnType<typeof mine> };
  if (w === who || friends.has(w)) return;
  friends.set(w, null);
  void make(w, you);
  hello();
});
async function make(w: number, as: ReturnType<typeof mine>) {
  const t0 = performance.now();
  const man = await street.you(!!town.night, (o) => o, as);
  town.scene!.add(man.root, man.dark);
  const athlete = (man.body!() as unknown as { ath: ConstructorParameters<typeof body.BoardBody>[0] }).ath;
  let his: InstanceType<typeof body.BoardBody> | null = null;
  let deck: ReturnType<typeof board.makeBoard> | null = null;
  let since = 0;
  const f: Friend = {
    x: 0, z: 0, turn: 0, speed: 0,
    put(x, z, turn) {
      man.put(x, groundY(x), z, turn);
    },
    step(dt, speed, on, now) {
      man.step(dt, on ? 0 : speed);
      if (on && !his) {
        deck = board.makeBoard((o) => o);
        town.scene!.add(deck.root);
        his = new body.BoardBody(athlete, deck);
      }
      if (deck) deck.root.visible = on;
      // (He gets on first, as anybody does: the board's moves start from there, a second of it, and each state counts its own seconds.)
      since = on ? since + dt : 0;
      if (on) his!.step(dt, { state: since < body.LASTS.on ? "on" : "stand", t: since < body.LASTS.on ? since : since - body.LASTS.on, speed, lean: 0, touch: false, foot: 0, ground: (x: number) => groundY(x) });
      else his?.step(dt, { state: "off", t: 0, speed, lean: 0, touch: false, foot: 0 });
    },
  };
  friends.set(w, f);
  LOG.made.push({ w, ms: Math.round(performance.now() - t0) });
}

// Where this phone's own man is: taken from what the street puts him at.
const own = town.you!()!;
const me = { x: 0, z: 0, turn: 0, set: false };
const put = own.put.bind(own);
own.put = (x, y, z, turn) => (Object.assign(me, { x, z, turn, set: true }), put(x, y, z, turn));

/** For the measuring: what this phone did and drew, ten times a second, on the wall clock. */
const LOG = { made: [] as { w: number; ms: number }[], at: [] as unknown[], work: 0, frames: 0 };
Object.assign(window, { FRIENDS: { LOG, phone, friends } });
let last = performance.now(), was = { x: 0, z: 0 }, way = 0, speed = 0, logged = 0;
const loop = () => {
  requestAnimationFrame(loop);
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!me.set || dt <= 0) return;
  const [dx, dz] = [me.x - was.x, me.z - was.z];
  const step = Math.hypot(dx, dz);
  speed += (Math.min(40, step / dt) - speed) * Math.min(1, dt * 12);
  if (step > 0.01) way = Math.atan2(dz, dx);
  was = { x: me.x, z: me.z };
  // (A man's turn is from +z toward +x; a leg's way is from +x toward +z.)
  const truth: Truth = { x: me.x / FT, z: me.z / FT, h: way, p: speed / FT, door: -1, face: Math.PI / 2 - me.turn, board: he.board };
  const t0 = performance.now();
  phone.walk(now, dt);
  phone.say(now, truth);
  for (const [w, s] of phone.seen) {
    const f = friends.get(w);
    if (!f) continue;
    const [x, z] = [s.x * FT, s.z * FT];
    const moved = Math.hypot(x - f.x, z - f.z);
    f.speed += (Math.min(40, moved / dt) - f.speed) * Math.min(1, dt * 10);
    const moving = f.speed > 0.6;
    const want = moving && moved > 1e-4 ? Math.atan2(x - f.x, z - f.z) : Math.PI / 2 - ((s.leg.f ?? s.leg.h) / 256) * 2 * Math.PI;
    f.turn = turned(f.turn, want, f.speed, dt);
    [f.x, f.z] = [x, z];
    f.put(x, z, f.turn);
    f.step(dt, moving ? f.speed : 0, !!s.leg.b, now);
  }
  LOG.work += performance.now() - t0;
  LOG.frames++;
  if (now - logged > 100) {
    logged = now;
    LOG.at.push({ t: Date.now(), me: [me.x, me.z], on: he.board, see: [...friends].flatMap(([w, f]) => (f ? [[w, f.x, f.z]] : [])) });
  }
};
requestAnimationFrame(loop);
hello();
document.title = "friends";
