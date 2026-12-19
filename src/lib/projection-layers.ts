/**
 * Extra matchup layers on top of the core projection (pure math, no I/O).
 * Each layer returns its own capped multiplier and note so it can be weighed,
 * judged by checkFactors and switched off on its own.
 *
 * Inputs come from nflverse play-by-play (public GitHub releases), rebuilt
 * weekly into nfl_pbp_context as season-to-date totals through each week:
 *  - slot:     targets by pass_location (middle ≈ slot, left/right ≈ outside)
 *              and EPA per target each defense allows there.
 *  - pace:     offensive plays per game, and plays per game defenses face.
 *  - volume:   red-zone (inside the 20) target share and air-yards share.
 *  - pressure: (sacks + QB hits) per dropback, by defense and by offense.
 * Man vs zone coverage has no free structured source for the current season,
 * so there is no coverage layer.
 */

import type { KickingContext } from "./kicker-streams";
import type { ScoringAgg, TeamContext } from "./team-context";
export interface DefenseAgg {
  midTgt: number;
  midEpa: number;
  outTgt: number;
  outEpa: number;
  dropbacks: number;
  pressures: number;
  plays: number;
  games: number;
}
export interface OffenseAgg {
  plays: number;
  games: number;
  dropbacks: number;
  pressures: number;
  targets: number;
  air: number;
  rzTargets: number;
}
export interface ReceiverAgg {
  team: string;
  targets: number;
  midTargets: number;
  air: number;
  rzTargets: number;
  games: number;
}
export interface PbpContext {
  defense: Record<string, DefenseAgg>;
  offense: Record<string, OffenseAgg>;
  /** Keyed by our nfl_players id. */
  receivers: Record<string, ReceiverAgg>;
  /** PFF Pro charting through the same week (optional). */
  pff?: PffContext;
  /** Drive and kick totals for the kicker model (src/lib/kicker-streams.ts), by team. */
  kicking?: KickingContext;
  /** Team offense/defense efficiency and takeaway totals (src/lib/team-context.ts). */
  teams?: TeamContext;
  /** Scoring chances and expected TDs by our nfl_players id. */
  scoring?: Record<string, ScoringAgg>;
}

/** PFF season-to-date context; player weeks keyed by our nfl_players id, oldest first. */
export interface PffContext {
  players: Record<string, Array<{ routes?: number; routeRate?: number; tgt?: number; grRoute?: number; grRun?: number; grPass?: number }>>;
  units: Record<string, { pb?: number; rb?: number; pr?: number; rd?: number; cv?: number; games: number; db: number }>;
}

export type LayerKey = "slot" | "pace" | "volume" | "pressure" | "routes" | "trench";
export const LAYER_KEYS: LayerKey[] = ["slot", "pace", "volume", "pressure", "routes", "trench"];

/** Weight per layer (1 = as designed); tune here. */
export const LAYER_WEIGHTS: Record<LayerKey, number> = { slot: 1, pace: 1, volume: 1, pressure: 1, routes: 1, trench: 1 };
/** Largest move each layer may make to a projection, either way. */
export const LAYER_CAPS: Record<LayerKey, number> = { slot: 0.08, pace: 0.05, volume: 0.06, pressure: 0.04, routes: 0.1, trench: 0.05 };

export interface LayerEffect {
  key: LayerKey;
  /** Multiplier for each stat-key prefix it touches. */
  scale: Array<{ prefixes: string[]; mult: number }>;
  note: string | null;
}

export type Alignment = "slot" | "outside" | "mixed";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const shrink = (value: number, n: number, k: number) => (value * n) / (n + k);

export function alignment(r: ReceiverAgg | undefined): Alignment | null {
  if (!r || r.targets < 15) return null;
  const mid = r.midTargets / r.targets;
  if (mid >= 0.4) return "slot";
  if (mid <= 0.22) return "outside";
  return "mixed";
}

function league(ctx: PbpContext) {
  const d = Object.values(ctx.defense);
  const o = Object.values(ctx.offense);
  const sum = <T>(xs: T[], f: (x: T) => number) => xs.reduce((t, x) => t + f(x), 0);
  const midTgt = sum(d, (x) => x.midTgt);
  const outTgt = sum(d, (x) => x.outTgt);
  return {
    midEpa: midTgt ? sum(d, (x) => x.midEpa) / midTgt : 0,
    outEpa: outTgt ? sum(d, (x) => x.outEpa) / outTgt : 0,
    pressure: sum(d, (x) => x.dropbacks) ? sum(d, (x) => x.pressures) / sum(d, (x) => x.dropbacks) : 0,
    pace: sum(o, (x) => x.games) ? sum(o, (x) => x.plays) / sum(o, (x) => x.games) : 0,
  };
}

export interface LayerPlayer {
  id: string;
  position: string;
  team: string;
  opponent: string;
  /** Recent carries + targets per game, for the "high-volume RB" test. */
  touches: number;
  deep: boolean;
  /** Recent targets per game (from his stat lines), for the routes layer. */
  targets?: number;
}

