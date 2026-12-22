/**
 * Rebuild NHL — the line sheet. Pure.
 *
 * Four forward lines, three defense pairs, two power-play units, two penalty-kill units and
 * the goalies. autoLines fills a sheet the way a coach would; lineChem says how well a line
 * fits and why, in parts the screen can show.
 */
import { defOf, goalieOf, offOf } from "./ratings";
import { isF, type HCoach, type HPlayer } from "./types";

export interface Lines {
  /** Forward lines, each [left wing, center, right wing]. */
  f: string[][];
  /** Defense pairs, each [left, right]. */
  d: string[][];
  /** Goalies: [starter, backup]. */
  g: string[];
  /** Power-play units (five skaters each). */
  pp: string[][];
  /** Penalty-kill units (two forwards, two defensemen). */
  pk: string[][];
}

/** Share of even-strength ice time by forward line and defense pair (a normal night). */
export const F_SHARE = [0.31, 0.285, 0.235, 0.17];
export const D_SHARE = [0.35, 0.34, 0.31];

export const canPlay = (p: HPlayer) => !p.inj && p.st === "nhl";

/** How a skater grades at a forward slot: his overall, less a little out of position. */
function slotFit(p: HPlayer, slot: "L" | "C" | "R"): number {
  if (p.p === slot || p.p2 === slot) return p.ovr;
  if (p.p === "D") return p.ovr - 8;
  // Wingers swap sides easily; a winger at center (or a center on the wing) gives up more.
  if (slot === "C") return p.ovr - 4;
  return p.ovr - (p.p === "C" ? 2 : 1);
}

/** The value a coach puts on a player when filling lines: rating, nudged by how he feels about kids and veterans. */
function coachView(p: HPlayer, coach?: HCoach): number {
  if (!coach) return p.ovr;
  const lean = (coach.vet - 50) / 50;
  const ageBit = p.age >= 30 ? 1 : p.age <= 22 ? -1 : 0;
  return p.ovr + lean * ageBit * 1.5;
}

