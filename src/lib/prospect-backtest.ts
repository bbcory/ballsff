/**
 * The on-field part of the BB grade against real drafts (pure). Past draft picks are linked
 * to their last college season of charting (by name + school, the one documented exception
 * to ids-only: linkPff, where no link beats a wrong one), each gets an on-field score the
 * same way the grade builds it, and that is lined up against what he became.
 *
 * Nothing here is shown to members and no charting number leaves: the result is rank
 * correlations (1 = perfect, 0 = no link) and the weights that fit best.
 */
import { spearman, type PastPlayer } from "./prospect-comps";
import { ONFIELD_KEYS } from "./prospect-grade";
import { linkPff } from "./prospects";

export interface ChartPlayer { pffId: number; name: string; position: string; team: string; stats: Record<string, number> }
export interface BacktestResult {
  linked: number; of: number;
  rows: { group: string; n: number; onField: number | null; outlook: number | null }[];
  all: { n: number; onField: number | null; outlook: number | null; age: number | null };
  best: { outlook: number; onField: number; age: number; score: number } | null;
  current: number | null; outlookOnly: number | null;
  lines: string[];
}
const pct = (v: number, xs: number[]) => (xs.length < 2 ? 0.5 : xs.filter((x) => x < v).length / (xs.length - 1));
const ageS = (a: number) => (a <= 20 ? 1 : a <= 21 ? 0.78 : a <= 22 ? 0.55 : a <= 23 ? 0.35 : 0.2);

/** `chart` is keyed by college season; a class of year Y is matched to season Y − 1. */
export function backtestOnField(past: PastPlayer[], chart: Map<number, ChartPlayer[]>): BacktestResult {
  type R = { group: string; out: number; onField: number; outlook: number | null; age: number | null };
  const rows: R[] = [];
  let of = 0;
  for (const [season, cands] of chart) {
    const year = season + 1;
    const cls = past.filter((p) => p.year === year && p.outcome);
    of += cls.length;
    const links = new Map(linkPff(cls.map((p) => ({ id: String(p.pick), name: p.name, position: p.pos, school: p.school })), cands).map((l) => [l.prospectId, l.pffId]));
    const byPff = new Map(cands.map((c) => [c.pffId, c]));
    for (const group of new Set(cls.map((p) => p.group))) {
      const list = cls.filter((p) => p.group === group);
      const stat = (p: PastPlayer, key: string) => byPff.get(links.get(String(p.pick)) ?? -1)?.stats[key];
      const cols = (ONFIELD_KEYS[group] ?? []).map((key) => ({ key, all: list.map((p) => stat(p, key)).filter((v): v is number => typeof v === "number") })).filter((c) => c.all.length >= 5);
      const wav = list.map((p) => p.outcome!.wAv), ovr = list.filter((p) => p.ovr > 0).map((p) => -p.ovr);
      for (const p of list) {
        const parts = cols.map((c) => { const v = stat(p, c.key); return typeof v === "number" ? pct(v, c.all) : null; }).filter((x): x is number => x != null);
        if (!parts.length) continue;
        rows.push({ group, out: pct(p.outcome!.wAv, wav), onField: parts.reduce((a, b) => a + b, 0) / parts.length, outlook: p.ovr > 0 ? pct(-p.ovr, ovr) : null, age: p.outcome!.age > 0 ? ageS(p.outcome!.age) : null });
      }
    }
  }
  const sp = (rs: R[], f: (r: R) => number | null) => { const ok = rs.filter((r) => f(r) != null); return spearman(ok.map((r) => f(r)!), ok.map((r) => r.out)); };
  const groups = [...new Set(rows.map((r) => r.group))].sort();
  const byGroup = groups.map((group) => { const rs = rows.filter((r) => r.group === group); return { group, n: rs.length, onField: sp(rs, (r) => r.onField), outlook: sp(rs, (r) => r.outlook) }; });
  const full = rows.filter((r) => r.outlook != null && r.age != null);
  const blend = (wo: number, wf: number, wa: number) => spearman(full.map((r) => wo * r.outlook! + wf * r.onField + wa * r.age!), full.map((r) => r.out));
  let best: BacktestResult["best"] = null;
  for (let wo = 0; wo <= 10; wo++) for (let wf = 0; wf <= 10 - wo; wf++) {
    const s = blend(wo, wf, 10 - wo - wf);
    if (s != null && (!best || s > best.score)) best = { outlook: wo * 10, onField: wf * 10, age: (10 - wo - wf) * 10, score: s };
  }
  // Today's weights with production's share handed to on-field's neighbours (it isn't in this test).
  const current = blend(5.5, 2.25, 2.25), outlookOnly = blend(10, 0, 0);
  const all = { n: rows.length, onField: sp(rows, (r) => r.onField), outlook: sp(rows, (r) => r.outlook), age: sp(rows, (r) => r.age) };
  const f = (x: number | null) => (x == null ? "n/a" : x.toFixed(2));
  const lines = [
    `Matched ${rows.length} of ${of} drafted players to their last college season.`,
    `Alone: on-field ${f(all.onField)}, outside rank ${f(all.outlook)}, age ${f(all.age)}.`,
    `On-field by position: ${byGroup.filter((g) => g.n >= 20).map((g) => `${g.group} ${f(g.onField)} (${g.n})`).join(", ") || "not enough players"}.`,
    best ? `Best blend of the three: outside ${best.outlook}%, on-field ${best.onField}%, age ${best.age}% scores ${f(best.score)}. Outside rank alone scores ${f(outlookOnly)}; today's split scores ${f(current)}.` : "Not enough matched players to test a blend.",
  ];
  return { linked: rows.length, of, rows: byGroup, all, best, current, outlookOnly, lines };
}
