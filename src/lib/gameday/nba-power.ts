import type { NbaPack } from "@/lib/rebuild/nba/pack";

/** A basketball team's overall in Gameday: the eight men who play, the ones who play most counting more. */
export function nbaTeamPower(pack: NbaPack, team: number): number {
  const ps = pack.players.filter((p) => p.t === team && p.r !== "tw").sort((a, b) => b.mpg - a.mpg).slice(0, 8);
  const w = (k: number) => 8 - k * 0.6;
  return Math.round(ps.reduce((s, p, k) => s + p.ovr * w(k), 0) / Math.max(1, ps.reduce((s, _, k) => s + w(k), 0)));
}
