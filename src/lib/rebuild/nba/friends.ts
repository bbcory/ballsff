/**
 * Rebuild NBA — leagues with friends, the part that decides what happens. The server runs this
 * (lib/rebuild-friends.functions.ts): every move a GM makes arrives as a small named request, is
 * checked here with the same rules as a normal save, and is done to the stored league. Phones run
 * the same code only to show the change right away; what the server says is what counts. Pure.
 */
import { DAY } from "./cba";
import { autoScout, boardChoice, draftDone, makePick, scoutProspect, simDraft, slotNow } from "./draft";
import { recordOf } from "./league";
import { answerSheet, faDay, offerExtension, setOffer, signNow, type Offer } from "./market";
import { assign, convertTwoWay, waive, type SignWay } from "./office";
import { advanceOffseason, FA_DAYS } from "./offseason";
import { answerTalk, hireCoach, seasonStartPeople, setSystem } from "./people";
import { byId, isUser, pushInbox, pushNews, type AssistSwitches, type Front, type NbaSave } from "./save";
import { newSeat, takeSeat } from "./seats";
import { simDay } from "./season";
import { acceptOffer, answer, checkDeal, dealText, executeDeal, moveUpOffers, parseDeal, tradesOpen, type Deal } from "./trade";

export const GM_MAX = 10;

/** A move: its name, then what it needs. */
export type Op = [string, ...unknown[]];
export type OpResult = { ok: true; say?: string } | { ok: false; why: string };

const no = (why: string): OpResult => ({ ok: false, why });
const yes: OpResult = { ok: true };
const str = (v: unknown, max = 40): string => (typeof v === "string" && v.length <= max ? v : "");
const int = (v: unknown, lo: number, hi: number): number | null => (typeof v === "number" && Number.isFinite(v) && Math.round(v) >= lo && Math.round(v) <= hi ? Math.round(v) : null);
const WAYS: SignWay[] = ["room", "bird", "mle", "taxmle", "roommle", "bae", "min", "tw", "d10"];

function readOffer(v: unknown): Offer | null {
  const o = v as Partial<Offer> | null;
  if (!o || typeof o !== "object") return null;
  const first = int(o.first, 0, 200_000);
  const years = int(o.years, 1, 5);
  if (first === null || years === null || !WAYS.includes(o.way as SignWay)) return null;
  return { first, years, way: o.way as SignWay, ...(o.opt === "P" || o.opt === "T" ? { opt: o.opt } : {}) };
}
/** A player on this GM's own team. */
const own = (save: NbaSave, id: unknown) => {
  const p = byId(save, str(id));
  return p && p.t === save.team ? p : undefined;
};
const wrap = (r: { ok: boolean; why?: string }): OpResult => (r.ok ? yes : no(r.why ?? "That didn't go through."));

/** What a GM sets for himself: rotation, tempo, trade block, which jobs his staff does, the game plan. */
export interface Desk {
  plan?: Front["plan"] | null;
  pace?: number;
  three?: number;
  block?: string[];
  assist?: AssistSwitches;
  gp?: { feed?: string; dbl?: string } | null;
}
export function readDesk(save: NbaSave): Desk {
  const fo = save.fo[save.team]!;
  return { plan: fo.plan ?? null, pace: fo.pace, three: fo.three, block: fo.block ?? [], assist: { ...save.assist }, gp: save.gp ?? null };
}
function setDesk(save: NbaSave, v: unknown): OpResult {
  const d = v as Desk;
  if (!d || typeof d !== "object") return no("That setting didn't come through.");
  const fo = save.fo[save.team]!;
  if (d.plan === null) delete fo.plan;
  else if (d.plan && Array.isArray(d.plan.ids)) {
    const ids = d.plan.ids.filter((id) => own(save, id)).slice(0, 20);
    const min: Record<string, number> = {};
    for (const id of ids) {
      const m = int(d.plan.min?.[id], 0, 48);
      if (m !== null) min[id] = m;
    }
    const close = Array.isArray(d.plan.close) ? d.plan.close.filter((id) => ids.includes(id)).slice(0, 5) : [];
    fo.plan = { ids, min, ...(close.length ? { close } : {}) };
  }
  const pace = int(d.pace, -2, 2);
  const three = int(d.three, -2, 2);
  if (pace !== null) fo.pace = pace;
  if (three !== null) fo.three = three;
  if (Array.isArray(d.block)) fo.block = d.block.filter((id) => own(save, id)).slice(0, 20);
  if (d.assist && typeof d.assist === "object") for (const k of Object.keys(save.assist) as (keyof AssistSwitches)[]) save.assist[k] = d.assist[k] === true;
  if (d.gp === null) delete save.gp;
  else if (d.gp) save.gp = { ...(str(d.gp.feed) ? { feed: d.gp.feed! } : {}), ...(str(d.gp.dbl) ? { dbl: d.gp.dbl! } : {}) };
  return yes;
}

