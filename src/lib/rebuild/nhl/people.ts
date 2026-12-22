/**
 * Rebuild NHL — the room: morale and its reasons, letters on the sweater, promises, trade requests. Pure, seeded.
 *
 * Only your team is tracked. Morale (p.mo, 60 = fine) drifts a third of the way each week toward a
 * target built from parts the player card shows. It feeds games (season.ts moodOf), re-signing
 * (market.ts judgeOffer) and whether a player waives a clause (trade.ts).
 */
import { capHit, yearsLeft } from "./office";
import { heatOf, worth } from "./market";
import { note, pushNews, say } from "./news";
import { hashId } from "./ratings";
import { activeOf, playerOf, standings, type HSave } from "./season";
import { isF, type HPlayer } from "./types";
import type { Offer } from "./trade";

export interface PeopleState {
  /** Captain and two alternates. */
  c?: string;
  a: string[];
  /** Weeks in a row a player has been unhappy. */
  low: Record<string, number>;
  /** Promises of a role: the line or pair, the games he'd played when you gave it, and the season. */
  promise: Record<string, { line: number; gp: number; season: number; on: number; games: number }>;
  /** Short-lived feelings: [points, reason, season, day it ends]. */
  felt: Record<string, [number, string, number, number][]>;
  /** Requests you've already answered this season (they don't pop up again). */
  told: Record<string, number>;
  /** Last players' meeting: [season, day]. */
  met?: [number, number];
  /** Trade offers other teams have sent you. */
  offers: { o: Offer; why: string; d: number }[];
  /** Goals and assists at the start of the week, for the three stars. */
  week?: Record<string, [number, number]>;
}
export function room(save: HSave): PeopleState {
  const s = (save.people ??= { a: [], low: {}, promise: {}, felt: {}, told: {}, offers: [] });
  return s;
}

// ---------------------------------------------------------------- who he is

export const DRIVES = {
  win: { label: "Winning", note: "He wants to play for a team that wins." },
  role: { label: "Ice time", note: "He wants a big job." },
  pay: { label: "Getting paid", note: "He wants to be paid what he's worth." },
  home: { label: "Staying put", note: "He likes a settled room and hates being shopped." },
} as const;
export type Drive = keyof typeof DRIVES;
/** What matters most to him. Fixed for life, from his id. */
export function driveOf(p: Pick<HPlayer, "id">): Drive {
  return (["win", "role", "pay", "home"] as const)[hashId(`${p.id}:drive`) % 4] as Drive;
}
/** How much the room listens to him, 0–99: years in the league, then the man himself. */
export const leadership = (p: HPlayer) => Math.min(99, Math.round(28 + Math.min(14, p.exp) * 3 + (hashId(`${p.id}:lead`) % 30)));

// ---------------------------------------------------------------- roles

export const LINE_WORD = ["", "first", "second", "third", "fourth"];
export const lineWord = (p: Pick<HPlayer, "p">, n: number) => (p.p === "G" ? (n <= 1 ? "starter" : "backup") : `${LINE_WORD[Math.min(4, Math.max(1, n))]} ${p.p === "D" ? "pair" : "line"}`);

/** The line, pair or goalie spot he holds on your sheet today (5 = healthy but not dressed, 6 = AHL). */
export function roleNow(save: HSave, p: HPlayer): number {
  if (p.st === "ahl" || p.st === "out") return 6;
  const l = save.lines;
  const ix = p.p === "G" ? l.g.indexOf(p.id) : Math.max(l.f.findIndex((r) => r.includes(p.id)), l.d.findIndex((r) => r.includes(p.id)));
  return ix < 0 ? 5 : ix + 1;
}
/** The role a player of his level expects anywhere. */
export const hopedRole = (p: HPlayer) => (p.p === "G" ? (p.ovr >= 82 ? 1 : 2) : p.p === "D" ? (p.ovr >= 84 ? 1 : p.ovr >= 78 ? 2 : 3) : p.ovr >= 85 ? 1 : p.ovr >= 79 ? 2 : p.ovr >= 74 ? 3 : 4);
/** The role he'd have on this team if the best simply played most. */
function earnedRole(save: HSave, p: HPlayer): number {
  const better = activeOf(save, p.t).filter((q) => q.id !== p.id && q.ovr > p.ovr && (p.p === "G" ? q.p === "G" : p.p === "D" ? q.p === "D" : isF(q.p))).length;
  return p.p === "G" ? better + 1 : Math.floor(better / (p.p === "D" ? 2 : 3)) + 1;
}

