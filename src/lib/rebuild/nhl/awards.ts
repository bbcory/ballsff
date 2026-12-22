/**
 * Rebuild NHL — awards, the races for them, milestones and the record book. Pure.
 * Every award is worked out from the season's stats; the record book is the real one (checked
 * Dec 2026), and career totals start from each player's real career.
 */
import { note, pushNews, say } from "./news";
import { room } from "./people";
import { playerMap, standings, type GameReport, type HSave } from "./season";
import { isF, pts, svPct, gaa, type HPlayer, type HStat, type HTeam } from "./types";

export type AwardKey = "hart" | "ross" | "rocket" | "norris" | "vezina" | "calder" | "selke" | "adams" | "smythe";
export const AWARDS: Record<AwardKey, { n: string; for: string }> = {
  hart: { n: "Hart", for: "Most valuable player" },
  ross: { n: "Art Ross", for: "Most points" },
  rocket: { n: "Rocket Richard", for: "Most goals" },
  norris: { n: "Norris", for: "Best defenseman" },
  vezina: { n: "Vezina", for: "Best goalie" },
  calder: { n: "Calder", for: "Best rookie" },
  selke: { n: "Selke", for: "Best defensive forward" },
  adams: { n: "Jack Adams", for: "Coach of the year" },
  smythe: { n: "Conn Smythe", for: "Playoff MVP" },
};
export interface Winner {
  /** Player id ("" for a coach). */
  id: string;
  n: string;
  t: number;
  /** His line, as text. */
  l: string;
}
export type YearAwards = Partial<Record<AwardKey, Winner>> & { stars?: Winner[] };

export const statText = (p: Pick<HPlayer, "p">, s: HStat | undefined): string => (!s?.gp ? "" : p.p === "G" ? `${s.w ?? 0}-${s.l ?? 0}-${s.otl ?? 0}, ${svPct(s).toFixed(3).replace(/^0/, "")}, ${gaa(s).toFixed(2)}` : `${s.g ?? 0} G, ${s.a ?? 0} A, ${pts(s)} P`);

const isRookie = (save: HSave, p: HPlayer) => p.exp === 0 && (save.pre[p.id]?.gp ?? 0) < 26 && !(save.car[p.id]?.length) && p.age <= 26;

/** The leaders for an award right now, best first. */
export function race(save: HSave, k: AwardKey, n = 5): { p: HPlayer; s: HStat; v: number }[] {
  const map = playerMap(save);
  const rows = standings(save);
  const src = k === "smythe" ? save.post : save.stats;
  let most = 0;
  for (const s of Object.values(src)) most = Math.max(most, s.gp ?? 0);
  const out: { p: HPlayer; s: HStat; v: number }[] = [];
  for (const [id, s] of Object.entries(src)) {
    const p = map.get(id);
    const gp = s.gp ?? 0;
    if (!p || !gp) continue;
    const r = p.t >= 0 ? rows[p.t] : undefined;
    const win = r?.gp ? r.pts / (r.gp * 2) - 0.55 : 0;
    const sk = pts(s);
    // Goals saved against a .895 goalie facing the same shots.
    const gsaa = (s.sa ?? 0) * 0.105 - (s.ga ?? 0);
    let v = -1;
    if (k === "ross") v = p.p === "G" ? -1 : sk + (s.g ?? 0) / 1000;
    else if (k === "rocket") v = p.p === "G" ? -1 : (s.g ?? 0) + sk / 1000;
    else if (k === "hart") v = p.p === "G" ? (gp >= most * 0.5 ? gsaa * 1.75 + win * 60 : -1) : (sk + (s.g ?? 0) * 0.25) * (p.p === "D" ? 1.08 : 1) * (1 + win * 0.9);
    else if (k === "norris") v = p.p === "D" && gp >= most * 0.55 ? sk + ((p.a.dfs ?? 60) - 70) * 1.1 + (s.toi ?? 0) / gp / 60 + (s.pm ?? 0) * 0.3 : -1;
    else if (k === "vezina") v = p.p === "G" && gp >= most * 0.4 ? gsaa + (s.w ?? 0) * 0.35 + (s.so ?? 0) : -1;
    else if (k === "calder") v = isRookie(save, p) ? (p.p === "G" ? gsaa * 1.2 + gp * 0.4 : sk + (p.p === "D" ? 10 : 0)) : -1;
    else if (k === "selke") v = isF(p.p) && gp >= most * 0.55 ? ((p.a.dfs ?? 60) - 60) * 2.4 + Math.min(sk, 80) * 0.14 + (s.tk ?? 0) * 0.15 + ((s.fow ?? 0) / Math.max(1, (s.fow ?? 0) + (s.fol ?? 0)) - 0.5) * 30 + (s.shg ?? 0) * 2 : -1;
    else if (k === "smythe") v = p.p === "G" ? gsaa * 1.6 + (s.w ?? 0) * 1.6 : sk + (s.g ?? 0) * 0.4 + (s.gwg ?? 0);
    if (v > 0) out.push({ p, s, v });
  }
  return out.sort((a, b) => b.v - a.v).slice(0, n);
}