/** A deal as sent, rebuilt from what each side really owns. */
export function cleanDeal(save: NbaSave, v: unknown): Deal | null {
  const d = v as Deal;
  if (!d || typeof d !== "object" || !Array.isArray(d.give) || !Array.isArray(d.get) || int(d.b, 0, 40) === null) return null;
  if (d.give.length > 12 || d.get.length > 12 || [...d.give, ...d.get].some((k) => !str(k) || k.includes(","))) return null;
  const c = parseDeal(save, dealText({ a: save.team, b: d.b, give: [...new Set(d.give)], get: [...new Set(d.get)] }));
  return c.give.length === d.give.length && c.get.length === d.get.length && c.b === d.b ? c : null;
}

export const OPS: Record<string, (save: NbaSave, ...a: unknown[]) => OpResult> = {
  desk: (s, v) => setDesk(s, v),
  inbox: (s, id) => {
    const it = s.inbox.find((x) => x.id === id);
    if (it) it.done = 1;
    return yes;
  },
  offerNo: (s, id) => {
    s.offers = s.offers.filter((x) => x.id !== id);
    s.inbox = s.inbox.filter((i) => !(i.k === "offer" && i.ref === String(id)));
    return yes;
  },
  offerYes: (s, id) => {
    const r = acceptOffer(s, Number(id));
    if (r.ok) s.inbox = s.inbox.filter((i) => !(i.k === "offer" && i.ref === String(id)));
    return wrap(r);
  },
  deal: (s, v) => {
    const d = cleanDeal(s, v);
    if (!d) return no("Someone in that deal has moved. Build it again.");
    if (isUser(s, d.b)) return no("That team has a GM. Send him the offer.");
    const chk = checkDeal(s, d);
    if (!chk.ok) return no(chk.blocks[0] ?? "The league office won't allow it.");
    const same = (a: string[], b: string[]) => a.length === b.length && a.every((k) => b.includes(k));
    if (!answer(s, d).yes && !moveUpOffers(s).some((o) => o.deal.b === d.b && same(o.deal.give, d.give) && same(o.deal.get, d.get))) return no(`The ${s.teams[d.b]!.n} say no.`);
    executeDeal(s, d);
    return yes;
  },
  waive: (s, id) => (own(s, id) ? wrap(waive(s, str(id))) : no("He isn't on your team.")),
  assign: (s, id, to) => (own(s, id) ? wrap(assign(s, str(id), to === "gl" ? "gl" : "nba")) : no("He isn't on your team.")),
  convert: (s, id) => (own(s, id) ? wrap(convertTwoWay(s, str(id))) : no("He isn't on your team.")),
  extend: (s, id, v) => {
    const o = v as { first?: number; years?: number; opt?: "P" | "T" };
    const first = int(o?.first, 0, 200_000);
    const years = int(o?.years, 1, 5);
    if (first === null || years === null) return no("That offer didn't come through.");
    return wrap(offerExtension(s, str(id), { first, years, ...(o.opt === "P" || o.opt === "T" ? { opt: o.opt } : {}) }));
  },
  sign: (s, id, v) => {
    const o = readOffer(v);
    if (!o) return no("That offer didn't come through.");
    if (s.phase === "off" && s.off?.step === "fa" && (s.off.faDay ?? 0) <= FA_DAYS && o.way !== "min" && o.way !== "tw") return no("Make him an offer. He answers when the day moves on.");
    return wrap(signNow(s, str(id), o));
  },
  bid: (s, id, v) => {
    if (s.phase !== "off" || s.off?.step !== "fa") return no("Free agency isn't open.");
    if (v !== null && !readOffer(v)) return no("That offer didn't come through.");
    if (v !== null && (s.off.offers?.length ?? 0) >= 20) return no("You have twenty offers out already.");
    setOffer(s, str(id), v === null ? null : readOffer(v));
    return yes;
  },
  sheet: (s, id, match) => wrap(answerSheet(s, str(id), match === true)),
  opt: (s, key, pick) => {
    if (s.off?.step !== "options") return no("Option decisions are closed.");
    const k = str(key, 80);
    const p = byId(s, k.split(":")[1]);
    if (!k.startsWith("opt:") || p?.t !== s.team) return no("He isn't on your team.");
    const seen = (s.off.seen ??= {});
    delete seen[k];
    delete seen[`${k}:no`];
    seen[pick === true ? k : `${k}:no`] = 1;
    return yes;
  },
  lottery: (s) => {
    if (s.off) (s.off.seen ??= {})["lot"] = 1;
    return yes;
  },
  scout: (s, id) => wrap(scoutProspect(s, str(id))),
  autoscout: (s) => {
    autoScout(s);
    return yes;
  },
  star: (s, id) => {
    const p = byId(s, str(id));
    if (!p?.pr) return no("He isn't in this draft.");
    if (p.pr.star) delete p.pr.star;
    else p.pr.star = 1;
    return yes;
  },
  pick: (s, id) => {
    if (s.off?.step !== "draft") return no("The draft isn't on.");
    if (slotNow(s)?.t !== s.team) return no("You're not on the clock.");
    const r = makePick(s, str(id));
    if (r.ok) simDraft(s);
    return wrap(r);
  },
  autopick: (s) => {
    if (s.off?.step !== "draft" || slotNow(s)?.t !== s.team) return no("You're not on the clock.");
    const p = boardChoice(s);
    if (!p) return no("Nobody is left to pick.");
    const r = makePick(s, p.id);
    if (r.ok) simDraft(s);
    return wrap(r);
  },
  coach: (s, name) => (hireCoach(s, s.team, str(name, 60)) ? yes : no("Another team hired him first.")),
  system: (s, k) => {
    const was = s.fo[s.team]!.coach.sys;
    setSystem(s, str(k));
    return s.fo[s.team]!.coach.sys === was && was !== k ? no("You can't change systems right now.") : yes;
  },
  talk: (s, id, k) => {
    const say = answerTalk(s, str(id), str(k));
    return say ? { ok: true, say } : no("He's not waiting to talk any more.");
  },
};