// ---------------------------------------------------------------- morale

export interface MoodPart {
  label: string;
  v: number;
}
/** Everything moving his mood, biggest first. 60 plus the parts is where he is heading. */
export function moodParts(save: HSave, p: HPlayer): MoodPart[] {
  const out: MoodPart[] = [];
  const d = driveOf(p);
  const w = (k: Drive) => (d === k ? 1.6 : 1);
  const add = (label: string, v: number) => {
    const x = Math.round(v);
    if (x) out.push({ label, v: x });
  };
  if (save.phase !== "offseason") {
    const r = standings(save)[save.team];
    if (r && r.gp >= 8) {
      const pct = r.pts / (r.gp * 2);
      add(pct >= 0.56 ? "The team is winning" : "The team is losing", Math.max(-14, Math.min(12, (pct - 0.55) * 70)) * w("win"));
    }
  }
  if (!p.inj) {
    const now = roleNow(save, p);
    const want = Math.max(hopedRole(p), earnedRole(save, p));
    if (p.st === "nhl" && (p.exp > 0 || p.age >= 23)) {
      const gap = now - want;
      if (gap > 0) add(now >= 5 ? "Sitting in the press box" : `Playing on the ${lineWord(p, now)}`, -Math.min(24, gap * 8) * w("role"));
      else if (now < hopedRole(p)) add(`A bigger job than most teams would give him`, 5 * w("role"));
      else add("Happy with his role", 3);
    } else if (p.st === "ahl" && p.exp >= 2) add("Sent to the AHL", -16 * w("role"));
  }
  if (p.k && p.k.k !== "elc" && yearsLeft(p, save.season) > 0) {
    const gap = (capHit(p, save.season) - worth(p.ovr, p.p, save.season, heatOf(save))) / 1000;
    if (gap < -1.5) add("Playing for less than he's worth", Math.max(-10, gap * 1.6) * w("pay"));
    else if (gap > 1) add("Paid well", 3 * w("pay"));
  }
  const st = room(save);
  if (st.c === p.id) add("Wears the C", 6);
  else if (st.a.includes(p.id)) add("Wears an A", 3);
  const cap = st.c ? playerOf(save, st.c) : undefined;
  if (cap && cap.id !== p.id && cap.t === save.team) add(`${cap.n.split(" ").slice(-1)[0]} keeps the room together`, Math.max(0, (leadership(cap) - 55) / 9));
  else if (!cap || cap.t !== save.team) add("No captain", -3);
  for (const [v, why, s, until] of st.felt[p.id] ?? []) if (s === save.season && save.day <= until) add(why, v);
  if (st.promise[p.id]) add("You gave him your word", 5);
  return out.sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
}
export const moodTarget = (save: HSave, p: HPlayer) => Math.max(5, Math.min(98, 60 + moodParts(save, p).reduce((s, x) => s + x.v, 0)));
export const moodWord = (m: number) => (m >= 78 ? "Loves it here" : m >= 64 ? "Happy" : m >= 50 ? "Fine" : m >= 38 ? "Unhappy" : "Wants out");

/** Something happened that he'll feel for a while. */
export function feel(save: HSave, id: string, v: number, why: string, days: number) {
  const f = room(save).felt;
  (f[id] ??= []).push([v, why, save.season, save.day + days]);
}

// ---------------------------------------------------------------- letters