/** Fill a line sheet from the healthy players on the NHL roster. */
export function autoLines(roster: HPlayer[], coach?: HCoach, keepGoalie?: string): Lines {
  const ok = roster.filter(canPlay);
  const fwd = ok.filter((p) => isF(p.p)).sort((a, b) => coachView(b, coach) - coachView(a, coach));
  const dmen = ok.filter((p) => p.p === "D").sort((a, b) => coachView(b, coach) - coachView(a, coach));
  const goalies = ok.filter((p) => p.p === "G").sort((a, b) => b.ovr - a.ovr);
  // Short of forwards: the extra defensemen fill in up front.
  const spare = dmen.slice(6);
  const pool = [...fwd, ...spare].slice(0, 12);
  // Four lines need four centers: a natural one dresses ahead of the last spare winger.
  for (const c of fwd.filter((p) => p.p === "C" && !pool.includes(p))) {
    if (pool.filter((p) => p.p === "C").length >= 4) break;
    const out = [...pool].reverse().find((p) => p.p !== "C" && p.ovr <= c.ovr + 9);
    if (!out) break;
    pool[pool.indexOf(out)] = c;
  }
  const used = new Set<string>();
  const f: string[][] = [];
  const centers = pool.filter((p) => p.p === "C" || p.p2 === "C");
  for (let i = 0; i < 4; i++) {
    const take = (slot: "L" | "C" | "R"): string => {
      let best: HPlayer | undefined;
      let bestScore = -1e9;
      const left = pool.filter((p) => !used.has(p.id));
      // The middle goes to a natural center, then to a winger who can play it, then to the winger you'd miss least.
      if (slot === "C" && !left.some((p) => p.p === "C")) {
        const fill = left.filter((p) => isF(p.p)).sort((a, b) => Number(b.p2 === "C") - Number(a.p2 === "C") || a.ovr - b.ovr)[0] ?? left[0];
        if (fill) used.add(fill.id);
        return fill?.id ?? "";
      }
      for (const p of left) {
        if (slot === "C" && p.p !== "C") continue;
        // Keep natural centers for the middle while there are lines left that need one.
        const hold = slot !== "C" && (p.p === "C" || p.p2 === "C") && centers.filter((c) => !used.has(c.id)).length <= 4 - i - (f[i]?.[1] ? 1 : 0) ? 3 : 0;
        const score = slotFit(p, slot) + (coachView(p, coach) - p.ovr) - hold;
        if (score > bestScore) {
          bestScore = score;
          best = p;
        }
      }
      if (best) used.add(best.id);
      return best?.id ?? "";
    };
    const c = take("C");
    const l = take("L");
    const r = take("R");
    f.push([l, c, r]);
  }
  const d: string[][] = [];
  const dUsed = new Set<string>();
  const top6 = dmen.slice(0, 6);
  for (let i = 0; i < 3; i++) {
    const first = top6.find((p) => !dUsed.has(p.id));
    if (first) dUsed.add(first.id);
    // Pair a left shot with a right shot when it costs nothing.
    const rest = top6.filter((p) => !dUsed.has(p.id));
    const other = rest.find((p) => first && p.sh !== first.sh && p.ovr >= (rest[0]?.ovr ?? 0) - 2) ?? rest[0];
    if (other) dUsed.add(other.id);
    const pair = [first, other].filter(Boolean) as HPlayer[];
    pair.sort((a, b) => (a.sh === "L" ? 0 : 1) - (b.sh === "L" ? 0 : 1));
    d.push([pair[0]?.id ?? "", pair[1]?.id ?? ""]);
  }
  const dressed = [...f.flat(), ...d.flat()].filter(Boolean);
  const byId = new Map(ok.map((p) => [p.id, p]));
  const sk = dressed.map((id) => byId.get(id) as HPlayer);
  const fw = sk.filter((p) => isF(p.p)).sort((a, b) => offOf(b) + (b.a.sht ?? 50) * 0.15 - (offOf(a) + (a.a.sht ?? 50) * 0.15));
  const dd = sk.filter((p) => p.p === "D");
  const ddOff = [...dd].sort((a, b) => offOf(b) - offOf(a));
  const pp = [
    [...fw.slice(0, 4), ddOff[0]].filter(Boolean).map((p) => (p as HPlayer).id),
    [...fw.slice(4, 7), ddOff[1], ddOff[2]].filter(Boolean).map((p) => (p as HPlayer).id),
  ];
  // Penalty killers come from the bottom nine first: the top line has enough to do.
  const top = new Set(f[0]);
  const fwDef = sk.filter((p) => isF(p.p)).sort((a, b) => defOf(b) - (top.has(b.id) ? 6 : 0) - (defOf(a) - (top.has(a.id) ? 6 : 0)));
  const ddDef = [...dd].sort((a, b) => defOf(b) - defOf(a));
  const pk = [
    [fwDef[0], fwDef[1], ddDef[0], ddDef[1]].filter(Boolean).map((p) => (p as HPlayer).id),
    [fwDef[2], fwDef[3], ddDef[2], ddDef[3]].filter(Boolean).map((p) => (p as HPlayer).id),
  ];
  let g = goalies.slice(0, 2).map((p) => p.id);
  if (keepGoalie && g.includes(keepGoalie) && g[0] !== keepGoalie) g = [keepGoalie, g[0] as string];
  return { f, d, g, pp, pk };
}

/** Every dressed skater on a sheet. */
export const dressedSkaters = (l: Lines) => [...l.f.flat(), ...l.d.flat()].filter(Boolean);

