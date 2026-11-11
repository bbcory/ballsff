/**
 * Player stat sheet (pure, tested in tests/stat-sheet.test.ts).
 *
 * The graphic shows only free, public numbers (nflverse play-by-play and our
 * own box scores): target share, targets, air yards share, snaps, carries,
 * red-zone and end-zone looks, deep targets, yards, points — position by
 * position, season vs the last three games.
 *
 * Talking points are for the creator only (never drawn on the graphic): the
 * same numbers plus PFF charting when the app has it — routes, route rate,
 * targets and yards per route run, points per route run, slot rate, aDOT,
 * yards after contact, missed tackles forced, grades — each with how he ranks
 * at his position. PFF is licensed data, so it stays off public images.
 */
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel, UsageWeek } from "@/lib/lab-boards";

type Section =
  | { kind: "facts"; title: string; facts: { label: string; value: string }[] }
  | { kind: "usage"; title: string; points: { w: number; touches: number; snap: number | null }[] }
  | { kind: "games"; title: string; games: { w: number; line: string; ppr: number }[] };

export interface StatSheet {
  headline: { value: string; unit: string; sub: string };
  sections: Section[];
}

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const r1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);
const pct = (share: number) => `${Math.round(share <= 1 ? share * 100 : share)}%`;

function weeks(p: LabPlayer, intel: LabIntel | null | undefined) {
  return [...(intel?.usage[p.id] ?? [])].sort((a, b) => a.w - b.w);
}
function snap(p: LabPlayer, intel: LabIntel | null | undefined, w: number) {
  const s = intel?.extra?.[p.id]?.snap[String(w)];
  return isNum(s) ? (s <= 1 ? s * 100 : s) : null;
}
/** Sum of a per-week extra stat (rz / gl / adv key) over the given weeks; null when never recorded. */
function extraSum(p: LabPlayer, intel: LabIntel | null | undefined, ws: number[], pick: (e: NonNullable<LabIntel["extra"]>[string], w: string) => number | undefined) {
  const e = intel?.extra?.[p.id];
  if (!e) return null;
  const vals = ws.map((w) => pick(e, String(w))).filter(isNum);
  return vals.length ? sum(vals) : null;
}
const meanOf = (rows: UsageWeek[], f: (u: UsageWeek) => number | null | undefined) => mean(rows.map(f).filter(isNum));

/** "season → last 3" when both exist, else whichever exists. */
function trend(season: number | null, recent: number | null, fmt: (n: number) => string) {
  if (season === null && recent === null) return null;
  if (season === null) return `${fmt(recent!)} (last 3)`;
  if (recent === null || Math.abs(recent - season) < 0.005) return fmt(season);
  return `${fmt(season)} → ${fmt(recent)} last 3`;
}