/** Give out the letters when nobody has them (a new save, or the captain has left). */
export function fillLetters(save: HSave) {
  const st = room(save);
  const here = (id?: string) => !!id && playerOf(save, id)?.t === save.team;
  if (here(st.c) && st.a.length === 2 && st.a.every(here)) return;
  const men = save.players.filter((p) => p.t === save.team && p.p !== "G" && (p.st === "nhl" || p.st === "ir" || p.st === "ltir")).sort((a, b) => leadership(b) + b.ovr * 0.7 - leadership(a) - a.ovr * 0.7);
  if (!here(st.c)) st.c = men.find((p) => !st.a.includes(p.id))?.id ?? men[0]?.id ?? "";
  st.a = st.a.filter(here);
  for (const p of men) if (st.a.length < 2 && p.id !== st.c && !st.a.includes(p.id)) st.a.push(p.id);
}
/** Name a new captain. The man who loses the C takes it hard. */
export function nameCaptain(save: HSave, id: string): string {
  const st = room(save);
  const p = playerOf(save, id);
  if (!p || p.t !== save.team || st.c === id) return "";
  const old = st.c ? playerOf(save, st.c) : undefined;
  st.a = st.a.filter((x) => x !== id);
  st.c = id;
  if (old && old.t === save.team) {
    feel(save, old.id, -18, "Lost the captaincy", 90);
    if (st.a.length < 2) st.a.push(old.id);
  }
  fillLetters(save);
  const t = `${p.n} is the new captain of the ${save.teams[save.team]?.nick}.`;
  pushNews(save, note(save, "league", t, save.team, id));
  return t;
}

// ---------------------------------------------------------------- promises and requests

const PROMISE_GAMES = 15;
/** Promise him a line or pair. It's judged over his next 15 games. */
export function promiseRole(save: HSave, id: string, line: number): string {
  const p = playerOf(save, id);
  if (!p) return "";
  const st = room(save);
  st.promise[id] = { line, gp: p.gpn, season: save.season, on: 0, games: 0 };
  st.told[id] = save.season;
  p.pr = line;
  if (p.tr) {
    delete p.tr;
    p.mo = Math.max(p.mo ?? 0, 48);
    st.low[id] = 0;
  }
  return `${p.n} will give it ${PROMISE_GAMES} games. He expects to be ${p.p === "G" ? `the ${lineWord(p, line)}` : `on the ${lineWord(p, line)}`}.`;
}
/** Tell him no. He stays unhappy and stays on the market. */
export function turnDown(save: HSave, id: string): string {
  const p = playerOf(save, id);
  if (!p) return "";
  room(save).told[id] = save.season;
  feel(save, id, -5, "You turned down his request", 40);
  return `${p.n} isn't happy with the answer. He'll keep playing, but he still wants out.`;
}
/** After each of your games: is he playing where you said he would? */
export function trackPromises(save: HSave, dressed: Set<string>) {
  const st = room(save);
  for (const [id, pr] of Object.entries(st.promise)) {
    const p = playerOf(save, id);
    if (!p || p.t !== save.team || pr.season !== save.season) {
      delete st.promise[id];
      if (p) delete p.pr;
      continue;
    }
    if (p.inj || (p.p === "G" && !dressed.has(id) && roleNow(save, p) > 2)) continue;
    pr.games++;
    if (roleNow(save, p) <= pr.line) pr.on++;
    if (pr.games < PROMISE_GAMES) continue;
    delete st.promise[id];
    delete p.pr;
    if (pr.on >= PROMISE_GAMES * 0.7) {
      feel(save, id, 12, "You kept your word", 80);
      pushNews(save, note(save, "you", `${p.n} got the job you promised him. He's glad he stayed.`, save.team, id));
    } else {
      feel(save, id, -22, "You broke your word", 120);
      p.tr = 1;
      pushNews(save, note(save, "you", `You told ${p.n} he'd be on the ${lineWord(p, pr.line)}. He wasn't. He has asked for a trade.`, save.team, id));
      for (const q of activeOf(save, save.team)) if (q.id !== id) feel(save, q.id, -2, `You broke your word to ${p.n.split(" ").slice(-1)[0]}`, 30);
    }
  }
}

