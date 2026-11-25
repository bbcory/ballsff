/**
 * Rebuild — the record book, Hall of Fame and Rings of Honor. Pure.
 *
 * Records start from the real NFL record book (regular season; checked
 * November 2026) and are broken by players in the save. Career records count
 * a player's real career before the save (pack.career, nflverse regular-season
 * stats since 2004 — every current player's whole career) plus everything in
 * the save. Single-game records are checked after every game, season records
 * every week, career records every week for active players.
 *
 * Hall of Fame: retired players become eligible five seasons after their last
 * one. Each year voters pick up to five from the finalists (a legacy score
 * from career numbers, awards, All-Pros and titles). Ring of Honor: each team
 * inducts its own greats when they retire (seasons with the team + legacy),
 * and you can induct anyone who played for your team.
 */
import { AWARD_LABEL, awardsOf } from "./awards";
import { addNews, say } from "./news";
import type { RebuildSave } from "./season";
import type { Player, Pos, StatKey, StatLine } from "./types";

export type RecordScope = "game" | "season" | "career";

export interface RecordDef {
  k: string;
  label: string;
  scope: RecordScope;
  stat: StatKey;
  /** The real record when the save started. */
  real: { v: number; n: string; y: string };
  /** Only these positions can set it (keeps a QB's rushing from counting as a back's record, etc. — none needed so far). */
  pos?: Pos[];
}

/** The real NFL records the book starts from (regular season). */
export const RECORD_DEFS: RecordDef[] = [
  // single game
  { k: "g-py", label: "Passing yards, game", scope: "game", stat: "py", real: { v: 554, n: "Norm Van Brocklin", y: "1951" } },
  { k: "g-ptd", label: "Passing TDs, game", scope: "game", stat: "ptd", real: { v: 7, n: "8 players (last: Drew Brees)", y: "2015" } },
  { k: "g-ry", label: "Rushing yards, game", scope: "game", stat: "ry", real: { v: 296, n: "Adrian Peterson", y: "2007" } },
  { k: "g-wy", label: "Receiving yards, game", scope: "game", stat: "wy", real: { v: 336, n: "Flipper Anderson", y: "1989" } },
  { k: "g-rc", label: "Receptions, game", scope: "game", stat: "rc", real: { v: 21, n: "Brandon Marshall", y: "2009" } },
  { k: "g-sks", label: "Sacks, game", scope: "game", stat: "sks", real: { v: 7, n: "Derrick Thomas", y: "1990" } },
  { k: "g-fgl", label: "Longest field goal", scope: "game", stat: "fgl", real: { v: 68, n: "Cam Little", y: "2025" } },
  // season
  { k: "s-py", label: "Passing yards, season", scope: "season", stat: "py", real: { v: 5477, n: "Peyton Manning", y: "2013" } },
  { k: "s-ptd", label: "Passing TDs, season", scope: "season", stat: "ptd", real: { v: 55, n: "Peyton Manning", y: "2013" } },
  { k: "s-ry", label: "Rushing yards, season", scope: "season", stat: "ry", real: { v: 2105, n: "Eric Dickerson", y: "1984" } },
  { k: "s-rtd", label: "Rushing TDs, season", scope: "season", stat: "rtd", real: { v: 28, n: "LaDainian Tomlinson", y: "2006" } },
  { k: "s-rc", label: "Receptions, season", scope: "season", stat: "rc", real: { v: 149, n: "Michael Thomas", y: "2019" } },
  { k: "s-wy", label: "Receiving yards, season", scope: "season", stat: "wy", real: { v: 1964, n: "Calvin Johnson", y: "2012" } },
  { k: "s-wtd", label: "Receiving TDs, season", scope: "season", stat: "wtd", real: { v: 23, n: "Randy Moss", y: "2007" } },
  { k: "s-sks", label: "Sacks, season", scope: "season", stat: "sks", real: { v: 23, n: "Myles Garrett", y: "2025" } },
  { k: "s-dint", label: "Interceptions, season", scope: "season", stat: "dint", real: { v: 14, n: "Dick \"Night Train\" Lane", y: "1952" } },
  // career
  { k: "c-py", label: "Passing yards, career", scope: "career", stat: "py", real: { v: 89214, n: "Tom Brady", y: "2000–2022" } },
  { k: "c-ptd", label: "Passing TDs, career", scope: "career", stat: "ptd", real: { v: 649, n: "Tom Brady", y: "2000–2022" } },
  { k: "c-ry", label: "Rushing yards, career", scope: "career", stat: "ry", real: { v: 18355, n: "Emmitt Smith", y: "1990–2004" } },
  { k: "c-rtd", label: "Rushing TDs, career", scope: "career", stat: "rtd", real: { v: 164, n: "Emmitt Smith", y: "1990–2004" } },
  { k: "c-rc", label: "Receptions, career", scope: "career", stat: "rc", real: { v: 1549, n: "Jerry Rice", y: "1985–2004" } },
  { k: "c-wy", label: "Receiving yards, career", scope: "career", stat: "wy", real: { v: 22895, n: "Jerry Rice", y: "1985–2004" } },
  { k: "c-wtd", label: "Receiving TDs, career", scope: "career", stat: "wtd", real: { v: 197, n: "Jerry Rice", y: "1985–2004" } },
  { k: "c-sks", label: "Sacks, career", scope: "career", stat: "sks", real: { v: 200, n: "Bruce Smith", y: "1985–2003" } },
  { k: "c-dint", label: "Interceptions, career", scope: "career", stat: "dint", real: { v: 81, n: "Paul Krause", y: "1964–1979" } },
  { k: "c-fgm", label: "Field goals made, career", scope: "career", stat: "fgm", real: { v: 599, n: "Adam Vinatieri", y: "1996–2019" } },
];