/** Hand everything out. Call when the Cup is won, before the season's stats are cleared. */
export function giveAwards(save: HSave): YearAwards {
  const y: YearAwards = {};
  const used = (p: HPlayer, s: HStat): Winner => ({ id: p.id, n: p.n, t: p.t, l: statText(p, s) });
  for (const k of ["hart", "ross", "rocket", "norris", "vezina", "calder", "selke"] as const) {
    const w = race(save, k, 1)[0];
    if (w) y[k] = used(w.p, w.s);
  }
  // Playoff MVP comes from the champion.
  const champ = save.po?.champ ?? -1;
  const sm = race(save, "smythe", 60).find((x) => x.p.t === champ);
  if (sm) y.smythe = used(sm.p, sm.s);
  // Coach of the year: the biggest jump on last season (or on the middle of the league in year one).
  const last = save.history.length ? save.history[save.history.length - 1] : undefined;
  const rows = standings(save);
  const best = rows.map((r) => ({ t: r.t, v: r.pts * 0.6 + (r.pts - (last?.rows[r.t]?.[0] ?? 92)) })).sort((a, b) => b.v - a.v)[0];
  if (best) y.adams = { id: "", n: save.coaches[best.t]?.n ?? "", t: best.t, l: `${rows[best.t]?.pts} points` };
  // First All-Star team: three forwards, two defensemen, a goalie.
  const hart = race(save, "hart", 80);
  const f = (["L", "C", "R"] as const).map((pos) => hart.find((x) => x.p.p === pos)).filter(Boolean) as { p: HPlayer; s: HStat }[];
  y.stars = [...f, ...race(save, "norris", 2), ...race(save, "vezina", 1)].map((x) => used(x.p, x.s));
  (save.awards ??= {})[save.season] = y;
  const mine = (Object.keys(AWARDS) as AwardKey[]).filter((k) => y[k]?.t === save.team);
  for (const k of ["hart", "vezina", "norris", "calder", "smythe"] as const) {
    const w = y[k];
    if (w) pushNews(save, note(save, "award", `${w.n} (${(save.teams[w.t] as HTeam | undefined)?.ab ?? ""}) wins the ${AWARDS[k].n}: ${w.l}.`, w.t, w.id));
  }
  if (mine.length) pushNews(save, note(save, "you", `Your team takes home ${mine.length} award${mine.length === 1 ? "" : "s"}: ${mine.map((k) => AWARDS[k].n).join(", ")}.`, save.team));
  return y;
}

// ---------------------------------------------------------------- the record book

