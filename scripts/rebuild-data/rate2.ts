/**
 * Football overalls, the OVERALLS.md rule, from the raw files (see build.ts, RATE2=1).
 *
 * A player's number is what is known about HIM: his own numbers over five seasons (this one counts
 * most), how much he plays when he is healthy, how many seasons he has held a starting job, honors
 * (All-Pro and Pro Bowl, fading after 30), real pay where the list has it, and draft capital while
 * he is young. Today's ratings and the game's made-up pay are not used. A lineman gets about a tenth
 * from his team's line, a little from how his line did with and without him, and his own penalties.
 * Then the whole league stands in one line and the levels are handed out by count.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv } from "../games-data/csv";
import { STARTERS } from "../../src/lib/rebuild/positions";
import type { Pos } from "../../src/lib/rebuild/types";

export interface Man {
  id: string;
  name: string;
  pos: Pos;
  team: string;
  nick: string;
  pfr: string;
  age: number;
  exp: number;
  pick: number;
  status: string;
}
export interface Rated {
  ovr: number;
  parts: { prod: number; role: number; years: number; honors: number; pay: number; draft: number; other: number };
  allpro: number;
  probowls: number;
}

/** How much honors, this season, and (for men off the line) his side's points this season count. Chosen so team overalls still follow real results. */
const TUNE = { honors: 0.8, now: 4, unit: 0.15 };
const WEIGHT: Record<number, number> = { 2026: TUNE.now, 2025: 2, 2024: 1.2, 2023: 0.6, 2022: 0.35 };
const YEARS = Object.keys(WEIGHT).map(Number);
const num = (s: string | undefined) => {
  const v = Number(s);
  return Number.isFinite(v) ? v : 0;
};
const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / Math.max(1, v.length);
const sdOf = (v: number[]) => {
  const m = mean(v);
  return Math.sqrt(mean(v.map((x) => (x - m) ** 2))) || 1;
};
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const OFF: Pos[] = ["QB", "RB", "WR", "TE", "OT", "IOL"];
const isLine = (p: Pos) => p === "OT" || p === "IOL";