/** What is wrong with a sheet (empty = it can be played). */
export function lineProblems(l: Lines, roster: HPlayer[]): string[] {
  const out: string[] = [];
  const byId = new Map(roster.map((p) => [p.id, p]));
  const seen = new Set<string>();
  for (const id of dressedSkaters(l)) {
    const p = byId.get(id);
    if (!p) out.push("A player on the sheet is no longer on the roster.");
    else if (!canPlay(p)) out.push(`${p.n} can't play (${p.inj ? "injured" : "not on the NHL roster"}).`);
    if (seen.has(id)) out.push(`${p?.n ?? "A player"} is listed twice.`);
    seen.add(id);
  }
  if (l.f.flat().filter(Boolean).length < 12) out.push("You need 12 forwards.");
  if (l.d.flat().filter(Boolean).length < 6) out.push("You need 6 defensemen.");
  const g0 = byId.get(l.g[0] ?? "");
  if (!g0 || !canPlay(g0) || g0.p !== "G") out.push("You need a healthy starting goalie.");
  const g1 = byId.get(l.g[1] ?? "");
  if (!g1 || !canPlay(g1) || g1.p !== "G") out.push("You need a healthy backup goalie.");
  return [...new Set(out)];
}

/** Does a saved sheet still hold up? If not, rebuild it but keep whatever still works. */
export function repairLines(l: Lines | undefined, roster: HPlayer[], coach?: HCoach): Lines {
  if (l && lineProblems(l, roster).length === 0) return l;
  const fresh = autoLines(roster, coach, l?.g[0]);
  if (!l) return fresh;
  // Keep the user's healthy placements; fill holes from the fresh sheet in order.
  const byId = new Map(roster.map((p) => [p.id, p]));
  const good = (id: string) => {
    const p = byId.get(id);
    return !!p && canPlay(p);
  };
  const used = new Set<string>();
  const keep = (rows: string[][]) => rows.map((row) => row.map((id) => (good(id) && !used.has(id) ? (used.add(id), id) : "")));
  const f = keep(l.f);
  const d = keep(l.d);
  const fill = (rows: string[][], from: string[]) => {
    const spare = from.filter((id) => !used.has(id));
    for (const row of rows) for (let i = 0; i < row.length; i++) if (!row[i]) row[i] = (spare.shift() as string) ?? "";
  };
  while (f.length < 4) f.push(["", "", ""]);
  while (d.length < 3) d.push(["", ""]);
  fill(f, fresh.f.flat());
  fill(d, fresh.d.flat());
  for (const id of [...f.flat(), ...d.flat()]) if (id) used.add(id);
  const out: Lines = { f, d, g: fresh.g, pp: fresh.pp, pk: fresh.pk };
  const dressed = new Set(dressedSkaters(out));
  const unitOk = (u: string[], n: number) => u.length === n && u.every((id) => dressed.has(id));
  if (l.pp.length === 2 && l.pp.every((u) => unitOk(u, 5))) out.pp = l.pp;
  if (l.pk.length === 2 && l.pk.every((u) => unitOk(u, 4))) out.pk = l.pk;
  if (l.g.every((id) => good(id)) && l.g.length === 2) out.g = l.g;
  return out;
}

// ---------------------------------------------------------------- chemistry

export interface Chem {
  /** Percent added to the line's play (about -3 to +5). */
  pct: number;
  /** The parts, for the screen: label, percent, and whether it helps. */
  parts: { label: string; pct: number }[];
}

/** Key of a forward line or pair, whatever order it's listed in. */
export const unitKey = (ids: string[]) => [...ids].filter(Boolean).sort().join("+");

/**
 * How well a forward line fits: games together, roles that go together, a shooter with a passer.
 * `together` is games the three have played as a line (undefined = a settled line on a computer team).
 */
