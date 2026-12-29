// The City with friends, the test page (BB Players/CITY-FRIENDS.md): the town with a pretend wire. Nothing in the app loads it.
//   friends.html?hour=day&board=1&who=1&wire=ws://127.0.0.1:5399
import { myOutfit, keepOutfit } from "@/components/park/clothes/mine";
import type { Walking } from "@/lib/park/net/city-friends";

const q = new URLSearchParams(location.search);
const who = Number(q.get("who") ?? 1);
/** Each test phone in its own clothes, so that one can be told from another. */
const DRESS = [["#e2574c", "#f3e6cc"], ["#2f6fd0", "#ffffff"], ["#2c9c5a", "#101318"], ["#e3a72f", "#101318"]] as const;
keepOutfit({ ...myOutfit(), topA: DRESS[(who - 1) % 4]![0], topB: DRESS[(who - 1) % 4]![1], num: String(who * 11) });

await import("./town-page");
const { friendsIn } = await import("./friends-town");

/** The pretend wire of friends-run: a little relay on this PC. */
async function pretend(): Promise<() => Walking | undefined> {
  const ws = new WebSocket(q.get("wire") ?? "ws://127.0.0.1:5399");
  await new Promise((ok, no) => ((ws.onopen = ok), (ws.onerror = no)));
  const ears = new Map<string, (m: unknown) => void>();
  ws.onmessage = (e) => {
    const { c, m } = JSON.parse(String(e.data)) as { c: string; m: unknown };
    ears.get(c)?.(m);
  };
  const is: Walking = {
    code: "TEST",
    w: who === 1 ? 1 : 2,
    here: [who === 1 ? 2 : 1],
    wire: {
      join: (channel, hear) => void (ears.set(channel, hear), ws.send(JSON.stringify({ join: channel }))),
      leave: (channel) => void ears.delete(channel),
      send: (channel, m) => ws.readyState === 1 && ws.send(JSON.stringify({ c: channel, m })),
    },
  };
  return () => is;
}
/** ?real=1: the real rooms over the real service, on test channels. `make=1` makes a code; `code=ABCDE` joins one. */
async function real(): Promise<() => Walking | undefined> {
  const [{ supabaseWire }, { testWire, walkingFrom }, { ParkRoom, CITY_ROOM, newCode }] = await Promise.all([import("@/lib/park/net/supabase-wire"), import("@/lib/park/net/city-friends"), import("@/lib/park/net/room")]);
  const wire = testWire(supabaseWire()), id = `test${who}-${Math.floor(Math.random() * 1e6)}`;
  const room = new ParkRoom({ wire, code: q.get("code") ?? newCode(), me: { id, name: `Test ${who}` }, make: q.has("make"), foe: CITY_ROOM });
  Object.assign(window, { ROOM: room });
  window.setInterval(() => room.tick(performance.now()), 250);
  window.addEventListener("pagehide", () => room.close());
  return () => walkingFrom(room.state(), id, wire);
}
const told = await (q.has("real") ? real() : pretend());
const LOG = { at: [] as unknown[] };
let logged = 0;
await friendsIn(told, (what) => {
  const now = performance.now();
  if (now - logged > 100) (logged = now), LOG.at.push({ t: Date.now(), ...(what as object) });
});
Object.assign(window, { FRIENDS: { LOG } });
document.title = "friends";