export interface RecordHolder {
  v: number;
  n: string;
  /** Season (or real years) it was set. */
  y: string;
  /** Player id when set in the save. */
  id?: string;
  t?: number;
  /** Real record it replaced (kept so the book can show "previous: Peyton Manning, 5,477"). */
  prev?: { v: number; n: string; y: string } | undefined;
}

export function initRecords(save: RebuildSave) {
  save.records = Object.fromEntries(RECORD_DEFS.map((d) => [d.k, { ...d.real }]));
}

const fmt = (v: number) => (Number.isInteger(v) ? v.toLocaleString("en-US") : v.toFixed(1));

function setRecord(save: RebuildSave, d: RecordDef, p: Player, v: number) {
  const cur = save.records[d.k];
  if (!cur || v <= cur.v) return;
  const newHolder = cur.id !== p.id;
  const prev = newHolder ? { v: cur.v, n: cur.n, y: cur.y } : cur.prev;
  save.records[d.k] = { v, n: p.n, y: String(save.season), id: p.id, t: p.t, prev };
  // A headline when the record changes hands (not every week a holder adds to it).
  if (newHolder)
    addNews(save, {
      k: "record",
      big: 1,
      t: [p.t],
      p: [p.id],
      txt: say(save, `rec:${d.k}`, ["RECORD: {n} breaks {old}'s mark for {what} ({v}).", "{n} sets a new NFL record: {v} {what}, passing {old} ({ov}).", "History for {n} — {what}: {v}, the most ever. The old record was {ov} by {old}."], {
        n: p.n,
        old: cur.n,
        what: d.label.toLowerCase().replace(/, (game|season|career)$/, (_, s: string) => (s === "game" ? " in a game" : s === "season" ? " in a season" : " in a career")),
        v: fmt(v),
        ov: fmt(cur.v),
      }),
    });
}

/** Single-game records from one finished game's lines. */
export function checkGameRecords(save: RebuildSave, lines: Record<string, StatLine>) {
  if (!save.records) return;
  for (const d of RECORD_DEFS) {
    if (d.scope !== "game") continue;
    const target = save.records[d.k]?.v ?? Infinity;
    for (const [id, l] of Object.entries(lines)) {
      const v = (l[d.stat] as number | undefined) ?? 0;
      if (v <= target) continue;
      const p = save.players.find((x) => x.id === id);
      if (p) setRecord(save, d, p, v);
    }
  }
}

/** Career totals for a player: real career before the save + seasons played in it + this season so far. */
export function careerTotals(save: RebuildSave, id: string, withCurrent = true): StatLine {
  const out: StatLine = { ...(save.pre?.[id] ?? {}) };
  const add = (l: StatLine) => {
    for (const [k, v] of Object.entries(l) as [StatKey, number][]) {
      if (!v || k === "fgl" || k === "rl" || k === "wl") continue;
      (out[k] as number) = ((out[k] as number | undefined) ?? 0) + v;
    }
  };
  for (const c of save.career?.[id] ?? []) add(c.l);
  const archived = (save.career?.[id] ?? []).some((c) => c.s === save.season);
  if (withCurrent && !archived && save.stats[id]) add(save.stats[id] as StatLine);
  return out;
}

