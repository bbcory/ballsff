// Stand-in for lib/gameday/gameday.functions.ts (and auth, and the realtime channel) in screen checks: the
// real server code (gamedayCore) in the browser over localStorage, as whoever ?as= or sessionStorage says.
// Two tabs of one browser are two people. Never shipped.
import { gamedayCore, type GamedayStore } from "../../src/lib/gameday/core.server";
import { memoryStore, newMemory, type Memory } from "../../src/lib/gameday/memory-store";
/* eslint-disable @typescript-eslint/no-explicit-any */
const K = "fake-gameday";
export const who = () => {
  if (typeof window === "undefined") return "cory";
  const q = new URLSearchParams(location.search).get("as");
  if (q) sessionStorage.setItem("fake-user", q);
  return sessionStorage.getItem("fake-user") ?? localStorage.getItem("fake-user") ?? "cory";
};
who();
const NAMES: Record<string, string> = { cory: "Cory", sam: "Sam Whitfield", jess: "Jess" };
const clock = () => Date.now() + Number(localStorage.getItem("fake-shift") ?? 0);
/** Every call reads the world fresh and writes it back, so both tabs share one. */
async function run<T>(fn: (c: ReturnType<typeof gamedayCore>) => Promise<T>): Promise<T> {
  return navigator.locks.request("fake-gameday", async () => {
    const m = (JSON.parse(localStorage.getItem(K) ?? "null") as Memory | null) ?? newMemory();
    const store: GamedayStore = memoryStore(m, clock, (id) => NAMES[id] ?? id);
    try {
      return JSON.parse(JSON.stringify((await fn(gamedayCore(store, clock))) ?? null)) as T;
    } finally {
      localStorage.setItem(K, JSON.stringify(m));
    }
  });
}
const me = who;
const make = () => localStorage.getItem("fake-guest") !== me();
export const gamedayHome = () => (localStorage.getItem("fake-setup") ? Promise.resolve({ ready: false as const }) : run((c) => c.home(me(), make())));
export const gamedayBoard = ({ data }: any) => run((c) => c.board(me(), data.sport));
export const gamedayFind = ({ data }: any) => run((c) => c.find(me(), data.sport, data.mode, data.team));
export const gamedayMake = ({ data }: any) => run((c) => c.make(me(), data.sport, data.team));
export const gamedayPeek = ({ data }: any) => run((c) => c.peek(me(), data.code));
export const gamedayJoin = ({ data }: any) => run((c) => c.join(me(), data.code, data.team));
export const gamedaySettings = ({ data }: any) => run((c) => c.settings(me(), data.id, data));
export const gamedayGet = ({ data }: any) => run((c) => c.get(me(), data.id));
export const gamedayBeat = ({ data }: any) => run((c) => c.beat(me(), data.id, data.score));
export const gamedayReport = ({ data }: any) => run((c) => c.report(me(), data.id, { s: data.score, ...(data.left ? { left: true } : {}), ...(data.dispute ? { dispute: true } : {}) }));
export const gamedayLeave = ({ data }: any) => run((c) => c.leave(me(), data.id, data.score ?? [0, 0]));
export const gamedayInvite = ({ data }: any) => run((c) => c.invite(me(), data.id, data.user, async () => true));
export const gamedayBadges = ({ data }: any) => run(async (c) => ({ ranks: await c.badges(data.user), titles: await c.titles(data.user) }));
export const listOpponents = async () => [{ id: "sam", name: "Sam Whitfield", username: "sam", via: "Friend" }, { id: "jess", name: "Jess", username: "jess", via: "Sunday League" }];

export const useAuth = () => (typeof window !== "undefined" && localStorage.getItem("fake-out") ? { ready: true, user: null, profile: null } : { ready: true, user: { id: me() }, profile: null });

/** The realtime channel, tab to tab. */
export const supabase = {
  channel: (name: string) => {
    const b = new BroadcastChannel(name);
    const ch: any = { b, on: (_: string, __: unknown, fn: (m: any) => void) => ((b.onmessage = (e) => fn({ payload: e.data })), ch), subscribe: () => ch, send: (m: any) => (b.postMessage(JSON.parse(JSON.stringify(m.payload))), Promise.resolve("ok")) };
    return ch;
  },
  removeChannel: (ch: any) => ch.b.close(),
};
