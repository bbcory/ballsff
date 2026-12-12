/**
 * Situational NFL live projections. Pure, client-safe.
 *
 * Replaces straight clock decay (projection × seconds-left / 3600) with a
 * script-aware share of the pre-game projection that is still to come:
 *  - trailing teams late throw far more (2-minute drill, comeback mode),
 *  - leading teams late run the clock (pass-catchers fade, the lead back gains),
 *  - a tie at the end of regulation or overtime keeps real possessions alive,
 *  - the offense with the ball gets the equity of its current drive (more in the red zone),
 *  - blowouts trim starter volume.
 * Inputs are only confirmed scoreboard facts; the league's own scoring stays
 * inside the pre-game projection, so custom rules (TE premium etc.) carry through.
 */

export interface LiveGameFacts {
  status: "pre" | "in" | "post";
  period: number;
  /** Regulation seconds left (OT periods report only their own clock). */
  secondsRemaining: number;
  /** Clock text like "1:45"; used to read the overtime clock. */
  clock: string;
  teamScore: number;
  oppScore: number;
  hasPossession: boolean;
  isRedZone: boolean;
  stale?: boolean;
}

export type LiveScript = "normal" | "two_minute" | "comeback" | "clock_kill" | "protect_lead" | "blowout" | "overtime" | "ot_likely";

export const LIVE_SCRIPT_LABEL: Record<LiveScript, string> = {
  normal: "",
  two_minute: "2-min drill",
  comeback: "Comeback mode",
  clock_kill: "Running out the clock",
  protect_lead: "Protecting lead",
  blowout: "Blowout",
  overtime: "Overtime",
  ot_likely: "Heading to OT",
};

type Role = "pass" | "rb" | "k" | "dst";

function role(position: string): Role {
  const p = position.toUpperCase();
  if (p === "RB" || p === "FB") return "rb";
  if (p === "K" || p === "PK") return "k";
  if (p === "DEF" || p === "DST" || p === "D/ST") return "dst";
  return "pass"; // QB, WR, TE
}

