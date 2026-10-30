/**
 * Game Day War Room: decides which fantasy starters a live NFL play involves.
 * Pure — only uses feed facts (athlete id, role, team, turnover/scoring flags).
 * Never treats a defensive play lead (tackler) as an offensive player.
 */

export type Side = "me" | "opp";

export interface WarStarter {
  playerId: string;
  name: string;
  position: string;
  nflTeam: string;
  espnId: string | null;
  side: Side;
  points: number;
}

export interface WarPlayInput {
  team: string;
  playType: string;
  athleteId: string | null;
  athleteRole: string | null;
  isScoring: boolean;
  isTurnover: boolean;
}

const OFFENSE_ROLES = new Set([
  "receiving", "receiver", "rushing", "rusher", "passing", "passer",
  "kicking", "kicker", "scorer", "fumbles",
]);

/** Starters a play involves, with a short reason for each. */
export function involvedStarters(
  play: WarPlayInput,
  gameTeams: [string, string],
  starters: WarStarter[],
): { starter: WarStarter; why: "lead" | "qb" | "defense" }[] {
  const out: { starter: WarStarter; why: "lead" | "qb" | "defense" }[] = [];
  const role = (play.athleteRole ?? "").toLowerCase();
  const inGame = starters.filter((s) => gameTeams.includes(s.nflTeam));
  if (play.athleteId && OFFENSE_ROLES.has(role)) {
    for (const s of inGame) {
      if (s.espnId && s.espnId === play.athleteId && s.nflTeam === play.team && s.position !== "DEF") {
        out.push({ starter: s, why: "lead" });
      }
    }
  }
  // A catch also counts for that team's starting QB.
  if (role === "receiving" || role === "receiver") {
    for (const s of inGame) {
      if (s.position === "QB" && s.nflTeam === play.team && !out.some((o) => o.starter === s)) {
        out.push({ starter: s, why: "qb" });
      }
    }
  }
  // D/ST: takeaways and sacks against the other offense.
  const sack = /sack/i.test(play.playType);
  if (play.isTurnover || sack) {
    for (const s of inGame) {
      if (s.position === "DEF" && play.team && s.nflTeam !== play.team) {
        out.push({ starter: s, why: "defense" });
      }
    }
  }
  return out;
}