export function statSheet(p: LabPlayer, intel: LabIntel | null | undefined): StatSheet {
  const all = weeks(p, intel);
  const recent = all.slice(-3);
  const ws = all.map((u) => u.w), rws = recent.map((u) => u.w);
  const ppgSeason = meanOf(all, (u) => u.ppr), ppgRecent = meanOf(recent, (u) => u.ppr);
  const facts: { label: string; value: string }[] = [];
  const add = (label: string, value: string | null) => { if (value) facts.push({ label, value }); };

  const snapSeason = mean(ws.map((w) => snap(p, intel, w)).filter(isNum)), snapRecent = mean(rws.map((w) => snap(p, intel, w)).filter(isNum));
  const rz = extraSum(p, intel, ws, (e, w) => e.rz[w]), gl = extraSum(p, intel, ws, (e, w) => e.gl[w]);

  if (p.pos === "WR" || p.pos === "TE") {
    add("Target share", trend(meanOf(all, (u) => u.tgtShare), meanOf(recent, (u) => u.tgtShare), pct));
    add("Targets a game", trend(meanOf(all, (u) => u.tgt), meanOf(recent, (u) => u.tgt), r1));
    add("Air yards share", trend(meanOf(all, (u) => u.air), meanOf(recent, (u) => u.air), pct));
    add("Snap share", trend(snapSeason, snapRecent, (n) => `${Math.round(n)}%`));
    const deep = extraSum(p, intel, ws, (e, w) => e.adv?.["deepTgt"]?.[w]), ez = extraSum(p, intel, ws, (e, w) => e.adv?.["ezTgt"]?.[w]);
    if (deep !== null) add("Deep targets (20+ yds)", String(Math.round(deep)));
    if (ez !== null) add("End-zone targets", String(Math.round(ez)));
    else if (rz !== null) add("Red-zone looks", String(Math.round(rz)));
    const yds = meanOf(all, (u) => u.recYd);
    if (yds !== null) add("Receiving yards a game", r1(yds));
  } else if (p.pos === "RB") {
    add("Carry share", trend(meanOf(all, (u) => u.carShare), meanOf(recent, (u) => u.carShare), pct));
    add("Touches a game", trend(meanOf(all, (u) => u.car + (u.tgt ?? 0)), meanOf(recent, (u) => u.car + (u.tgt ?? 0)), r1));
    add("Targets a game", trend(meanOf(all, (u) => u.tgt), meanOf(recent, (u) => u.tgt), r1));
    add("Snap share", trend(snapSeason, snapRecent, (n) => `${Math.round(n)}%`));
    if (rz !== null) add("Red-zone touches", String(Math.round(rz)));
    if (gl !== null) add("Goal-line carries", String(Math.round(gl)));
    const scrim = meanOf(all, (u) => (isNum(u.rushYd) || isNum(u.recYd) ? (u.rushYd ?? 0) + (u.recYd ?? 0) : null));
    if (scrim !== null) add("Scrimmage yards a game", r1(scrim));
  } else if (p.pos === "QB") {
    add("Pass attempts a game", trend(meanOf(all, (u) => u.att), meanOf(recent, (u) => u.att), r1));
    add("Rushes a game", trend(meanOf(all, (u) => u.car), meanOf(recent, (u) => u.car), r1));
    const ry = meanOf(all, (u) => u.rushYd);
    if (ry !== null) add("Rushing yards a game", r1(ry));
    const cpoe = meanOf(all, (u) => u.cpoe);
    if (cpoe !== null) add("Completion % over expected", `${cpoe >= 0 ? "+" : ""}${r1(cpoe)}`);
    const tds = all.map((u) => u.tds).filter(isNum);
    if (tds.length) add("Total TDs", String(sum(tds)));
    const deep = extraSum(p, intel, ws, (e, w) => e.adv?.["deepAtt"]?.[w]);
    if (deep !== null) add("Deep attempts (20+ yds)", String(Math.round(deep)));
  }
  if (ppgSeason !== null) add("PPR points a game", trend(ppgSeason, ppgRecent, r1));
  add("This week", p.week > 0 ? `${r1(p.week)} projected${p.opp ? ` vs ${p.opp}` : ""}` : null);

  // The hero number: the stat that defines the position.
  const heroShare = p.pos === "RB" ? meanOf(recent, (u) => u.carShare) : p.pos === "QB" ? null : meanOf(recent, (u) => u.tgtShare);
  const headline = heroShare !== null
    ? { value: pct(heroShare), unit: p.pos === "RB" ? "Carry share" : "Target share", sub: `Last ${recent.length} games · ${ppgRecent !== null ? `${r1(ppgRecent)} PPR a game` : ""}`.replace(/ · $/, "") }
    : { value: ppgRecent !== null ? r1(ppgRecent) : "—", unit: "PPR a game", sub: `Last ${recent.length} games` };

  const sections: Section[] = [{ kind: "facts", title: "The numbers", facts: facts.slice(0, 8) }];
  if (all.length >= 3) sections.push({ kind: "usage", title: p.pos === "QB" ? "Rushes by week" : "Touches by week", points: all.slice(-6).map((u) => ({ w: u.w, touches: p.pos === "QB" ? u.car : u.car + (u.tgt ?? 0), snap: snap(p, intel, u.w) })) });
  return { headline, sections };
}

/* ------------------------------------------------------------ talking points */