export type RecKey = "g" | "a" | "p" | "dg" | "dp" | "rg" | "rp" | "w" | "so";
export const SEASON_RECORDS: { k: RecKey; label: string; v: number; who: string }[] = [
  { k: "g", label: "Goals", v: 92, who: "Wayne Gretzky, 1981-82" },
  { k: "a", label: "Assists", v: 163, who: "Wayne Gretzky, 1985-86" },
  { k: "p", label: "Points", v: 215, who: "Wayne Gretzky, 1985-86" },
  { k: "dg", label: "Goals by a defenseman", v: 48, who: "Paul Coffey, 1985-86" },
  { k: "dp", label: "Points by a defenseman", v: 139, who: "Bobby Orr, 1970-71" },
  { k: "rg", label: "Goals by a rookie", v: 76, who: "Teemu Selanne, 1992-93" },
  { k: "rp", label: "Points by a rookie", v: 132, who: "Teemu Selanne, 1992-93" },
  { k: "w", label: "Wins by a goalie", v: 48, who: "Martin Brodeur and Braden Holtby" },
  { k: "so", label: "Shutouts", v: 22, who: "George Hainsworth, 1928-29" },
];
export const CAREER_RECORDS: { k: "g" | "a" | "p" | "gp" | "w" | "so"; label: string; v: number; who: string }[] = [
  { k: "g", label: "Goals", v: 929, who: "Alex Ovechkin" },
  { k: "a", label: "Assists", v: 1963, who: "Wayne Gretzky" },
  { k: "p", label: "Points", v: 2857, who: "Wayne Gretzky" },
  { k: "gp", label: "Games", v: 1779, who: "Patrick Marleau" },
  { k: "w", label: "Wins", v: 691, who: "Martin Brodeur" },
  { k: "so", label: "Shutouts", v: 125, who: "Martin Brodeur" },
];
export interface Book {
  /** Season records broken in the save. */
  sea: Partial<Record<RecKey, { v: number; n: string; s: number }>>;
  /** Players of note who have retired: the Hall of Fame. */
  hall: { n: string; s: number; l: string; t: number }[];
}
export const book = (save: HSave): Book => (save.book ??= { sea: {}, hall: [] });

/** Career totals to today, this season included. */
export function careerOf(save: HSave, id: string): HStat {
  const out: HStat = {};
  const add = (s: HStat | undefined) => {
    if (s) for (const [k, v] of Object.entries(s)) (out as Record<string, number>)[k] = ((out as Record<string, number>)[k] ?? 0) + (v as number);
  };
  add(save.pre[id]);
  for (const x of save.car[id] ?? []) add(x[2]);
  // `pre` is his real career up to this season; the season in progress is in `stats` until it goes on his card.
  if (save.phase !== "offseason") add(save.stats[id]);
  return out;
}

const STEPS: { k: "g" | "p" | "gp" | "w"; at: number[]; word: string }[] = [
  { k: "g", at: [200, 300, 400, 500, 600, 700, 800, 900, 1000], word: "goals" },
  { k: "p", at: [500, 1000, 1500, 2000], word: "points" },
  { k: "gp", at: [1000, 1500], word: "games" },
  { k: "w", at: [200, 300, 400, 500, 600], word: "wins" },
];
/** After a night's games: career milestones, big performances and season records. */
export function nightNews(save: HSave, reports: GameReport[]) {
  const map = playerMap(save);
  const b = book(save);
  for (const r of reports) {
    if (r.g.po) {
      for (const s of [0, 1] as const) for (const [id, l] of Object.entries(r.box.sk[s])) if ((l.g ?? 0) >= 3) say3(save, r, s, id, l.g as number);
      continue;
    }
    for (const s of [0, 1] as const) {
      const t = s === 0 ? r.g.h : r.g.a;
      for (const [id, l] of [...Object.entries(r.box.sk[s]), ...Object.entries(r.box.gl[s])]) {
        const p = map.get(id);
        if (!p || !l.gp) continue;
        const mine = t === save.team;
        if ((l.g ?? 0) >= (mine ? 3 : 4)) say3(save, r, s, id, l.g as number);
        if (!(l.g || l.a || l.w || p.gpn % 500 === 0)) continue;
        const c = careerOf(save, id);
        const inc = { g: l.g ?? 0, p: pts(l), gp: 1, w: l.w ?? 0 };
        const now = { g: c.g ?? 0, p: pts(c), gp: c.gp ?? 0, w: c.w ?? 0 };
        for (const st of STEPS) {
          if (st.k === "w" ? p.p !== "G" : p.p === "G" && st.k !== "gp") continue;
          const hit = st.at.find((x) => now[st.k] >= x && now[st.k] - inc[st.k] < x);
          if (hit) pushNews(save, note(save, "league", say(save, `ms:${id}:${st.k}:${hit}`, [`${p.n} (${save.teams[t]?.ab}) reaches ${hit.toLocaleString("en-US")} career ${st.word}.`, `Number ${hit.toLocaleString("en-US")}: ${p.n} (${save.teams[t]?.ab}) gets there in career ${st.word}.`, `${hit.toLocaleString("en-US")} career ${st.word} for ${p.n} of the ${save.teams[t]?.nick}.`]), t, id));
        }
        const sea = save.stats[id];
        if (!sea) continue;
        const marks: [RecKey, number, number][] = p.p === "G" ? [["w", sea.w ?? 0, l.w ?? 0], ["so", sea.so ?? 0, l.so ?? 0]] : [["g", sea.g ?? 0, l.g ?? 0], ["a", sea.a ?? 0, l.a ?? 0], ["p", pts(sea), pts(l)], ...(p.p === "D" ? ([["dg", sea.g ?? 0, l.g ?? 0], ["dp", pts(sea), pts(l)]] as [RecKey, number, number][]) : []), ...(isRookie(save, p) ? ([["rg", sea.g ?? 0, l.g ?? 0], ["rp", pts(sea), pts(l)]] as [RecKey, number, number][]) : [])];
        for (const [k, v, add] of marks) {
          const rec = SEASON_RECORDS.find((x) => x.k === k) as (typeof SEASON_RECORDS)[number];
          const top = b.sea[k]?.v ?? rec.v;
          if (add && v > top) {
            if (v - add <= top || b.sea[k]?.n !== p.n) pushNews(save, note(save, "league", `A record falls. ${p.n} (${save.teams[t]?.ab}) now has ${v}: ${rec.label.toLowerCase()} in a season. The mark was ${top}.`, t, id));
            b.sea[k] = { v, n: p.n, s: save.season };
          }
        }
      }
    }
  }
}
function say3(save: HSave, r: GameReport, s: 0 | 1, id: string, n: number) {
  const p = playerMap(save).get(id);
  const t = s === 0 ? r.g.h : r.g.a;
  const o = save.teams[s === 0 ? r.g.a : r.g.h] as HTeam;
  if (!p) return;
  const word = n === 3 ? "a hat trick" : `${n} goals`;
  pushNews(save, note(save, "game", say(save, `ht:${r.g.id}:${id}`, [`${p.n} has ${word} against the ${o.nick}.`, `Hats on the ice: ${p.n} scores ${n} against the ${o.nick}.`, `${n} for ${p.n} (${save.teams[t]?.ab}) in a ${Math.max(...r.box.score)}-${Math.min(...r.box.score)} game with the ${o.nick}.`]), t, id));
}

