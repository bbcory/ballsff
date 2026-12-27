/**
 * Rebuild NBA — the season's set pieces: the Cup (group nights in November, a knockout week in
 * December, 80 scheduled games plus two so everyone still plays 82), All-Star weekend, and the
 * buyout market after the trade deadline.
 */
import { makeRng, mixSeed } from "../../games/rng";
import { DAY } from "./cba";
import { NGameSim } from "./engine";
import { makeSchedule, standings } from "./league";
import { makeDeal, signPlayer, waive } from "./office";
import { buildSide } from "./rotation";
import { isUser, byId, lastYear, per, pushInbox, pushNews, rosterOf, salaryIn, type NbaSave } from "./save";
import { minSalary, ROSTER_MAX } from "./cba";
import { BX, type NGame, type NPlayer } from "./types";
import { ownSort } from "./own-sort";

/** Cup dates: group games between these days, then the knockout week. */
export const CUP = { from: 32, to: 63, gap: [66, 78] as [number, number], qf: 69, sf: 73, final: 77, fill: [70, 75] as [number, number] };

// ---------------------------------------------------------------- the Cup

/** A new season's schedule, with the Cup built in when the league plays one. */
export function seasonSetup(save: NbaSave) {
  delete save.asg;
  delete save.dl;
  delete save.bo;
  delete save.cup;
  if (!save.lg.cupOn) return;
  const rng = makeRng(mixSeed(save.seed, `cup:${save.season}`));
  const last = save.hist[save.hist.length - 1];
  const groups: number[][] = [];
  for (const conf of [0, 1]) {
    // Drawn from pots by last season's record, so every group has a good team and a bad one.
    const teams = save.teams
      .map((_, t) => t)
      .filter((t) => save.teams[t]!.conf === conf)
      .sort((a, b) => (last?.rec[b]?.[0] ?? 41) - (last?.rec[a]?.[0] ?? 41));
    const three: number[][] = [[], [], []];
    for (let i = 0; i < teams.length; i += 3) rng.shuffle(teams.slice(i, i + 3)).forEach((t, k) => three[(k + i) % 3]!.push(t));
    groups.push(...three);
  }
  save.cup = { groups };
  save.games = makeSchedule(save, save.season, 80, [CUP.gap], save.nid);
  // One meeting between each pair in a group is a Cup game, moved into the group window if it isn't there already.
  const busy = new Map<number, Set<number>>();
  const on = (d: number) => busy.get(d) ?? (busy.set(d, new Set()), busy.get(d)!);
  for (const g of save.games) on(g.d).add(g.h).add(g.a);
  for (const grp of groups)
    for (let i = 0; i < grp.length; i++)
      for (let j = i + 1; j < grp.length; j++) {
        const [a, b] = [grp[i]!, grp[j]!];
        const meets = save.games.filter((g) => (g.h === a && g.a === b) || (g.h === b && g.a === a));
        let g = meets.find((x) => x.d >= CUP.from && x.d <= CUP.to);
        if (!g) {
          g = meets[0];
          if (!g) continue;
          const days = rng.shuffle(Array.from({ length: CUP.to - CUP.from + 1 }, (_, k) => CUP.from + k));
          const day = days.find((d) => !on(d).has(a) && !on(d).has(b));
          if (day === undefined) continue;
          on(g.d).delete(a);
          on(g.d).delete(b);
          g.d = day;
          on(day).add(a).add(b);
        }
        g.k = "cup";
      }
  save.games.sort((x, y) => x.d - y.d || x.id - y.id);
}

export interface CupRow {
  t: number;
  w: number;
  l: number;
  pd: number;
}
export function cupTable(save: NbaSave, grp: number[]): CupRow[] {
  const rows = grp.map((t) => ({ t, w: 0, l: 0, pd: 0 }));
  const h2h = new Map<string, number>();
  for (const g of save.games) {
    if (g.k !== "cup" || g.hs === undefined) continue;
    const H = rows.find((r) => r.t === g.h);
    const A = rows.find((r) => r.t === g.a);
    if (!H || !A) continue;
    const m = g.hs - g.as!;
    H.pd += m;
    A.pd -= m;
    const [W, L] = m > 0 ? [H, A] : [A, H];
    W.w++;
    L.l++;
    h2h.set(`${W.t}:${L.t}`, 1);
  }
  return ownSort(rows, (a, b) => b.w - a.w || a.l - b.l || (h2h.get(`${b.t}:${a.t}`) ?? 0) - (h2h.get(`${a.t}:${b.t}`) ?? 0) || b.pd - a.pd);
}