/** PFF stat keys (as stored in intel.extra.adv with a pff_ prefix) and how to say them. */
const PFF_LINES: { key: string; pos: string[]; label: string; fmt: (n: number) => string; higherBetter: boolean }[] = [
  { key: "routes", pos: ["WR", "TE", "RB"], label: "routes a game", fmt: r1, higherBetter: true },
  { key: "routeRate", pos: ["WR", "TE", "RB"], label: "route participation", fmt: (n) => pct(n), higherBetter: true },
  { key: "tprr", pos: ["WR", "TE", "RB"], label: "targets per route run", fmt: (n) => `${r1(n)}%`, higherBetter: true },
  { key: "yprr", pos: ["WR", "TE", "RB"], label: "yards per route run", fmt: (n) => n.toFixed(2), higherBetter: true },
  { key: "slot", pos: ["WR", "TE"], label: "slot rate", fmt: (n) => pct(n), higherBetter: true },
  { key: "adotP", pos: ["WR", "TE"], label: "average depth of target", fmt: (n) => `${r1(n)} yds`, higherBetter: true },
  { key: "grRoute", pos: ["WR", "TE", "RB"], label: "PFF receiving grade", fmt: r1, higherBetter: true },
  { key: "ycoAtt", pos: ["RB"], label: "yards after contact per carry", fmt: (n) => n.toFixed(2), higherBetter: true },
  { key: "mtfRush", pos: ["RB"], label: "missed tackles forced a game (rushing)", fmt: r1, higherBetter: true },
  { key: "elusive", pos: ["RB"], label: "elusive rating", fmt: r1, higherBetter: true },
  { key: "grRun", pos: ["RB"], label: "PFF rushing grade", fmt: r1, higherBetter: true },
  { key: "grPass", pos: ["QB"], label: "PFF passing grade", fmt: r1, higherBetter: true },
  { key: "btt", pos: ["QB"], label: "big-time throw rate", fmt: (n) => `${r1(n)}%`, higherBetter: true },
  { key: "twp", pos: ["QB"], label: "turnover-worthy play rate", fmt: (n) => `${r1(n)}%`, higherBetter: false },
  { key: "acc", pos: ["QB"], label: "adjusted accuracy", fmt: (n) => `${r1(n)}%`, higherBetter: true },
  { key: "ttt", pos: ["QB"], label: "time to throw", fmt: (n) => `${n.toFixed(2)}s`, higherBetter: false },
  { key: "pressPct", pos: ["QB"], label: "pressured dropbacks", fmt: (n) => `${r1(n)}%`, higherBetter: false },
];