export function rate2(men: Man[], raw: string, here: string): Map<string, Rated> {
  const read = (f: string) => parseCsv(readFileSync(join(raw, f), "utf8"));

  // ---------- each man's seasons ----------
  type Line = Record<string, number>;
  const stats = new Map<number, Map<string, Line>>();
  const sackRate = new Map<string, number>(); // season|week|team
  const unit = new Map<string, { db: number; sk: number; car: number; epa: number }>();
  for (const y of YEARS) {
    const m = new Map<string, Line>();
    const g = new Map<string, { db: number; sk: number }>();
    for (const r of read(`stats_player_week_${y}.csv`)) {
      if (r.season_type !== "REG") continue;
      const a = m.get(r.player_id!) ?? {};
      for (const k of ["attempts", "sacks_suffered", "carries", "passing_epa", "rushing_epa", "passing_cpoe", "rushing_yards", "rushing_tds", "receiving_yards", "receiving_tds", "receiving_epa", "targets", "receptions", "def_sacks", "def_qb_hits", "def_tackles_for_loss", "def_fumbles_forced", "def_tackles_solo", "def_tackle_assists", "def_pass_defended", "def_interceptions", "fg_made", "fg_att", "pt_att", "pt_yards", "pt_inside_20", "penalties"])
        a[k] = (a[k] ?? 0) + num(r[k]) * (k === "passing_cpoe" ? num(r.attempts) : 1);
      m.set(r.player_id!, a);
      const key = `${y}|${r.week}|${r.team}`;
      const t = g.get(key) ?? { db: 0, sk: 0 };
      t.db += num(r.attempts) + num(r.sacks_suffered);
      t.sk += num(r.sacks_suffered);
      g.set(key, t);
      if (y >= 2025) {
        const u = unit.get(r.team!) ?? { db: 0, sk: 0, car: 0, epa: 0 };
        u.db += num(r.attempts) + num(r.sacks_suffered);
        u.sk += num(r.sacks_suffered);
        if (r.position === "RB") (u.car += num(r.carries)), (u.epa += num(r.rushing_epa));
        unit.set(r.team!, u);
      }
    }
    stats.set(y, m);
    for (const [k, t] of g) if (t.db) sackRate.set(k, t.sk / t.db);
  }

  // ---------- snaps ----------
  interface Season { games: number; off: number; def: number; st: number; offSnaps: number; defSnaps: number; weeks: Map<string, Set<number>> }
  const snaps = new Map<number, Map<string, Season>>();
  const teamWeeks = new Map<string, Set<number>>(); // season|team
  for (const y of YEARS) {
    const m = new Map<string, Season>();
    for (const r of read(`snap_counts_${y}.csv`)) {
      if (r.game_type !== "REG") continue;
      const tk = `${y}|${r.team}`;
      (teamWeeks.get(tk) ?? teamWeeks.set(tk, new Set()).get(tk))!.add(num(r.week));
      if (num(r.offense_snaps) + num(r.defense_snaps) + num(r.st_snaps) === 0) continue;
      const s = m.get(r.pfr_player_id!) ?? { games: 0, off: 0, def: 0, st: 0, offSnaps: 0, defSnaps: 0, weeks: new Map() };
      s.games++;
      s.off += num(r.offense_pct);
      s.def += num(r.defense_pct);
      s.st += num(r.st_pct);
      s.offSnaps += num(r.offense_snaps);
      s.defSnaps += num(r.defense_snaps);
      (s.weeks.get(r.team!) ?? s.weeks.set(r.team!, new Set()).get(r.team!))!.add(num(r.week));
      m.set(r.pfr_player_id!, s);
    }
    snaps.set(y, m);
  }

  // ---------- honors and pay ----------
  const draft = new Map(read("draft_picks.csv").filter((r) => r.gsis_id && r.gsis_id !== "NA").map((r) => [r.gsis_id!, r]));
  const key = (n: string) => n.toLowerCase().replace(/\b(jr|sr|ii|iii|iv|v)\b\.?/g, "").replace(/[^a-z]/g, "");
  const pay = new Map<string, number>();
  for (const l of readFileSync(join(here, "contracts-otc.txt"), "utf8").split("\n")) {
    if (!l || l.startsWith("#")) continue;
    const [pos, name, nick, apy] = l.split("|");
    pay.set(`${key(name!)}|${nick}`, num(apy));
    pay.set(`${key(name!)}|${pos}`, num(apy));
  }
  const apyOf = (p: Man) => pay.get(`${key(p.name)}|${p.nick}`) ?? pay.get(`${key(p.name)}|${p.pos === "OT" ? "T" : p.pos}`);

  // ---------- the line a man played on ----------
  const teams = [...unit.keys()];
  const sackZ = teams.map((t) => -unit.get(t)!.sk / Math.max(1, unit.get(t)!.db));
  const runZ = teams.map((t) => unit.get(t)!.epa / Math.max(1, unit.get(t)!.car));
  const unitZ = new Map(teams.map((t, i) => [t, ((sackZ[i]! - mean(sackZ)) / sdOf(sackZ) + (runZ[i]! - mean(runZ)) / sdOf(runZ)) / 2]));
  /** How much fewer sacks his team took in games he played than in games he missed (4 or more missed). */
  const withWithout = (pfr: string) => {
    let sum = 0, weight = 0;
    for (const y of YEARS) {
      const s = snaps.get(y)!.get(pfr);
      if (!s || s.weeks.size !== 1) continue;
      const [team, played] = [...s.weeks][0]!;
      const all = [...(teamWeeks.get(`${y}|${team}`) ?? [])];
      const rates = (ws: number[]) => ws.map((w) => sackRate.get(`${y}|${w}|${team}`)).filter((v): v is number => v != null);
      const on = rates(all.filter((w) => played.has(w))), off = rates(all.filter((w) => !played.has(w)));
      if (on.length < 4 || off.length < 4) continue;
      const n = Math.min(on.length, off.length);
      sum += (mean(off) - mean(on)) * n;
      weight += n;
    }
    return weight ? clamp(sum / weight / 0.03, -1, 1) * Math.min(1, weight / 8) : 0;
  };

  // ---------- one season of a man's own numbers: value and how much of a season it is ----------
  const value = (p: Man, y: number): { v: number; m: number } | null => {
    const a = stats.get(y)!.get(p.id);
    const s = snaps.get(y)!.get(p.pfr);
    const g = s?.games ?? 0;
    const full = y === 2026 ? 15 : 17;
    if (p.pos === "K") return a && a.fg_att! >= 8 ? { v: a.fg_made! / a.fg_att!, m: Math.min(1, a.fg_att! / 28) } : null;
    if (p.pos === "P") return a && a.pt_att! >= 15 ? { v: a.pt_yards! / a.pt_att! + 6 * (a.pt_inside_20! / a.pt_att!), m: Math.min(1, a.pt_att! / 55) } : null;
    if (p.pos === "QB") {
      if (!a || a.attempts! < 100) return null;
      const plays = a.attempts! + a.sacks_suffered! + a.carries!;
      const epa = a.passing_epa! + a.rushing_epa!;
      return { v: (epa / plays) * 4 + epa / Math.max(1, g) / 12 + a.passing_cpoe! / a.attempts! / 12 + a.rushing_yards! / Math.max(1, g) / 100, m: Math.min(1, a.attempts! / (full * 30)) };
    }
    if (!s || !g) return null;
    const off = s.offSnaps, def = s.defSnaps;
    const x = a ?? {};
    const n = (k: string) => x[k] ?? 0;
    if (p.pos === "RB") {
      const t = n("carries") + n("targets");
      return t >= 30 ? { v: (n("rushing_yards") + n("receiving_yards")) / g / 55 + (n("rushing_tds") + n("receiving_tds")) / g + 2 * ((n("rushing_epa") + n("receiving_epa")) / t), m: Math.min(1, t / 220) } : null;
    }
    if (p.pos === "WR" || p.pos === "TE") {
      if (off < 100) return null;
      return { v: n("receiving_yards") / off / 0.11 + n("receiving_yards") / g / 45 + (n("receiving_tds") / g) * 1.5 + n("receiving_epa") / Math.max(1, n("targets")), m: Math.min(1, off / 800) };
    }
    if (def < 100) return null;
    const per = (v: number) => (v / def) * 100;
    const m = Math.min(1, def / 700);
    if (p.pos === "EDGE" || p.pos === "IDL") return { v: per(n("def_sacks") + 0.45 * n("def_qb_hits") + 0.35 * n("def_tackles_for_loss") + 0.6 * n("def_fumbles_forced")), m };
    const tk = n("def_tackles_solo") + n("def_tackle_assists");
    if (p.pos === "LB") return { v: per(0.2 * tk + 0.6 * n("def_tackles_for_loss") + n("def_sacks") + 0.8 * n("def_pass_defended") + 2 * n("def_interceptions") + 0.6 * n("def_fumbles_forced")), m };
    if (p.pos === "CB") return { v: per(n("def_pass_defended") + 2 * n("def_interceptions") + 0.05 * tk), m };
    return { v: per(0.12 * tk + n("def_pass_defended") + 2 * n("def_interceptions") + 0.4 * n("def_tackles_for_loss")), m };
  };

  // Games a passer started and won, season by season: with his efficiency per play, what tells an MVP kind of year.
  const starts = new Map<string, { g: number; w: number }>();
  for (const g of read("games.csv")) {
    if (g.game_type !== "REG" || g.home_score === "" || g.home_score === "NA") continue;
    for (const [id, f, a] of [[g.home_qb_id!, num(g.home_score), num(g.away_score)], [g.away_qb_id!, num(g.away_score), num(g.home_score)]] as [string, number, number][]) {
      const k = `${g.season}:${id}`;
      const r = starts.get(k) ?? starts.set(k, { g: 0, w: 0 }).get(k)!;
      r.g++;
      r.w += f > a ? 1 : f === a ? 0.5 : 0;
    }
  }

  // Points for and against a game this season, team by team.
  const pf = new Map<string, number[]>(), pa = new Map<string, number[]>();
  for (const g of read("games.csv")) {
    if (g.season !== "2026" || g.game_type !== "REG" || g.home_score === "" || g.home_score === "NA") continue;
    for (const [t, f, a] of [[g.home_team!, num(g.home_score), num(g.away_score)], [g.away_team!, num(g.away_score), num(g.home_score)]] as [string, number, number][]) {
      (pf.get(t) ?? pf.set(t, []).get(t))!.push(f);
      (pa.get(t) ?? pa.set(t, []).get(t))!.push(a);
    }
  }
  const zMap = (m: Map<string, number[]>, sign: number) => {
    const t = [...m.keys()], v = t.map((k) => mean(m.get(k)!));
    return new Map(t.map((k, i) => [k, (sign * (v[i]! - mean(v))) / sdOf(v)]));
  };
  const scored = zMap(pf, 1), stopped = zMap(pa, -1);

  // ---------- put the parts together, position by position ----------
  const byPos = new Map<Pos, Man[]>();
  for (const p of men) (byPos.get(p.pos) ?? byPos.set(p.pos, []).get(p.pos)!).push(p);
  const out = new Map<string, Rated>();
  const score = new Map<string, number>();
  const cap = new Map<string, number>();
  const W: Record<Pos, { prod: number; role: number; years: number; honors: number; pay: number }> = {
    QB: { prod: 0.55, role: 0.12, years: 0.08, honors: 0.36, pay: 0.2 },
    RB: { prod: 0.45, role: 0.2, years: 0.08, honors: 0.32, pay: 0.15 },
    WR: { prod: 0.45, role: 0.18, years: 0.08, honors: 0.32, pay: 0.25 },
    TE: { prod: 0.45, role: 0.18, years: 0.08, honors: 0.25, pay: 0.2 },
    EDGE: { prod: 0.42, role: 0.15, years: 0.08, honors: 0.28, pay: 0.25 },
    IDL: { prod: 0.4, role: 0.18, years: 0.1, honors: 0.28, pay: 0.25 },
    LB: { prod: 0.3, role: 0.3, years: 0.15, honors: 0.3, pay: 0.2 },
    CB: { prod: 0.15, role: 0.3, years: 0.15, honors: 0.28, pay: 0.3 },
    S: { prod: 0.2, role: 0.3, years: 0.15, honors: 0.28, pay: 0.2 },
    OT: { prod: 0, role: 0.3, years: 0.2, honors: 0.4, pay: 0.35 },
    IOL: { prod: 0, role: 0.3, years: 0.25, honors: 0.45, pay: 0.35 },
    K: { prod: 0.6, role: 0, years: 0.1, honors: 0.3, pay: 0.1 },
    P: { prod: 0.6, role: 0, years: 0.1, honors: 0.3, pay: 0.1 },
  };
  for (const [pos, list] of byPos) {
    const starters = 32 * STARTERS[pos];
    // Spread of one season's numbers, among seasons big enough to mean something.
    const spread = new Map<number, { m: number; sd: number }>();
    for (const y of YEARS) {
      const v = list.map((p) => value(p, y)).filter((x): x is { v: number; m: number } => !!x && x.m >= 0.35).map((x) => x.v);
      spread.set(y, { m: mean(v), sd: sdOf(v) });
    }
    const paid = list.map(apyOf).filter((v): v is number => !!v).sort((a, b) => a - b);
    const topPay = paid[Math.max(0, paid.length - 8)] ?? Infinity;
    const side = pos === "K" || pos === "P" ? "st" : OFF.includes(pos) ? "off" : "def";
    const rows = list.map((p) => {
      let pv = 0, pw = 0, rv = 0, rw = 0, years = 0, flags = 0, flagSnaps = 0;
      for (const y of YEARS) {
        const w = WEIGHT[y]!;
        const x = value(p, y);
        if (x) {
          const s = spread.get(y)!;
          pv += w * x.m * clamp((x.v - s.m) / s.sd, -2.5, 3);
          pw += w * x.m;
        }
        const sn = snaps.get(y)!.get(p.pfr);
        if (sn && sn.games) {
          const share = sn[side] / sn.games;
          const g = Math.min(1, sn.games / 10);
          rv += w * g * share;
          rw += w * g;
          // Four games as the man is a season held: an injury doesn't take it away.
          if (sn.games >= 4 && share >= (isLine(pos) || pos === "QB" ? 0.8 : side === "st" ? 0.2 : 0.55)) years++;
          if (isLine(pos)) {
            flags += w * (stats.get(y)!.get(p.id)?.penalties ?? 0);
            flagSnaps += w * sn.offSnaps;
          }
        }
      }
      const d = draft.get(p.id);
      const allpro = num(d?.allpro), probowls = num(d?.probowls);
      return { p, pv, pw, rv, rw, years, flags, flagSnaps, allpro, probowls };
    });
    // Compare playing time and penalties with the position's regulars.
    const regular = rows.filter((r) => r.rw >= 2);
    const shares = regular.map((r) => r.rv / r.rw);
    const flagRates = regular.filter((r) => r.flagSnaps > 500).map((r) => (r.flags / r.flagSnaps) * 1000);
    for (const r of rows) {
      const p = r.p;
      const young = Math.exp(-p.exp / 2);
      // The pick speaks for a man's first three seasons only, and falls steeply after round two.
      const capital = p.pick && p.exp <= 2 ? (1 - Math.log(p.pick) / Math.log(262)) * (p.pick <= 64 ? 1 : 0.3) : 0;
      const trust = r.pw / (r.pw + 1.4);
      // Little to go on: a young man is taken for what he was drafted as, anyone else for an ordinary backup.
      const known = -0.6 + 1.8 * capital * young;
      let prod = r.pw ? trust * (r.pv / r.pw) + (1 - trust) * known : known;
      // A passer's best of the last three seasons counts for more than its share: efficiency and wins together.
      if (pos === "QB") {
        let best = -Infinity;
        for (const y of [2026, 2025, 2024]) {
          const x = value(p, y), won = starts.get(`${y}:${p.id}`);
          if (!x || x.m < 0.6 || !won || won.g < 10) continue;
          const sp = spread.get(y)!;
          best = Math.max(best, 0.6 * clamp((x.v - sp.m) / sp.sd, -2.5, 3) + 0.4 * clamp((won.w / won.g - 0.5) / 0.2, -2.5, 2.5));
        }
        if (best > prod) prod += 0.6 * (best - prod);
      }
      const seen = r.rw / (r.rw + 1);
      const role = seen * (r.rw ? clamp((r.rv / r.rw - mean(shares)) / sdOf(shares), -2.5, 1.6) : 0) + (1 - seen) * (known - 0.4);
      const years = Math.min(1, r.years / 4) * 2 - 0.6;
      // The files give honors no year, so they are worth what his last two seasons still show: the share of snaps
      // he plays when healthy and, where his position has numbers, the numbers.
      let fs = 0, fsw = 0, fp = 0, fpw = 0;
      for (const y of [2026, 2025]) {
        const sn = snaps.get(y)!.get(p.pfr);
        if (sn && sn.games) (fs += WEIGHT[y]! * Math.min(1, sn[side] / sn.games / (side === "st" ? 0.3 : 0.85))), (fsw += WEIGHT[y]!);
        const x = value(p, y);
        if (x) (fp += WEIGHT[y]! * x.m * clamp((x.v - spread.get(y)!.m) / spread.get(y)!.sd, -2.5, 3)), (fpw += WEIGHT[y]! * x.m);
      }
      const played = fsw ? fs / fsw : 0.7;
      const now = fpw ? (played + clamp((fp / fpw + 0.3) / 1.5, 0, 1)) / 2 : played * 0.85;
      const faded = (p.age <= 29 ? 1 : Math.max(0.3, 1 - 0.08 * (p.age - 29))) * (0.25 + 0.75 * now);
      const h = 2 * r.allpro + r.probowls;
      // A passer is picked for the Pro Bowl and All-Pro one to a league, so his count for more.
      const honors = Math.min(1.5, Math.sqrt(h / (pos === "QB" ? 6 : 8))) * faded * 2.7;
      const apy = apyOf(p);
      // A first contract says nothing about how good he became.
      const share = apy ? paid.filter((v) => v <= apy).length / paid.length : null;
      let money = share != null && (p.exp >= 4 || share > 0.75) ? share * 2.6 - 0.8 : null;
      // A young lineman on his first contract who has already held the job: what the team paid for him is the pick.
      if (money == null && isLine(pos) && p.exp <= 3 && r.years > 0 && capital > 0) money = 2.2 * capital - 0.4;
      const w = W[pos];
      const wDraft = 0.03 + 0.3 * young;
      const sum = w.prod + w.role + w.years + (money == null ? 0 : w.pay) + wDraft + (pos === "K" || pos === "P" ? 0 : 0.02);
      const parts = {
        prod: (w.prod * prod) / sum,
        role: (w.role * role) / sum,
        years: (w.years * years) / sum,
        // Honors are added on top: not having any is the ordinary case, not a fault.
        honors: w.honors * honors * TUNE.honors,
        pay: money == null ? 0 : (w.pay * money) / sum,
        draft: (wDraft * (2 * capital - 0.6)) / sum,
        other: 0,
      };
      const lastSnaps = !!(snaps.get(2026)!.get(p.pfr) || snaps.get(2025)!.get(p.pfr));
      let other = -(pos === "QB" || pos === "K" || pos === "P" ? 0.1 * Math.max(0, p.age - 35) : (isLine(pos) ? 0.07 : 0.11) * Math.max(0, p.age - 31));
      if (p.status === "FA") other -= lastSnaps ? 0.35 : 0.9;
      if (isLine(pos)) {
        other += 0.1 * clamp(unitZ.get(p.team) ?? 0, -2, 2) * Math.min(1, r.rw / 3);
        other += 0.08 * withWithout(p.pfr);
        if (r.flagSnaps > 500) other -= 0.06 * clamp(((r.flags / r.flagSnaps) * 1000 - mean(flagRates)) / sdOf(flagRates), -2, 2);
        // Never an All-Pro number on playing time alone.
        if (!h && !(apy && apy >= topPay)) cap.set(p.id, 89);
      } else if (p.exp === 0) cap.set(p.id, Math.min(89, cap.get(p.id) ?? 99));
      // Everyone off the line gets a small share of his side's points this season too.
      if (!isLine(pos) && pos !== "K" && pos !== "P") other += TUNE.unit * clamp((OFF.includes(pos) ? scored : stopped).get(p.team) ?? 0, -2, 2) * Math.min(1, r.rw / 3);
      // Draft, pay or a name alone lift nobody past the backups: he has to have played.
      let played2 = 0;
      for (const y of [2026, 2025, 2024]) {
        const sn = snaps.get(y)!.get(p.pfr);
        if (sn) played2 += (sn[side] / Math.max(1, sn.games)) * sn.games;
      }
      // (`played2` is in games' worth of snaps at his position.)
      if (played2 < (pos === "K" || pos === "P" ? 1 : 3) && !h) cap.set(p.id, 66);
      parts.other = other;
      score.set(p.id, parts.prod + parts.role + parts.years + parts.honors + parts.pay + parts.draft + other);
      out.set(p.id, { ovr: 0, parts, allpro: r.allpro, probowls: r.probowls });
    }
    // One line for the whole league: how far above the position's starters each man stands.
    const top = list.map((p) => score.get(p.id)!).sort((a, b) => b - a).slice(0, starters);
    const m = mean(top), sd = sdOf(top);
    const sure = pos === "QB" ? 1.18 : pos === "K" || pos === "P" ? 0.75 : pos === "IOL" ? 0.95 : 1;
    for (const p of list) score.set(p.id, ((score.get(p.id)! - m) / sd) * sure);
  }

  /** How many in the league sit at or above each level. */
  const CURVE: [number, number][] = [[0, 99], [7, 95], [47, 90], [165, 85], [370, 80], [710, 74], [1360, 67], [2100, 60], [men.length - 1, 45]];
  const ordered = [...men].sort((a, b) => score.get(b.id)! - score.get(a.id)! || a.id.localeCompare(b.id));
  ordered.forEach((p, rank) => {
    let ovr = 45;
    for (let i = 1; i < CURVE.length; i++) {
      const [x1, y1] = CURVE[i]!;
      const [x0, y0] = CURVE[i - 1]!;
      if (rank <= x1) {
        ovr = y0 + ((rank - x0) / (x1 - x0)) * (y1 - y0);
        break;
      }
    }
    out.get(p.id)!.ovr = Math.min(cap.get(p.id) ?? 99, Math.round(ovr));
  });
  return out;
}