export function lineChem(line: HPlayer[], slot: number, together?: number): Chem {
  const parts: Chem["parts"] = [];
  const roles = line.map((p) => p.role);
  const has = (r: string) => roles.includes(r);
  const games = together ?? 25;
  const fam = Math.min(2.5, (games / 20) * 2.5);
  parts.push({ label: games >= 20 ? "Played together a lot" : games >= 5 ? `${games} games together` : "New line", pct: Math.round(fam * 10) / 10 });
  if (has("sniper") && has("playmaker")) parts.push({ label: "A shooter with a passer", pct: 1.5 });
  else if (roles.filter((r) => r === "sniper").length >= 2 && !has("playmaker")) parts.push({ label: "Shooters with nobody to set them up", pct: -1 });
  else if (roles.filter((r) => r === "playmaker").length >= 2 && !has("sniper") && !has("power")) parts.push({ label: "Passers with nobody to finish", pct: -1 });
  if (slot <= 1 && (has("power") || has("twoway"))) parts.push({ label: "Someone to win pucks", pct: 0.5 });
  if (slot <= 1 && roles.filter((r) => r === "grinder" || r === "checker").length >= 1) parts.push({ label: "A depth role on a scoring line", pct: -1 });
  if (slot >= 2 && roles.filter((r) => r === "grinder" || r === "checker" || r === "twoway").length >= 2) parts.push({ label: "A checking line that knows its job", pct: 1 });
  const center = line[1];
  if (center && center.p !== "C" && center.p2 !== "C") parts.push({ label: `${center.n.split(" ").slice(-1)[0]} isn't a center`, pct: -1.5 });
  const pct = Math.round(parts.reduce((s, x) => s + x.pct, 0) * 10) / 10;
  return { pct, parts };
}

/** A defense pair: a left shot with a right shot, a mover with a stay-at-home partner, games together. */
export function pairChem(pair: HPlayer[], together?: number): Chem {
  const parts: Chem["parts"] = [];
  const games = together ?? 25;
  const fam = Math.min(2, (games / 20) * 2);
  parts.push({ label: games >= 20 ? "Played together a lot" : games >= 5 ? `${games} games together` : "New pair", pct: Math.round(fam * 10) / 10 });
  if (pair.length === 2) {
    const [a, b] = pair as [HPlayer, HPlayer];
    if (a.sh !== b.sh) parts.push({ label: "A left shot and a right shot", pct: 1 });
    else parts.push({ label: "Both shoot the same way", pct: -0.5 });
    const roles = [a.role, b.role];
    if (roles.includes("mover") && (roles.includes("shutdown") || roles.includes("physical") || roles.includes("twowayd"))) parts.push({ label: "A puck-mover with a steady partner", pct: 1 });
    if (roles[0] === "mover" && roles[1] === "mover") parts.push({ label: "Two who both want the puck", pct: -0.5 });
  }
  return { pct: Math.round(parts.reduce((s, x) => s + x.pct, 0) * 10) / 10, parts };
}

/** A line's strength at each end, for the sheet (0–99). */
export function unitGrades(line: HPlayer[]): { off: number; def: number } {
  if (!line.length) return { off: 0, def: 0 };
  const off = line.reduce((s, p) => s + offOf(p), 0) / line.length;
  const def = line.reduce((s, p) => s + defOf(p), 0) / line.length;
  return { off: Math.min(99, Math.round(off)), def: Math.min(99, Math.round(def)) };
}

/** One number for a team's dressed lineup (for power rankings and the computer's own read of itself). */
export function teamStrength(roster: HPlayer[], lines?: Lines): number {
  const l = lines ?? autoLines(roster);
  const byId = new Map(roster.map((p) => [p.id, p]));
  let sum = 0;
  let w = 0;
  l.f.forEach((line, i) => {
    for (const id of line) {
      const p = byId.get(id);
      if (!p) continue;
      sum += p.ovr * (F_SHARE[i] as number) * 1.0;
      w += F_SHARE[i] as number;
    }
  });
  l.d.forEach((pair, i) => {
    for (const id of pair) {
      const p = byId.get(id);
      if (!p) continue;
      sum += p.ovr * (D_SHARE[i] as number) * 1.15;
      w += (D_SHARE[i] as number) * 1.15;
    }
  });
  const g = byId.get(l.g[0] ?? "");
  const skaters = w ? sum / w : 60;
  return Math.round((skaters * 0.8 + (g ? goalieOf(g) : 65) * 0.2) * 10) / 10;
}