function pffSeries(p: LabPlayer, intel: LabIntel | null | undefined, key: string) {
  const s = intel?.extra?.[p.id]?.adv?.[`pff_${key}`];
  if (!s) return null;
  const pts = Object.entries(s).map(([w, v]) => ({ w: Number(w), v })).filter((x) => isNum(x.v)).sort((a, b) => a.w - b.w);
  return pts.length ? pts : null;
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const posWord = (pos: string) => (pos === "QB" ? "QBs" : pos === "RB" ? "backs" : pos === "WR" ? "receivers" : "tight ends");

/** Players at his position worth comparing against (real roles, not deep backups). */
function peers(p: LabPlayer, players: LabPlayer[]) {
  const line = p.pos === "QB" ? 32 : p.pos === "TE" ? 32 : p.pos === "RB" ? 60 : 90;
  return [...players].filter((o) => o.pos === p.pos).sort((a, b) => Math.max(b.perWeek, b.ppg) - Math.max(a.perWeek, a.ppg)).slice(0, line);
}

function rankLine(value: number, values: number[], higherBetter: boolean, pos: string) {
  if (values.length < 10) return "";
  const better = values.filter((v) => (higherBetter ? v > value : v < value)).length;
  const rank = better + 1;
  if (rank <= Math.ceil(values.length * 0.25)) return ` — ${ordinal(rank)} among ${posWord(pos)}`;
  if (rank > Math.floor(values.length * 0.75)) return ` — near the bottom for ${posWord(pos)} (${ordinal(rank)} of ${values.length})`;
  return "";
}

export interface TalkingPoints { free: string[]; pff: string[]; hasPff: boolean }

/** Everything worth saying about him, ranked against his position where there's a fair sample. */
export function talkingPoints(p: LabPlayer, intel: LabIntel | null | undefined, players: LabPlayer[]): TalkingPoints {
  const all = weeks(p, intel), recent = all.slice(-3);
  const group = peers(p, players);
  const free: string[] = [];
  const shareOf = (u: UsageWeek) => (p.pos === "RB" ? u.carShare : u.tgtShare);
  const seasonShare = meanOf(all, shareOf), recentShare = meanOf(recent, shareOf);
  if (p.pos !== "QB" && seasonShare !== null) {
    const vals = group.map((o) => meanOf(weeks(o, intel), (u) => (p.pos === "RB" ? u.carShare : u.tgtShare))).filter(isNum);
    const label = p.pos === "RB" ? "of his team's carries" : "target share";
    const move = recentShare !== null && Math.abs(recentShare - seasonShare) >= 0.03 ? `, ${recentShare > seasonShare ? "up" : "down"} to ${pct(recentShare)} over the last ${recent.length}` : "";
    free.push(`${pct(seasonShare)} ${label} on the season${rankLine(seasonShare, vals, true, p.pos)}${move}.`);
  }
  const tgt = meanOf(all, (u) => u.tgt);
  if (p.pos !== "QB" && tgt !== null) free.push(`${r1(tgt)} targets a game${rankLine(tgt, group.map((o) => meanOf(weeks(o, intel), (u) => u.tgt)).filter(isNum), true, p.pos)}.`);
  const air = meanOf(all, (u) => u.air);
  if ((p.pos === "WR" || p.pos === "TE") && air !== null) free.push(`${pct(air)} of the team's air yards${rankLine(air, group.map((o) => meanOf(weeks(o, intel), (u) => u.air)).filter(isNum), true, p.pos)}.`);
  const wopr = meanOf(all, (u) => u.wopr);
  if ((p.pos === "WR" || p.pos === "TE") && wopr !== null) free.push(`Weighted opportunity rating ${wopr.toFixed(2)}${rankLine(wopr, group.map((o) => meanOf(weeks(o, intel), (u) => u.wopr)).filter(isNum), true, p.pos)}.`);
  const sn = mean(all.map((u) => snap(p, intel, u.w)).filter(isNum));
  if (sn !== null) free.push(`On the field for ${Math.round(sn)}% of snaps.`);
  const xfp = meanOf(all, (u) => u.x?.["xfp"]), ppg = meanOf(all, (u) => u.ppr);
  if (xfp !== null && ppg !== null) free.push(`Expected ${r1(xfp)} PPR a game from his opportunity vs ${r1(ppg)} actual — ${ppg - xfp >= 1.5 ? "outscoring his volume (watch for regression)" : xfp - ppg >= 1.5 ? "underscoring his volume (positive regression candidate)" : "scoring about what his usage says"}.`);
  const ws = all.map((u) => u.w);
  const ez = extraSum(p, intel, ws, (e, w) => e.adv?.["ezTgt"]?.[w]), rz = extraSum(p, intel, ws, (e, w) => e.rz[w]), deep = extraSum(p, intel, ws, (e, w) => e.adv?.["deepTgt"]?.[w]);
  if (deep !== null && deep > 0 && (p.pos === "WR" || p.pos === "TE")) free.push(`${Math.round(deep)} deep targets (20+ air yards) this season.`);
  if (ez !== null && ez > 0) free.push(`${Math.round(ez)} end-zone targets.`);
  if (rz !== null && rz > 0) free.push(`${Math.round(rz)} red-zone ${p.pos === "WR" || p.pos === "TE" ? "looks" : "touches"}.`);
  if (p.pos === "QB") {
    const cpoe = meanOf(all, (u) => u.cpoe);
    if (cpoe !== null) free.push(`Completion % over expected: ${cpoe >= 0 ? "+" : ""}${r1(cpoe)}.`);
    const rush = meanOf(all, (u) => u.car);
    if (rush !== null) free.push(`${r1(rush)} rushes a game — ${rush >= 6 ? "real rushing floor" : "little rushing upside"}.`);
  }

  // PFF charting: talking points only.
  const pff: string[] = [];
  const recentAvg = (pts: { w: number; v: number }[]) => mean(pts.slice(-3).map((x) => x.v));
  for (const line of PFF_LINES) {
    if (!line.pos.includes(p.pos)) continue;
    const pts = pffSeries(p, intel, line.key);
    if (!pts) continue;
    const season = mean(pts.map((x) => x.v))!, last = recentAvg(pts);
    const vals = group.map((o) => { const s = pffSeries(o, intel, line.key); return s ? mean(s.map((x) => x.v)) : null; }).filter(isNum);
    const move = last !== null && pts.length > 3 && Math.abs(last - season) >= Math.abs(season) * 0.12 ? ` (${line.fmt(last)} over the last 3)` : "";
    pff.push(`${line.fmt(season)} ${line.label}${rankLine(season, vals, line.higherBetter, p.pos)}${move}.`);
  }
  // Points per route run: PPR points over routes in the same weeks.
  const routes = pffSeries(p, intel, "routes");
  if (routes && p.pos !== "QB") {
    const byW = new Map(all.map((u) => [u.w, u.ppr]));
    const paired = routes.filter((r) => byW.has(r.w) && r.v > 0);
    if (paired.length >= 2) {
      const pprr = sum(paired.map((r) => byW.get(r.w)!)) / sum(paired.map((r) => r.v));
      const vals = group.map((o) => {
        const rs = pffSeries(o, intel, "routes"); if (!rs) return null;
        const m = new Map(weeks(o, intel).map((u) => [u.w, u.ppr]));
        const pr = rs.filter((r) => m.has(r.w) && r.v > 0);
        return pr.length >= 2 ? sum(pr.map((r) => m.get(r.w)!)) / sum(pr.map((r) => r.v)) : null;
      }).filter(isNum);
      pff.splice(Math.min(4, pff.length), 0, `${pprr.toFixed(2)} PPR points per route run${rankLine(pprr, vals, true, p.pos)}.`);
    }
  }
  return { free, pff, hasPff: pff.length > 0 };
}