/** Monday morning: the three stars of the week, league-wide. */
export function weekStars(save: HSave) {
  const st = room(save);
  const now: Record<string, [number, number]> = {};
  for (const [id, s] of Object.entries(save.stats)) if (s.g || s.a) now[id] = [s.g ?? 0, s.a ?? 0];
  if (st.week) {
    const map = playerMap(save);
    const top = Object.entries(now)
      .map(([id, [g, a]]) => ({ id, g: g - (st.week?.[id]?.[0] ?? 0), a: a - (st.week?.[id]?.[1] ?? 0) }))
      .sort((x, y) => y.g * 1.2 + y.a - x.g * 1.2 - x.a)
      .slice(0, 3)
      .filter((x) => x.g + x.a >= 4);
    const word = (x: { id: string; g: number; a: number }) => `${map.get(x.id)?.n} (${save.teams[map.get(x.id)?.t ?? 0]?.ab}, ${x.g} G, ${x.a} A)`;
    if (top.length === 3) pushNews(save, note(save, "award", `Stars of the week: ${top.map(word).join(", ")}.`, map.get(top[0]?.id ?? "")?.t, top[0]?.id));
  }
  st.week = now;
}

/** Players who retired with a career worth remembering go into the Hall. */
export function induct(save: HSave, retired: { id: string; n: string; t: number }[]) {
  const b = book(save);
  for (const r of retired) {
    const c = careerOf(save, r.id);
    const goalie = (c.sa ?? 0) > 0 || (c.w ?? 0) > 0;
    const p = pts(c);
    if (goalie ? (c.w ?? 0) >= 380 : p >= 1000 || (c.g ?? 0) >= 500) {
      b.hall.push({ n: r.n, s: save.season, t: r.t, l: goalie ? `${c.w} wins, ${c.so ?? 0} shutouts` : `${c.gp} games, ${c.g ?? 0} goals, ${p} points` });
      pushNews(save, note(save, "league", `${r.n} is headed to the Hall of Fame.`, r.t >= 0 ? r.t : undefined));
    }
  }
}
