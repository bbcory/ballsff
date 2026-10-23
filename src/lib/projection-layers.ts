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
}

export type LayerKey = "slot" | "pace" | "volume" | "pressure";
export const LAYER_KEYS: LayerKey[] = ["slot", "pace", "volume", "pressure"];

/** Weight per layer (1 = as designed); tune here. */
export const LAYER_WEIGHTS: Record<LayerKey, number> = { slot: 1, pace: 1, volume: 1, pressure: 1 };
/** Largest move each layer may make to a projection, either way. */
export const LAYER_CAPS: Record<LayerKey, number> = { slot: 0.08, pace: 0.05, volume: 0.06, pressure: 0.04 };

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
  return out;
}

export { league as leagueBaselines };