/** Do a list of moves at the desk of whoever is sitting there. Stops at the first one that isn't allowed. */
export function applyOps(save: NbaSave, ops: Op[]): OpResult {
  let last: OpResult = yes;
  for (const [k, ...a] of ops) {
    const fn = Object.prototype.hasOwnProperty.call(OPS, k) ? OPS[k] : undefined;
    if (!fn) return no("That isn't available in a friends league.");
    last = fn(save, ...a);
    if (!last.ok) return last;
  }
  return last;
}

// ---------------------------------------------------------------- trades between two GMs

/** The other GM said yes: check it again with today's rosters and do it. `from` made the offer. */
export function gmTrade(save: NbaSave, from: number, v: unknown): OpResult {
  const home = save.team;
  takeSeat(save, from);
  const d = cleanDeal(save, v);
  const chk = d ? checkDeal(save, d) : null;
  const ok = !!d && !!chk?.ok && isUser(save, d.b);
  if (ok) executeDeal(save, d);
  takeSeat(save, home);
  if (ok) return yes;
  return no(!d ? "Someone in that deal has moved since it was offered." : (chk?.blocks[0] ?? "The league office won't allow it."));
}

// ---------------------------------------------------------------- the clock

export type Advance = "day" | "week" | "next" | "skip" | "finish";

/** Who the draft is waiting on: a person whose pick is up. */
export function onClock(save: NbaSave): number | null {
  if (save.off?.step !== "draft" || draftDone(save)) return null;
  const s = slotNow(save);
  return s && isUser(save, s.t) ? s.t : null;
}

/** Box scores are big: keep the last two weeks and the playoffs. */
function trimBoxes(save: NbaSave) {
  const keep = new Set(save.games.filter((g) => g.hs !== undefined && (g.k === "po" || g.k === "pi" || g.k === "cupf" || g.d >= save.day - 14)).map((g) => g.id));
  for (const id of Object.keys(save.box)) if (!keep.has(Number(id))) delete save.box[Number(id)];
}