function addGames(save: NbaSave, list: Omit<NGame, "id">[]) {
  for (const g of list) save.games.push({ id: save.nid++, ...g });
  save.games.sort((x, y) => x.d - y.d || x.id - y.id);
}
const winnerOf = (g: NGame) => (g.hs! > g.as! ? g.h : g.a);

function cupStep(save: NbaSave) {
  const cup = save.cup;
  if (!cup || cup.done) return;
  const ko = save.games.filter((g) => g.k === "cupko");
  if (save.day === CUP.gap[0] - 1 && !ko.length) {
    const rows = standings(save);
    const qf: Omit<NGame, "id">[] = [];
    const in8: number[] = [];
    for (const conf of [0, 1]) {
      const tables = cup.groups.slice(conf * 3, conf * 3 + 3).map((g) => cupTable(save, g));
      const wins = tables.map((t) => t[0]!).sort((a, b) => b.w - a.w || b.pd - a.pd);
      const wild = tables.map((t) => t[1]!).sort((a, b) => b.w - a.w || b.pd - a.pd)[0]!;
      const s = [...wins.map((x) => x.t), wild.t];
      in8.push(...s);
      qf.push({ d: CUP.qf + conf, h: s[0]!, a: s[3]!, k: "cupko", rd: 1, sr: conf * 2 }, { d: CUP.qf + conf, h: s[1]!, a: s[2]!, k: "cupko", rd: 1, sr: conf * 2 + 1 });
    }
    addGames(save, qf);
    if (in8.includes(save.team)) pushInbox(save, { k: "league", t: "You're through to the Cup quarterfinals", x: "Lose and you're out. The players on the winning team get a bonus, and the owner gets a trophy." });
    // Everyone else gets two regular games so the season still comes to 82.
    const rng = makeRng(mixSeed(save.seed, `cupfill:${save.season}`));
    const rest = rng.shuffle(save.teams.map((_, t) => t).filter((t) => !in8.includes(t)));
    const half = rest.length / 2;
    const fill: Omit<NGame, "id">[] = [];
    for (let i = 0; i < half; i++) {
      fill.push({ d: CUP.fill[0], h: rest[i]!, a: rest[i + half]! });
      fill.push({ d: CUP.fill[1], h: rest[half + ((i + 1) % half)]!, a: rest[i]! });
    }
    addGames(save, fill);
    pushNews(save, { k: "league", t: "The Cup's final eight is set", x: in8.map((t) => save.teams[t]!.n).join(", ") + "." });
    void rows;
    return;
  }
  const r1 = ko.filter((g) => g.rd === 1);
  const r2 = ko.filter((g) => g.rd === 2);
  if (r1.length === 4 && r1.every((g) => g.hs !== undefined) && !r2.length) {
    const w = r1.sort((a, b) => a.sr! - b.sr!).map(winnerOf);
    const l = r1.map((g) => (winnerOf(g) === g.h ? g.a : g.h));
    addGames(save, [
      { d: CUP.sf, h: w[0]!, a: w[1]!, k: "cupko", rd: 2, sr: 0 },
      { d: CUP.sf, h: w[2]!, a: w[3]!, k: "cupko", rd: 2, sr: 1 },
      { d: CUP.fill[1], h: l[0]!, a: l[1]! },
      { d: CUP.fill[1], h: l[2]!, a: l[3]! },
    ]);
    return;
  }
  const fin = save.games.find((g) => g.k === "cupf");
  if (r2.length === 2 && r2.every((g) => g.hs !== undefined) && !fin) {
    addGames(save, [{ d: CUP.final, h: winnerOf(r2[0]!), a: winnerOf(r2[1]!), k: "cupf" }]);
    return;
  }
  if (fin?.hs !== undefined) {
    const t = winnerOf(fin);
    cup.champ = t;
    cup.done = 1;
    const box = save.box[fin.id];
    const lines = box ? (t === fin.h ? box.hl : box.al) : [];
    const top = [...lines].sort((a, b) => score(b) - score(a))[0];
    const mvp = top ? save.players[top[BX.i]!] : undefined;
    if (mvp) {
      cup.mvp = mvp.id;
      (mvp.hon ??= []).push(`${save.season} Cup MVP`);
    }
    for (const p of rosterOf(save, t)) p.mo = Math.min(100, p.mo + 4);
    if (t === save.team) save.job.trust = Math.min(100, save.job.trust + 6);
    const lost = t === fin.h ? fin.a : fin.h;
    pushNews(save, { k: "league", t: `${save.teams[t]!.n} win the Cup`, x: `They beat the ${save.teams[lost]!.n} ${Math.max(fin.hs, fin.as!)}-${Math.min(fin.hs, fin.as!)}.${mvp && top ? ` ${mvp.n} is the MVP with ${top[BX.pts]} points.` : ""}`, tm: t });
  }
}
const score = (l: number[]) => l[BX.pts]! + (l[BX.orb]! + l[BX.drb]!) * 0.8 + l[BX.ast]! * 1.1 + (l[BX.stl]! + l[BX.blk]!) * 1.5;