function clockSeconds(clock: string) {
  const m = /^(\d+):(\d{2})/.exec(clock.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : 0;
}

/** One average offensive drive is about 1/11 of a team's game. */
const DRIVE_SHARE = 1 / 11;

export function liveScript(g: LiveGameFacts): LiveScript {
  if (g.status !== "in") return "normal";
  if (g.period >= 5) return "overtime";
  const margin = g.teamScore - g.oppScore;
  const secs = g.secondsRemaining;
  const lateQ3 = g.period >= 3 && secs <= 1200;
  if (Math.abs(margin) >= 25 && lateQ3) return "blowout";
  if (g.period === 4 && secs <= 30 && margin === 0) return "ot_likely";
  if (g.period < 4) return "normal";
  if (margin < 0 && -margin <= 8 && secs <= 180) return "two_minute";
  if (margin < 0 && secs <= 600) return "comeback";
  if (margin >= 9 && secs <= 300) return "clock_kill";
  if (margin > 0 && margin <= 8 && secs <= 180) return "protect_lead";
  return "normal";
}

/** Volume multipliers on remaining time, per role, for a script. */
function multiplier(script: LiveScript, r: Role, g: LiveGameFacts) {
  const margin = g.teamScore - g.oppScore;
  switch (script) {
    case "two_minute":
      // Hurry-up: snaps every ~15s instead of ~35s, 85-95% dropbacks.
      return r === "pass" ? 2.6 : r === "rb" ? 0.9 : r === "k" ? (-margin <= 3 ? 1.8 : 0.6) : 0.6;
    case "comeback":
      return r === "pass" ? 1.7 : r === "rb" ? 0.7 : r === "k" ? 0.8 : 0.7;
    case "clock_kill":
      return r === "pass" ? 0.25 : r === "rb" ? 1.5 : r === "k" ? 0.6 : 1.5;
    case "protect_lead":
      return r === "pass" ? 0.5 : r === "rb" ? 1.4 : r === "k" ? 1 : 1.3;
    case "blowout":
      // Starters' snaps get trimmed; trailing side still throws some.
      return margin < 0 ? (r === "pass" ? 0.9 : 0.5) : r === "pass" ? 0.4 : r === "rb" ? 0.8 : 1;
    default:
      return 1;
  }
}

export interface LiveShare {
  /** Fraction of the pre-game projection still expected (0..~0.35 late). */
  share: number;
  script: LiveScript;
}

export function liveRemainingShare(position: string, g: LiveGameFacts): LiveShare {
  if (g.status === "pre") return { share: 1, script: "normal" };
  if (g.status !== "in" || g.stale) return { share: 0, script: "normal" };
  const r = role(position);
  const script = liveScript(g);
  const margin = g.teamScore - g.oppScore;
  let share: number;
  if (script === "overtime") {
    // OT: roughly one possession each left, scaled by OT clock; whoever is
    // behind after a field goal must throw.
    const left = Math.min(1, clockSeconds(g.clock) / 600);
    share = DRIVE_SHARE * (0.6 + 0.8 * left);
    if (margin < 0) share *= r === "pass" ? 1.6 : r === "rb" ? 0.7 : 1;
  } else if (script === "ot_likely") {
    share = DRIVE_SHARE * 0.9;
  } else {
    share = (Math.max(0, g.secondsRemaining) / 3600) * multiplier(script, r, g);
  }
  // Current drive equity for the offense with the ball (not for D/ST/K wholesale).
  if (g.hasPossession && r !== "dst") {
    const drive = g.isRedZone ? 0.06 : 0.025;
    share += r === "k" ? drive * 0.6 : drive;
  }
  // Opponent forced to throw late means more sacks/takeaways for this D/ST.
  if (r === "dst" && margin > 0 && (script === "clock_kill" || script === "protect_lead") && !g.hasPossession) {
    share += 0.02;
  }
  return { share: Math.max(0, Math.min(1, share)), script };
}

/** Points so far + script-aware remaining. Never below points already scored. */
export function situationalLiveProjection(input: {
  points: number;
  projected: number;
  position: string;
  game: LiveGameFacts | null;
  /** Feed confirmed the player is out for the rest of the game. */
  outForGame?: boolean;
  /** In-game injury code from the live feed's play text (see LIVE_INJURY_KEY). */
  liveInjury?: number | undefined;
}): { liveProjected: number; script: LiveScript } {
  const { points, projected, position, game } = input;
  if (!game) return { liveProjected: points, script: "normal" };
  if (game.status === "pre") return { liveProjected: projected, script: "normal" };
  if (game.status === "post" || game.stale || input.outForGame || input.liveInjury === LIVE_INJURY.out || input.liveInjury === LIVE_INJURY.doubtful) return { liveProjected: points, script: "normal" };
  const { share, script } = liveRemainingShare(position, game);
  const live = points + Math.max(0, projected) * share * liveInjuryFactor(input.liveInjury);
  return { liveProjected: Math.round(Math.max(points, live) * 100) / 100, script };
}

/** Stat-line key the live feed writes when play text reports an in-game injury. Not a scoring key. */
export const LIVE_INJURY_KEY = "live_inj";
/** 1 = ruled out, 2 = doubtful to return, 3 = questionable / hurt on the play (until he returns). */
export const LIVE_INJURY = { out: 1, doubtful: 2, questionable: 3 } as const;

/** Share of remaining projection kept for an in-game injury. Out = nothing left. */
export function liveInjuryFactor(code: number | undefined) {
  if (code === LIVE_INJURY.out) return 0;
  // Doubtful to return counts as out for the rest of the game (Dec 12, 2026; same rule as the weekly tag). If he comes back the feed clears the code.
  if (code === LIVE_INJURY.doubtful) return 0;
  if (code === LIVE_INJURY.questionable) return 0.5;
  return 1;
}

export function liveInjuryCode(stats: Record<string, number> | null | undefined) {
  const v = stats?.[LIVE_INJURY_KEY];
  return typeof v === "number" && v > 0 ? v : undefined;
}
