/**
 * Startup draft pick trading (pure, tested). A startup pick is named by its
 * round and the team it started with — "su:<round>:<teamId>" — so it keeps
 * its identity before the draft (when the order can still change) and during
 * it. Rookie picks are separate (dynasty_pick_assets) and follow none of the
 * rules here.
 */

export const STARTUP_PREFIX = "su:";

export function isStartupPick(id: string | null | undefined): id is string {
  return typeof id === "string" && id.startsWith(STARTUP_PREFIX);
}

export function startupPickKey(round: number, originalTeamId: string) {
  return `${STARTUP_PREFIX}${round}:${originalTeamId}`;
}

export function parseStartupPick(id: string): { round: number; originalTeamId: string } | null {
  if (!isStartupPick(id)) return null;
  const rest = id.slice(STARTUP_PREFIX.length);
  const i = rest.indexOf(":");
  const round = Number(rest.slice(0, i));
  const originalTeamId = rest.slice(i + 1);
  return i > 0 && Number.isInteger(round) && round >= 1 && originalTeamId ? { round, originalTeamId } : null;
}

/** Snake draft: the overall number and pick-in-round of a team's pick (draft slot 1..n) in a round. */
export function snakeOverall(round: number, slot: number, teamCount: number) {
  const inRound = round % 2 === 1 ? slot : teamCount - slot + 1;
  return { overall: (round - 1) * teamCount + inRound, inRound };
}

export function startupPickLabel(round: number, inRound: number) {
  return `Startup ${round}.${String(inRound).padStart(2, "0")}`;
}

export interface TradeMove {
  kind: "player" | "pick";
  id: string;
  from: string;
  to: string;
}

/**
 * While the startup draft hasn't finished, every team must get back as many
 * players and startup picks as it sends — otherwise one team would draft (or
 * end up holding) more players than its roster has room for. Rookie picks
 * don't count. Returns the first problem in plain words, or null.
 */
export function startupBalanceProblem(moves: TradeMove[], teamName: (id: string) => string = () => "A team") {
  const counted = moves.filter((m) => m.kind === "player" || isStartupPick(m.id));
  const net = new Map<string, { out: number; in: number }>();
  for (const m of counted) {
    const f = net.get(m.from) ?? { out: 0, in: 0 };
    f.out++;
    net.set(m.from, f);
    const t = net.get(m.to) ?? { out: 0, in: 0 };
    t.in++;
    net.set(m.to, t);
  }
  for (const [team, n] of net) {
    if (n.in !== n.out) {
      const word = (k: number) => `${k} ${k === 1 ? "player or startup pick" : "players or startup picks"}`;
      return `Until the startup draft is done, every team has to get back as many players and startup picks as it sends, so nobody ends up with too many players. ${teamName(team)} would send ${word(n.out)} and get ${n.in}. Rookie picks don't count toward this.`;
    }
  }
  return null;
}

/**
 * What a startup pick is worth in a trade: the value of the player the board
 * expects to still be there at that pick. `available` is the value of every
 * undrafted player, best first; `firstOpen` is the overall number now on the
 * clock (1 before the draft).
 */
export function expectedPickValue(overall: number, firstOpen: number, available: number[]) {
  if (!available.length) return 0;
  const i = Math.max(0, overall - Math.max(1, firstOpen));
  return available[Math.min(i, available.length - 1)] ?? 0;
}