// ---------------------------------------------------------------- All-Star weekend

/** The day the teams are named. */
export const ASG_NAMED = 121;

function starScore(save: NbaSave, p: NPlayer): number {
  const s = p.s;
  const g = Math.max(1, s.gp);
  return (s.pts + (s.orb + s.drb) * 0.7 + s.ast * 1.1 + (s.stl + s.blk) * 1.3) / g + (standings(save)[p.t]!.pct - 0.5) * 9 + p.ovr * 0.12;
}

function allStar(save: NbaSave) {
  if (save.day === ASG_NAMED && !save.asg) {
    const teams = [0, 1].map((conf) => {
      const list = save.players.filter((p) => p.t >= 0 && save.teams[p.t]!.conf === conf && p.s.gp >= 25 && !(p.inj && p.inj.d > 14)).sort((a, b) => starScore(save, b) - starScore(save, a));
      return list.slice(0, 12).map((p) => p.id);
    });
    save.asg = { teams };
    for (const id of teams.flat()) (byId(save, id)!.hon ??= []).push(`${save.season} All-Star`);
    const mine = teams.flat().map((id) => byId(save, id)!).filter((p) => p.t === save.team);
    for (const p of mine) p.mo = Math.min(100, p.mo + 5);
    const snub = [0, 1].flatMap((conf) => save.players.filter((p) => p.t === save.team && save.teams[p.t]!.conf === conf && p.ovr >= 86 && !teams.flat().includes(p.id) && !p.inj))[0];
    pushNews(save, { k: "league", t: "All-Star teams are out", x: mine.length ? `Your All-Star${mine.length > 1 ? "s" : ""}: ${mine.map((p) => p.n).join(", ")}.` : snub ? `None of your players made it. ${snub.n} has a case.` : "None of your players made it." });
    return;
  }
  if (save.day !== DAY.asgFrom + 2 || !save.asg || save.asg.score) return;
  const asg = save.asg;
  const rng = makeRng(mixSeed(save.seed, `asg:${save.season}`));
  const pick = (ids: string[]) => ids.map((id) => byId(save, id)).filter((p): p is NPlayer => !!p && !p.inj);
  const east = pick(asg.teams[0]!);
  const west = pick(asg.teams[1]!);
  const idx = new Map(save.players.map((p, i) => [p, i]));
  const side = (t: number, l: NPlayer[]) => buildSide(t, l, (p) => idx.get(p) ?? -1, null, { pace: 2, three: 2, defB: -0.09, offB: 0.09 });
  if (east.length >= 8 && west.length >= 8) {
    const res = new NGameSim(side(0, east), side(1, west), mixSeed(save.seed, `asg:${save.season}`), { neutral: true }).runAll();
    asg.score = [res.hs, res.as];
    const lines = res.hs > res.as ? res.hl : res.al;
    const top = [...lines].sort((a, b) => score(b) - score(a))[0];
    const mvp = top ? save.players[top[BX.i]!] : undefined;
    if (mvp && top) {
      asg.mvp = { id: mvp.id, x: `${top[BX.pts]} points, ${top[BX.orb]! + top[BX.drb]!} rebounds, ${top[BX.ast]} assists` };
      (mvp.hon ??= []).push(`${save.season} All-Star MVP`);
    }
  }
  // Saturday night: the three-point contest (25 shots a round, money balls count two) and the dunk contest.
  const healthy = save.players.filter((p) => p.t >= 0 && !p.inj && p.s.gp >= 25);
  const shooters = [...healthy].sort((a, b) => b.a.tp * 1.5 + b.s.tpm / b.s.gp * 4 - (a.a.tp * 1.5 + a.s.tpm / a.s.gp * 4)).slice(0, 8);
  const round = (p: NPlayer) => {
    let n = 0;
    for (let i = 0; i < 25; i++) if (rng.next() < 0.5 + (p.a.tp - 75) * 0.008) n += i % 5 === 4 ? 2 : 1;
    return n;
  };
  const final = shooters.map((p) => ({ p, v: round(p) })).sort((a, b) => b.v - a.v).slice(0, 3).map((x) => ({ p: x.p, v: round(x.p) })).sort((a, b) => b.v - a.v);
  if (final[0]) {
    asg.three = { id: final[0].p.id, x: `${final[0].v} in the final round${final[1] ? `, ${final[0].v - final[1].v || "a tiebreak"} ahead of ${final[1].p.n}` : ""}` };
    (final[0].p.hon ??= []).push(`${save.season} Three-Point Champion`);
  }
  const dunk = [...healthy].filter((p) => p.age <= 27).sort((a, b) => b.a.ath - a.a.ath).slice(0, 4).map((p) => ({ p, v: Math.min(100, Math.round(82 + (p.a.ath - 80) * 0.5 + rng.normal() * 6)) })).sort((a, b) => b.v - a.v);
  if (dunk[0]) {
    asg.dunk = { id: dunk[0].p.id, x: `${dunk[0].v} out of 100 on his two final dunks` };
    (dunk[0].p.hon ??= []).push(`${save.season} Dunk Champion`);
  }
  if (asg.score) pushNews(save, { k: "league", t: `${asg.score[0] > asg.score[1] ? "East" : "West"} win the All-Star Game ${Math.max(...asg.score)}-${Math.min(...asg.score)}`, x: asg.mvp ? `${byId(save, asg.mvp.id)?.n} is the MVP: ${asg.mvp.x}.` : "" });
}

