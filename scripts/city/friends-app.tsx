// The City with a friend inside the app's own screen (TownScreen), for friends-app.ts. A test page: nothing in the app loads it.
//   on=1 testers=1 turn the switches on; admin=1 / tester=1 say who is looking.
import "@/styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { createRoot } from "react-dom/client";
import { TownScreen } from "@/components/park/town-screen";
import { CITY_FRIENDS, cleanGate, gateChannel, legsChannel, seatOf, testWire } from "@/lib/park/net/city-friends";
import { CITY_ROOM, ParkRoom } from "@/lib/park/net/room";
import { createClient } from "@supabase/supabase-js";
import type { Wire } from "@/lib/park/net/types";
import { myOutfit } from "@/components/park/clothes/mine";
import { LegPhone } from "./legs";

const q = new URLSearchParams(location.search);
CITY_FRIENDS.on = q.get("on") === "1";
CITY_FRIENDS.testers = q.get("testers") === "1";
// (Football's game asks the app's router where it is: a bare one of one page.)
const router = createRouter({ routeTree: createRootRoute({ component: () => <TownScreen onBack={() => undefined} /> }), history: createMemoryHistory() });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
  </QueryClientProvider>,
);

// (Each pretend friend needs a connection of its own: on a shared one the service holds only one seat in a room.)
const ownWire = (who: string): Wire & { close: () => void } => {
  const sb = createClient(import.meta.env["VITE_SUPABASE_URL"], import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"], { auth: { persistSession: false, autoRefreshToken: false, storageKey: who } });
  const open = new Map<string, { ch: ReturnType<typeof sb.channel>; ready: boolean }>();
  return {
    join(channel, hear) {
      if (open.has(channel)) return;
      const e = { ch: sb.channel(channel, { config: { broadcast: { self: false } } }), ready: false };
      open.set(channel, e);
      e.ch.on("broadcast", { event: "m" }, (m) => hear((m as { payload?: unknown }).payload)).subscribe((status) => (e.ready = status === "SUBSCRIBED"));
    },
    leave(channel) {
      const e = open.get(channel);
      if (e) void sb.removeChannel(e.ch);
      open.delete(channel);
    },
    send(channel, message) {
      const e = open.get(channel);
      if (e?.ready) void e.ch.send({ type: "broadcast", event: "m", payload: message });
    },
    up: (channel) => open.get(channel)?.ready === true,
    close: () => void sb.removeAllChannels(),
  };
};
// Simulated friends (run "four"): they join the real rooms on the test channels, stand round the player, say they are at the Cage's gate
// and answer a Go in. Only their pictures and thumbs are pretend.
(window as unknown as { SIM: (code: string, many: number) => void }).SIM = (code, many) => {
  // (Their numbers, so that each stands round the player and not round another of them.)
  const theirs = new Set(Array.from({ length: many }, (_, k) => seatOf(`sim-${k}-${code}`)));
  for (let k = 0; k < many; k++) {
    const wire = testWire(ownWire(`sim-${k}`)), id = `sim-${k}-${code}`, me = { id, name: `Sim ${k + 2}` }, w = seatOf(id);
    const room = new ParkRoom({ wire, code, me, make: false, foe: CITY_ROOM });
    const legs = new LegPhone(w, wire, legsChannel(code), 0, () => performance.now());
    let park: ParkRoom | null = null, last = performance.now(), said = 0;
    wire.join(`who-${code}`, () => undefined);
    wire.join(gateChannel(code), (m) => {
      const g = cleanGate(m);
      if (g?.y === "go" && !park) park = new ParkRoom({ wire: testWire(ownWire(`sim-${k}-park`)), code: g.park, me, make: false, foe: "night" });
    });
    setInterval(() => {
      const now = performance.now(), dt = Math.min(0.2, (now - last) / 1000);
      last = now;
      room.tick(now);
      park?.tick(now);
      const you = [...legs.seen].find(([n]) => !theirs.has(n))?.[1];
      legs.walk(now, dt);
      if (you) legs.say(now, { x: you.x + (k - 1) * 1.3, z: you.z - 2.2, h: 0, p: 0, door: -1, face: Math.PI / 2, board: false, street: you.leg.q ?? 0 });
      if (now - said > 1000) {
        said = now;
        wire.send(`who-${code}`, { w, you: { ht: 74 + k * 2, wt: 200, num: String(11 + k), wear: myOutfit() }, need: false });
        if (!park) wire.send(gateChannel(code), { y: "at", w, gate: "cage" });
      }
    }, 100);
  }
};