/** The commissioner moves the league forward. */
export function advance(save: NbaSave, kind: Advance): OpResult {
  if (save.phase !== "off") {
    if (kind !== "day" && kind !== "week") return no("The season is still going.");
    const phase = save.phase;
    const from = save.day;
    for (let i = 0; i < (kind === "week" ? 7 : 1); i++) {
      simDay(save);
      if (save.phase !== phase) break;
      // Everyone gets a last evening before the trade deadline.
      if (save.phase === "reg" && from < DAY.deadline && save.day === DAY.deadline) break;
    }
    trimBoxes(save);
    return yes;
  }
  const off = save.off!;
  if (off.step === "draft") {
    if (!draftDone(save)) {
      const t = onClock(save);
      if (t === null) simDraft(save);
      else if (kind === "skip") {
        // He's away: his staff makes this one pick from his board.
        const home = save.team;
        takeSeat(save, t);
        const p = boardChoice(save);
        if (p) makePick(save, p.id);
        takeSeat(save, home);
        simDraft(save);
      } else return no(`The ${save.teams[t]!.n} are on the clock.`);
      return yes;
    }
    advanceOffseason(save);
    return yes;
  }
  if (off.step === "fa" && kind !== "finish" && (off.faDay ?? 0) <= FA_DAYS) {
    faDay(save);
    return yes;
  }
  const was = off.step;
  advanceOffseason(save);
  if (was === "lottery") simDraft(save);
  return yes;
}

// ---------------------------------------------------------------- people coming and going

export function addGm(save: NbaSave, t: number, who: string): OpResult {
  if (!save.league) return no("This isn't a friends league.");
  if (!save.teams[t]) return no("Pick a team.");
  if (isUser(save, t)) return no("Someone already runs that team. Pick another.");
  if (save.league.gms.length >= GM_MAX) return no(`This league is full (${GM_MAX} people).`);
  save.league.gms.push(t);
  (save.league.seats ??= {})[t] = newSeat(save);
  const home = save.team;
  takeSeat(save, t);
  if (save.phase !== "off") seasonStartPeople(save);
  pushInbox(save, { k: "league", t: "Welcome to the league", x: "Your coach sets the rotation until you take it over. The commissioner moves the calendar." });
  takeSeat(save, home);
  pushNews(save, { k: "league", t: `${who} takes over the ${save.teams[t]!.n}`, tm: t });
  return yes;
}

/** A GM leaves (or is removed): the computer runs his team from here. */
export function dropGm(save: NbaSave, t: number): OpResult {
  if (!save.league || !save.league.gms.includes(t)) return no("Nobody runs that team.");
  if (t === save.team) return no("The commissioner can't leave. Delete the league instead.");
  save.league.gms = save.league.gms.filter((x) => x !== t);
  if (save.league.seats) delete save.league.seats[t];
  delete save.fo[t]!.plan;
  delete save.fo[t]!.block;
  pushNews(save, { k: "league", t: `The ${save.teams[t]!.n} are run by the computer again`, tm: t });
  if (save.off?.step === "draft") simDraft(save);
  return yes;
}

/** What everyone can see about the league without opening it. */
export interface LeagueInfo {
  season: number;
  phase: string;
  step?: string;
  fa?: number;
  day: number;
  clock?: number;
  teams: { ab: string; city: string; n: string; c: string; c2: string; r: string }[];
}
export function infoOf(save: NbaSave): LeagueInfo {
  const c = onClock(save);
  return {
    season: save.season,
    phase: save.phase,
    day: save.day,
    ...(save.off ? { step: save.off.step } : {}),
    ...(save.off?.step === "fa" ? { fa: save.off.faDay ?? 0 } : {}),
    ...(c !== null ? { clock: c } : {}),
    teams: save.teams.map((t, i) => ({ ab: t.ab, city: t.city, n: t.n, c: t.c, c2: t.c2, r: recordOf(save, i) })),
  };
}
export const canTrade = tradesOpen;

// ---------------------------------------------------------------- packing

async function pipe(bytes: Uint8Array, s: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const out = new Response(new Blob([bytes as BlobPart]).stream().pipeThrough(s as unknown as ReadableWritablePair<Uint8Array, Uint8Array>));
  return new Uint8Array(await out.arrayBuffer());
}
/** A save as text small enough to store and send (about a fifth of its size). */
export async function packText(v: unknown): Promise<string> {
  const z = await pipe(new TextEncoder().encode(JSON.stringify(v)), new CompressionStream("gzip"));
  let s = "";
  for (let i = 0; i < z.length; i += 0x8000) s += String.fromCharCode(...z.subarray(i, i + 0x8000));
  return btoa(s);
}
export async function unpackText<T>(text: string): Promise<T> {
  if (typeof DecompressionStream === "undefined") throw new Error("Friends leagues need a newer version of iOS or your browser.");
  const raw = atob(text);
  const z = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) z[i] = raw.charCodeAt(i);
  return JSON.parse(new TextDecoder().decode(await pipe(z, new DecompressionStream("gzip")))) as T;
}
