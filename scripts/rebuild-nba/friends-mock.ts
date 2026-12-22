// Stand-in for lib/rebuild-friends.functions.ts in screen checks: the real server code (friendsCore)
// run in the browser over localStorage, as whoever localStorage["fake-user"] says. Never shipped.
import { friendsCore, type FriendsStore } from "../../src/lib/rebuild-friends.server";
import { loadNbaPack } from "../../src/lib/rebuild/nba/store";
/* eslint-disable @typescript-eslint/no-explicit-any */
const K = "fake-friends";
const read = (): any => JSON.parse(localStorage.getItem(K) ?? '{"l":[],"s":[],"t":[],"n":0}');
const put = (d: any) => localStorage.setItem(K, JSON.stringify(d));
const me = () => localStorage.getItem("fake-user") ?? "cory";
const NAMES: Record<string, string> = { cory: "Cory", sam: "Sam", jess: "Jess" };
const db: FriendsStore = {
  mine: async (u) => { const d = read(); return d.s.filter((s: any) => s.user_id === u).map((s: any) => ({ league: d.l.find((l: any) => l.id === s.league), team: s.team })); },
  league: async (c) => read().l.find((l: any) => l.code === c) ?? null,
  seats: async (id) => read().s.filter((s: any) => s.league === id),
  create: async (row, seat) => { const d = read(); const id = `L${++d.n}`; d.l.push({ ...row, code: "HOOPS2", id, rev: 1 }); d.s.push({ league: id, user_id: row.host, team: row.host_team, ready: false, state: seat }); put(d); return true; },
  write: async (w) => { const d = read(); const l = d.l.find((x: any) => x.id === w.id); if (l.rev !== w.rev) return null; Object.assign(l, { save: w.save, info: w.info, rev: l.rev + 1 }); if (w.drop !== undefined) d.s = d.s.filter((s: any) => !(s.league === w.id && s.team === w.drop)); if (w.join) d.s.push({ league: w.id, user_id: w.join.user, team: w.join.team, ready: false }); for (const s of d.s) if (s.league === w.id && w.seats[s.team]) Object.assign(s, { state: w.seats[s.team], ready: w.unready ? false : s.ready }); put(d); return l.rev; },
  ready: async (id, u, r) => { const d = read(); d.s.find((s: any) => s.league === id && s.user_id === u).ready = r; put(d); },
  trades: async (id) => read().t.filter((t: any) => t.league === id),
  addTrade: async (id, from_team, to_team, deal) => { const d = read(); d.t.push({ league: id, id: `T${++d.n}`, from_team, to_team, deal }); put(d); },
  dropTrades: async (ids) => { const d = read(); d.t = d.t.filter((t: any) => !ids.includes(t.id)); put(d); },
  remove: async (id) => { const d = read(); d.l = d.l.filter((l: any) => l.id !== id); d.s = d.s.filter((s: any) => s.league !== id); put(d); },
  names: async (ids) => new Map(ids.map((i) => [i, NAMES[i] ?? i])),
};
const f = friendsCore(db, async () => {});
export const friendsList = async () => ({ ready: true, canMake: me() === "cory", leagues: await f.list(me()) });
export const friendsMake = async ({ data }: any) => { const r = await f.make(me(), "Cory", await loadNbaPack(), data); void r; return { code: "HOOPS2" }; };
export const friendsPeek = ({ data }: any) => f.peek(me(), data.code);
export const friendsLoad = async ({ data }: any) => JSON.stringify(await f.load(me(), data.code));
export const friendsJoin = ({ data }: any) => f.join(me(), NAMES[me()] ?? me(), data.code, data.team);
export const friendsAct = async ({ data }: any) => JSON.stringify(await f.act(me(), data.code, data.rev, JSON.parse(data.ops)));
export const friendsReady = ({ data }: any) => f.ready(me(), data.code, data.ready);
export const friendsAdvance = async ({ data }: any) => JSON.stringify(await f.advance(me(), data.code, data.kind));
export const friendsOffer = ({ data }: any) => f.offer(me(), data.code, data.deal);
export const friendsAnswer = async ({ data }: any) => JSON.stringify(await f.answer(me(), data.code, data.id, data.take));
export const friendsLeave = ({ data }: any) => f.leave(me(), data.code, data.team);
export const friendsDelete = ({ data }: any) => f.remove(me(), data.code);
/** lib/auth stand-in for nba-friends.tsx. */
export const useAuth = () => ({ ready: true, user: { id: me() } });