/** Season and career records (weekly). */
export function checkRunningRecords(save: RebuildSave) {
  if (!save.records) return;
  const careers = new Map<string, StatLine>();
  const career = (id: string) => {
    let c = careers.get(id);
    if (!c) careers.set(id, (c = careerTotals(save, id)));
    return c;
  };
  for (const d of RECORD_DEFS) {
    if (d.scope === "game") continue;
    const target = save.records[d.k]?.v ?? Infinity;
    for (const p of save.players) {
      if (p.t < 0) continue;
      const cur = (save.stats[p.id]?.[d.stat] as number | undefined) ?? 0;
      if (d.scope === "career" && cur === 0 && !(save.pre?.[p.id]?.[d.stat] ?? 0)) continue;
      const v = d.scope === "season" ? cur : ((career(p.id)[d.stat] as number | undefined) ?? 0);
      if (v > target) setRecord(save, d, p, v);
    }
  }
}

/** Leaders chasing a record now (for the record book screen). */
export function chasers(save: RebuildSave, d: RecordDef, top = 3): { p: Player; v: number }[] {
  if (d.scope === "game") return [];
  return save.players
    .filter((p) => p.t >= 0)
    .map((p) => ({ p, v: d.scope === "season" ? ((save.stats[p.id]?.[d.stat] as number | undefined) ?? 0) : ((careerTotals(save, p.id)[d.stat] as number | undefined) ?? 0) }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, top);
}

// ---------------------------------------------------------------- legacy, Hall of Fame, Ring of Honor

export interface HofEntry {
  id: string;
  n: string;
  p: Pos;
  /** Class (league year inducted). */
  s: number;
  /** Team he's most known for. */
  t: number;
  why: string;
  /** Vote share (0–100). */
  vote: number;
}

export interface RingEntry {
  id: string;
  n: string;
  p: Pos;
  t: number;
  s: number;
  /** Inducted by you (rather than automatically). */
  you?: 1;
}

/** Legacy score from a whole career (real years before the save included). */
export function legacyScore(save: RebuildSave, id: string, p: Pos): number {
  const c = careerTotals(save, id, false);
  const v = (k: StatKey) => (c[k] as number | undefined) ?? 0;
  let s = 0;
  if (p === "QB") s = v("py") / 1200 + v("ptd") * 0.35;
  else if (p === "RB") s = v("ry") / 120 + v("wy") / 300 + (v("rtd") + v("wtd")) * 0.6;
  else if (p === "WR" || p === "TE") s = v("wy") / 160 + v("wtd") * 0.8 + v("rc") / 30 + (p === "TE" ? 18 : 0);
  else if (p === "EDGE" || p === "IDL") s = v("sks") * 0.9 + v("ff") * 0.6 + (p === "IDL" ? 20 : 0);
  else if (p === "LB") s = v("tk") / 18 + v("sks") * 0.7 + v("dint") * 2;
  else if (p === "CB" || p === "S") s = v("dint") * 2.4 + v("tk") / 25 + v("pd") / 6;
  else if (p === "K") s = v("fgm") / 5.5;
  else if (p === "P") s = 30;
  else s = v("gp") * 0.35; // linemen: longevity and honors
  const aw = awardsOf(save, id);
  s += aw.filter((a) => a.k === "mvp").length * 30 + aw.filter((a) => a.k === "opoy" || a.k === "dpoy").length * 18 + aw.filter((a) => a.k === "ap1").length * 9;
  const rings = (save.history ?? []).filter((h) => h.champ != null && (save.career?.[id] ?? []).some((c) => c.s === h.s && c.t === h.champ)).length;
  s += rings * 6;
  return Math.round(s);
}

/** The team a player is most known for (most seasons with it in the save; else his last team). */
export function mainTeam(save: RebuildSave, id: string, fallback: number): number {
  const count = new Map<number, number>();
  for (const c of save.career?.[id] ?? []) count.set(c.t, (count.get(c.t) ?? 0) + (c.l.gp ?? 0));
  let best = fallback;
  let bestN = -1;
  for (const [t, k] of count) if (t >= 0 && k > bestN) [best, bestN] = [t, k];
  return best;
}

const HOF_BAR = 205;

/** Finalists this year: retired 5+ seasons ago, not in yet, legacy above the bar. */
export function hofFinalists(save: RebuildSave): { id: string; n: string; p: Pos; t: number; score: number; why: string }[] {
  const inHof = new Set((save.hof ?? []).map((h) => h.id));
  return (save.retired ?? [])
    .filter((r) => save.season - r.s >= 5 && !inHof.has(r.id))
    .map((r) => {
      const score = legacyScore(save, r.id, r.p);
      const aw = awardsOf(save, r.id);
      const bits: string[] = [];
      const mvps = aw.filter((a) => a.k === "mvp").length;
      const aps = aw.filter((a) => a.k === "ap1").length;
      if (mvps) bits.push(`${mvps}× MVP`);
      if (aps) bits.push(`${aps}× All-Pro`);
      const c = careerTotals(save, r.id, false);
      if (r.p === "QB") bits.push(`${fmt(c.py ?? 0)} pass yds`);
      else if (r.p === "RB") bits.push(`${fmt(c.ry ?? 0)} rush yds`);
      else if (r.p === "WR" || r.p === "TE") bits.push(`${fmt(c.wy ?? 0)} rec yds`);
      else if (c.sks) bits.push(`${fmt(c.sks)} sacks`);
      else if (c.dint) bits.push(`${c.dint} INT`);
      return { id: r.id, n: r.n, p: r.p, t: mainTeam(save, r.id, r.t), score, why: bits.join(", ") || `${r.exp} seasons` };
    })
    .filter((x) => x.score >= HOF_BAR * 0.7)
    .sort((a, b) => b.score - a.score)
    .slice(0, 15);
}

/** The yearly vote: up to five finalists over the bar get in. */
export function hofVote(save: RebuildSave): HofEntry[] {
  if (!save.hof) save.hof = [];
  if (save.hof.some((h) => h.s === save.season)) return [];
  const fin = hofFinalists(save);
  const top = fin[0]?.score ?? 1;
  const cls: HofEntry[] = [];
  for (const f of fin) {
    const vote = Math.min(100, Math.round((f.score / Math.max(top, HOF_BAR * 1.3)) * 100));
    if (cls.length >= 5 || f.score < HOF_BAR || vote < 80) continue;
    cls.push({ id: f.id, n: f.n, p: f.p, s: save.season, t: f.t, why: f.why, vote });
  }
  save.hof.push(...cls);
  if (cls.length) addNews(save, { k: "hof", big: 1, p: cls.map((c) => c.id), txt: `Hall of Fame class of ${save.season}: ${cls.map((c) => c.n).join(", ")}.` });
  return cls;
}

/** Ring of Honor: AI teams induct their greats when they retire (6+ seasons with the team, strong legacy). */
export function ringInductions(save: RebuildSave, retired: { id: string; n: string; p: Pos; t: number }[]) {
  if (!save.ring) save.ring = [];
  for (const r of retired) {
    const t = mainTeam(save, r.id, r.t);
    if (t < 0 || t === save.team || save.ring.some((x) => x.id === r.id && x.t === t)) continue;
    const seasons = (save.career?.[r.id] ?? []).filter((c) => c.t === t).length;
    if (seasons < 7 || legacyScore(save, r.id, r.p) < 110) continue;
    save.ring.push({ id: r.id, n: r.n, p: r.p, t, s: save.season });
    addNews(save, { k: "hof", t: [t], p: [r.id], txt: `The ${save.teams[t]?.nick} will add ${r.n} to their Ring of Honor.` });
  }
}

/** You induct a former player of your team. */
export function induct(save: RebuildSave, id: string): { ok: boolean; why?: string } {
  if (!save.ring) save.ring = [];
  if (save.ring.some((x) => x.id === id && x.t === save.team)) return { ok: false, why: "He's already in." };
  const r = save.retired.find((x) => x.id === id);
  if (!r) return { ok: false, why: "Only retired players can go in." };
  if (!(save.career?.[id] ?? []).some((c) => c.t === save.team)) return { ok: false, why: "He never played for your team in this league." };
  save.ring.push({ id, n: r.n, p: r.p, t: save.team, s: save.season, you: 1 });
  addNews(save, { k: "you", t: [save.team], p: [id], txt: `${r.n} joins the ${save.teams[save.team]?.nick} Ring of Honor.` });
  return { ok: true };
}

/** A team's history: every season in the save, titles, best seasons. */
export function teamHistory(save: RebuildSave, t: number) {
  const seasons = (save.history ?? []).map((h) => {
    const r = h.rows.find((x) => x.t === t);
    return { s: h.s, w: r?.w ?? 0, l: r?.l ?? 0, ties: r?.ties ?? 0, finish: h.finish[t] ?? 0, champ: h.champ === t };
  });
  const titles = seasons.filter((x) => x.champ).map((x) => x.s);
  const playoffs = seasons.filter((x) => x.finish >= 1).length;
  const w = seasons.reduce((s, x) => s + x.w, 0);
  const l = seasons.reduce((s, x) => s + x.l, 0);
  const awards = (save.awards ?? []).filter((a) => a.t === t && a.k !== "opow" && a.k !== "dpow" && a.k !== "rpow" && a.k !== "ap1");
  return { seasons: [...seasons].reverse(), titles, playoffs, w, l, awards: awards.map((a) => ({ ...a, label: AWARD_LABEL[a.k] })), ring: (save.ring ?? []).filter((x) => x.t === t) };
}