/** Can you call a players' meeting, and if not, why? */
export function meetingBlock(save: HSave): string | null {
  const m = room(save).met;
  if (save.phase !== "season") return "Meetings are for the regular season.";
  if (m && m[0] === save.season && save.day - m[1] < 45) return `You called one ${save.day === m[1] ? "today" : save.day - m[1] === 1 ? "yesterday" : `${save.day - m[1]} days ago`}. Another so soon would do nothing.`;
  return null;
}
/** A players' meeting. It helps most when things are going badly and the captain is a leader; it can fall flat. */
export function callMeeting(save: HSave): string {
  const st = room(save);
  if (meetingBlock(save)) return meetingBlock(save) as string;
  st.met = [save.season, save.day];
  const cap = st.c ? playerOf(save, st.c) : undefined;
  const lead = cap ? leadership(cap) : 40;
  const row = standings(save)[save.team];
  const losing = !!row && (row.strk.startsWith("L") || row.strk.startsWith("OT"));
  const u = hashId(`${save.seed}:meet:${save.season}:${save.day}`) % 100;
  const good = u < lead * 0.7 + (losing ? 25 : 0);
  const v = good ? 8 : -3;
  for (const p of activeOf(save, save.team)) {
    feel(save, p.id, v, good ? "The players' meeting" : "A meeting that went nowhere", 30);
    p.mo = Math.max(5, Math.min(98, (p.mo ?? 60) + v * 0.6));
  }
  const text = good
    ? say(save, `meet:${save.day}`, [`${cap?.n ?? "The room"} did most of the talking. The group leaves on the same page.`, `Nobody raised his voice and nobody had to. ${cap?.n ?? "The captain"} set the tone.`])
    : say(save, `meetb:${save.day}`, ["The meeting ran long and changed little.", "A few players talked. Most looked at the floor."]);
  pushNews(save, note(save, "you", text, save.team));
  return text;
}

// ---------------------------------------------------------------- the week

/** Once a week: moods move, and a player who has been unhappy for a month may ask out. Returns new requests. */
export function peopleWeek(save: HSave): HPlayer[] {
  const st = room(save);
  fillLetters(save);
  const asks: HPlayer[] = [];
  const mine = save.players.filter((p) => p.t === save.team && (p.st === "nhl" || p.st === "ahl" || p.st === "ir" || p.st === "ltir"));
  const alive = new Set(mine.map((p) => p.id));
  for (const k of Object.keys(st.low)) if (!alive.has(k)) delete st.low[k];
  for (const k of Object.keys(st.felt)) {
    st.felt[k] = (st.felt[k] ?? []).filter((x) => x[2] === save.season && x[3] >= save.day);
    if (!alive.has(k) || !st.felt[k]?.length) delete st.felt[k];
  }
  let open = mine.filter((p) => p.tr).length;
  for (const p of mine) {
    const at = p.mo ?? 60;
    p.mo = Math.round((at + (moodTarget(save, p) - at) / 3) * 10) / 10;
    if (p.mo < 38 && p.st === "nhl") st.low[p.id] = (st.low[p.id] ?? 0) + 1;
    else st.low[p.id] = 0;
    if (p.mo >= 52 && p.tr && !st.promise[p.id]) {
      delete p.tr;
      pushNews(save, note(save, "you", `${p.n} has taken back his trade request.`, save.team, p.id));
      open--;
    }
    if (!p.tr && (st.low[p.id] ?? 0) >= 4 && p.ovr >= 74 && open < 2 && !st.promise[p.id] && save.phase === "season" && save.day < save.deadline) {
      p.tr = 1;
      open++;
      delete st.told[p.id];
      asks.push(p);
      const why = moodParts(save, p).find((x) => x.v < 0)?.label ?? "He isn't happy";
      pushNews(save, note(save, "you", `${p.n} has asked for a trade. ${why}.`, save.team, p.id));
    }
  }
  return asks;
}
/** Requests waiting for your answer. */
export const openRequests = (save: HSave) => save.players.filter((p) => p.t === save.team && p.tr && room(save).told[p.id] !== save.season);