// ---------------------------------------------------------------- buyouts

function buyouts(save: NbaSave) {
  const pool = (save.bo ??= []);
  if (save.day > DAY.deadline + 1 && save.day <= DAY.buyout - 3) {
    const rng = makeRng(mixSeed(save.seed, `bo:${save.season}:${save.day}`));
    if (rng.next() < 0.45) {
      const out = save.players.filter((p) => p.t >= 0 && p.t !== save.team && p.c && !p.c.k && lastYear(p) === save.season && p.age >= 30 && p.ovr >= 72 && p.ovr <= 83 && !p.inj && save.fo[p.t]!.mode === "rebuild");
      const p = out.length ? rng.pick(out) : undefined;
      if (p) {
        const from = p.t;
        const sal = salaryIn(p, save.season);
        waive(save, p.id);
        p.ls = sal;
        pool.push({ id: p.id, by: save.day + 2 });
        const room = rosterOf(save, save.team).filter((x) => x.r !== "tw").length < ROSTER_MAX;
        const x = `The ${save.teams[from]!.n} let him go so he can chase a ring. He'll sign for the minimum in the next two days.`;
        pushNews(save, { k: "sign", t: `${p.n} agrees to a buyout`, x, tm: from, p: p.id });
        if (p.ovr >= 76 && save.fo[save.team]!.mode !== "rebuild") pushInbox(save, { k: "contract", t: `${p.n} was bought out`, x: `${x}${room ? "" : " You'd need to open a roster spot."}`, ref: p.id });
      }
    }
  }
  for (const b of [...pool]) {
    const p = byId(save, b.id);
    if (!p || p.t !== -1) {
      save.bo = save.bo!.filter((x) => x !== b);
      continue;
    }
    if (save.day < b.by) continue;
    save.bo = save.bo!.filter((x) => x !== b);
    const rows = standings(save);
    const to = save.teams
      .map((_, t) => t)
      .filter((t) => !isUser(save, t) && rosterOf(save, t).filter((x) => x.r !== "tw").length < ROSTER_MAX)
      .sort((a, c) => rows[c]!.pct - rows[a]!.pct)[0];
    if (to === undefined) continue;
    if (signPlayer(save, to, p.id, makeDeal(save, minSalary(save.cap, p.exp), 1, 0), "min").ok) pushNews(save, { k: "sign", t: `${p.n} signs with the ${save.teams[to]!.n}`, x: `He gave up ${per(p.s.pts, p.s.gp)} points a game on a losing team for a shot at a title.`, tm: to, p: p.id });
  }
}

/** Once a day during the regular season. */
export function dailyLeague(save: NbaSave) {
  cupStep(save);
  allStar(save);
  buyouts(save);
}