/** Every layer that applies to this player, already capped and weighted. */
export function layerEffects(ctx: PbpContext, p: LayerPlayer, lg = league(ctx)): LayerEffect[] {
  const out: LayerEffect[] = [];
  const def = ctx.defense[p.opponent];
  const off = ctx.offense[p.team];
  const rec = ctx.receivers[p.id];
  const passCatcher = p.position === "WR" || p.position === "TE";

  // 1. Slot vs outside: how this defense does where this receiver lines up.
  const align = passCatcher ? alignment(rec) : null;
  if (align && def) {
    const midGap = shrink(def.midTgt ? def.midEpa / def.midTgt - lg.midEpa : 0, def.midTgt, 120);
    const outGap = shrink(def.outTgt ? def.outEpa / def.outTgt - lg.outEpa : 0, def.outTgt, 120);
    const gap = align === "slot" ? midGap : align === "outside" ? outGap : (midGap + outGap) / 2;
    const cap = LAYER_CAPS.slot * (align === "mixed" ? 0.5 : 1);
    const mult = 1 + clamp(0.25 * gap * LAYER_WEIGHTS.slot, -cap, cap);
    if (Math.abs(mult - 1) >= 0.01)
      out.push({
        key: "slot",
        scale: [{ prefixes: ["rec"], mult }],
        note:
          Math.abs(mult - 1) >= 0.025
            ? `${p.opponent} ${mult > 1 ? "gives up more" : "allows less"} to ${align === "slot" ? "slot (middle)" : align === "outside" ? "outside" : "both"} targets`
            : null,
      });
  }

  // 3. Pace: more plays for both sides means more volume for pass catchers
  //    and lead backs. Betting total and spread are already in the core.
  const highVolumeRb = p.position === "RB" && p.touches >= 12;
  if ((passCatcher || highVolumeRb) && off && off.games >= 2 && lg.pace > 0) {
    const own = off.plays / off.games / lg.pace;
    const faced = def && def.games >= 2 ? def.plays / def.games / lg.pace : 1;
    const ratio = (own + faced) / 2;
    const mult = 1 + clamp(0.6 * (ratio - 1) * LAYER_WEIGHTS.pace, -LAYER_CAPS.pace, LAYER_CAPS.pace);
    if (Math.abs(mult - 1) >= 0.01)
      out.push({
        key: "pace",
        scale: [{ prefixes: ["rec", "rush"], mult }],
        note: Math.abs(mult - 1) >= 0.025 ? (mult > 1 ? "Fast-paced game expected" : "Slow-paced game expected") : null,
      });
  }

  // 4. Red-zone target share and air-yards share: quality of the volume.
  if ((passCatcher || p.position === "RB") && rec && off && rec.games >= 3 && off.targets > 0) {
    const rzShare = off.rzTargets ? rec.rzTargets / off.rzTargets : 0;
    const airShare = off.air > 0 ? rec.air / off.air : 0;
    const tgtShare = rec.targets / off.targets;
    // Relative to his own target share: more red-zone looks / air yards than
    // his share of targets means better-quality targets.
    const rzEdge = tgtShare > 0 ? shrink(rzShare / tgtShare - 1, off.rzTargets, 25) : 0;
    const airEdge = tgtShare > 0 && p.position !== "RB" ? shrink(airShare / tgtShare - 1, rec.targets, 40) : 0;
    const w = LAYER_WEIGHTS.volume;
    const tdMult = 1 + clamp(0.3 * rzEdge * w, -0.15, 0.15);
    const ydMult = 1 + clamp(0.1 * airEdge * w, -0.04, 0.04);
    if (Math.abs(tdMult - 1) >= 0.02 || Math.abs(ydMult - 1) >= 0.01)
      out.push({
        key: "volume",
        scale: [
          { prefixes: ["rec_td"], mult: tdMult },
          { prefixes: ["rec_yd"], mult: ydMult },
        ],
        note:
          rzShare >= 0.2 && rzEdge > 0.15
            ? `Gets ${Math.round(rzShare * 100)}% of his team's red-zone targets`
            : airShare >= 0.3 && airEdge > 0.15
              ? `Owns ${Math.round(airShare * 100)}% of his team's air yards`
              : null,
      });
  }

  // 5. Pressure: a fierce rush against a leaky line trims passing and the
  //    deep game most.
  if ((p.position === "QB" || passCatcher) && def && off && lg.pressure > 0 && def.dropbacks >= 60 && off.dropbacks >= 60) {
    const defRel = def.pressures / def.dropbacks / lg.pressure;
    const offRel = off.pressures / off.dropbacks / lg.pressure;
    const ratio = 0.6 * defRel + 0.4 * offRel;
    const cap = LAYER_CAPS.pressure * (p.deep ? 1 : 0.6);
    const mult = 1 + clamp(-0.15 * (ratio - 1) * (p.deep ? 1.5 : 1) * LAYER_WEIGHTS.pressure, -cap, cap);
    if (Math.abs(mult - 1) >= 0.01)
      out.push({
        key: "pressure",
        scale: [{ prefixes: p.position === "QB" ? ["pass_yd", "pass_td"] : ["rec_yd", "rec_td"], mult }],
        note: mult <= 0.98 ? `${p.opponent}'s pass rush vs this line` : mult >= 1.02 ? `Clean pockets likely vs ${p.opponent}` : null,
      });
  }
  if (ctx.pff) out.push(...pffEffects(ctx.pff, p));
  return out;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/**
 * PFF layers.
 *  - routes: expected targets = recent route rate x team dropbacks x his
 *    (shrunk) targets per route, vs the targets his stat lines show. Catches a
 *    role change (more routes) before the box score does.
 *  - trench: team pass-block grade vs opponent pass-rush grade (passing and
 *    receiving), run-block vs run-defense (rushing), opponent coverage grade
 *    (receiving). Grades are season-to-date, snap-weighted, through last week.
 */
export function pffEffects(ctx: PffContext, p: LayerPlayer): LayerEffect[] {
  const out: LayerEffect[] = [];
  const wk = ctx.players[p.id] ?? [];
  const own = ctx.units[p.team];
  const opp = ctx.units[p.opponent];
  if (["WR", "TE", "RB"].includes(p.position) && wk.length >= 3 && own && own.games >= 3 && own.db > 0 && p.targets != null && p.targets > 0) {
    const routes = wk.reduce((a, w) => a + (w.routes ?? 0), 0);
    const tgts = wk.reduce((a, w) => a + (w.tgt ?? 0), 0);
    const base = p.position === "RB" ? 0.2 : p.position === "TE" ? 0.19 : 0.21;
    const tprr = (tgts + base * 60) / (routes + 60);
    const recent = mean(wk.slice(-2).map((w) => w.routeRate).filter((x): x is number => x != null));
    const before = mean(wk.slice(0, -2).map((w) => w.routeRate).filter((x): x is number => x != null));
    // Only a real role change: steady roles are already in his recent targets.
    if (recent != null && before != null && Math.abs(recent - before) >= 8) {
      const expected = (recent / 100) * (own.db / own.games) * tprr;
      let mult = 1 + clamp(0.5 * (expected / p.targets - 1) * LAYER_WEIGHTS.routes, -LAYER_CAPS.routes, LAYER_CAPS.routes);
      // The move follows the role change (Dec 19, 2026): fewer routes never lifts him and more routes never
      // cuts him. Tee Higgins ran fewer routes (95% → 87%) but drew few targets, and this lifted him +1.9.
      if ((recent < before && mult > 1) || (recent > before && mult < 1)) mult = 1;
      if (Math.abs(mult - 1) >= 0.01)
        out.push({
          key: "routes",
          scale: [{ prefixes: ["rec"], mult }],
          note:
            before != null && Math.abs(recent - before) >= 8
              ? `Running a route on ${Math.round(recent)}% of dropbacks lately (was ${Math.round(before)}%)`
              : Math.abs(mult - 1) >= 0.04
                ? `${Math.round(tprr * 100)}% of his routes draw a target`
                : null,
        });
    }
  }
  if (own && opp && own.games >= 3 && opp.games >= 3) {
    const g = (v: number | undefined) => (v == null ? 0 : v - 65); // PFF grades centre near the mid-60s
    const passEdge = (g(own.pb) - g(opp.pr)) / 10;
    const runEdge = (g(own.rb) - g(opp.rd)) / 10;
    const covEdge = -g(opp.cv) / 10;
    const cap = LAYER_CAPS.trench;
    const w = LAYER_WEIGHTS.trench;
    const scale: LayerEffect["scale"] = [];
    if (p.position === "QB") scale.push({ prefixes: ["pass_"], mult: 1 + clamp(0.02 * passEdge * w, -cap, cap) });
    if (p.position === "WR" || p.position === "TE") scale.push({ prefixes: ["rec"], mult: 1 + clamp((0.012 * passEdge + 0.015 * covEdge) * w, -cap, cap) });
    if (p.position === "RB" || p.position === "QB") scale.push({ prefixes: ["rush_"], mult: 1 + clamp(0.025 * runEdge * w, -cap, cap) });
    const big = scale.reduce((m, s) => (Math.abs(s.mult - 1) > Math.abs(m - 1) ? s.mult : m), 1);
    if (Math.abs(big - 1) >= 0.01)
      out.push({
        key: "trench",
        scale,
        note:
          Math.abs(big - 1) < 0.025 ? null
            : p.position === "RB" ? `${big > 1 ? "His run blocking has the edge on" : "Run blocking is outmatched by"} ${p.opponent}'s front`
              : big > 1 ? `Pass protection should hold up vs ${p.opponent}` : `${p.opponent}'s pass rush/coverage grades are a problem`,
      });
  }
  return out;
}

export { league as leagueBaselines };
