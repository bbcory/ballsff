import type { LabPlayer } from "./lab";
import { depthChart, availability } from "./player-context";
import { upcomingScheduleRanks, type LabIntel } from "./lab-boards";

export interface PickupGrade { letter: string; score: number; reasons: string[] }
export interface PickupOptions {
  intel?: LabIntel | null;
  /** Full pool preserves the injured starter when grading available backups. */
  players?: LabPlayer[] | undefined;
  gains?: ReadonlyMap<string, number> | undefined;
  group?: "stash" | "stream" | undefined;
}

/** Percentile of opportunity among available peers, never an overall player grade. */
const peerValues = new WeakMap<LabPlayer[], Map<string, { intel: unknown; players: unknown; gains: unknown; values: number[] }>>();

export function pickupGrade(player: LabPlayer, available: LabPlayer[], options: PickupOptions = {}): PickupGrade {
  const { intel, gains } = options;
  const roles = depthChart(options.players ?? available, intel?.usage);
  const peers = available.filter((p) => options.group === "stash"
    ? availability(p.injury) === "out" && p.pos === player.pos
    : p.pos === player.pos && (options.group === "stream" || availability(p.injury) !== "out"));
  if (!peers.some((p) => p.id === player.id)) peers.push(player);
  const replacement = [...peers].sort((a, b) => a.perWeek - b.perWeek)[Math.floor((peers.length - 1) / 2)]?.perWeek ?? 0;
  const sched = upcomingScheduleRanks(intel ?? null, player.pos, intel?.week ?? 1);
  const evaluate = (p: LabPlayer) => {
    const gain = gains?.get(p.id);
    let value = gain !== undefined ? gain : p.perWeek - replacement;
    const reasons = [gain !== undefined ? `Adds ${gain.toFixed(1)} pts/week to your best lineup.` : `${p.perWeek.toFixed(1)} pts/week vs ${replacement.toFixed(1)} for a typical available ${p.pos}.`];
    const u = [...(intel?.usage[p.id] ?? [])].sort((a, b) => b.w - a.w);
    const volume = (x: typeof u[number]) => x.car + (x.tgt ?? 0);
    if (u.length >= 3 && (volume(u[0]!) + volume(u[1]!)) / 2 > volume(u[2]!) * 1.15) {
      value += 1.5; reasons.push("Usage is rising — more carries and targets lately.");
    } else if (p.trend >= 1) { value += 1; reasons.push("Projection is rising: a developing breakout signal."); }
    const role = roles.get(p.id);
    if (role?.fillIn || role?.leadOnIr) { value += 3; reasons.push(role.note ?? "An injured starter opens a path to more work."); }
    else if (p.pos === "RB" && role?.order === 2) { value += 1.5; reasons.push(`Lead-in-waiting behind ${role.lead?.name ?? "the starter"}: handcuff upside.`); }
    const rostered = intel?.rostered[p.id];
    if (rostered !== undefined) { value += (100 - rostered) / 200; reasons.push(`${Math.round(rostered)}% rostered — widely available.`); }
    const rank = sched.get(p.team);
    if (rank !== undefined && rank <= Math.max(1, sched.size / 4)) { value += 0.5; reasons.push("A soft upcoming schedule helps the short-term outlook."); }
    return { value, reasons };
  };
  const own = evaluate(player);
  // Every player on a list is graded against the same peers: their values are worked out once per list, not once per row.
  const kept = peerValues.get(available) ?? peerValues.set(available, new Map()).get(available)!;
  const listed = peers.length && peers[peers.length - 1] === player && !available.includes(player) ? null : `${player.pos}|${options.group ?? ""}`;
  const same = listed ? kept.get(listed) : undefined;
  const values = same && same.intel === intel && same.players === options.players && same.gains === gains ? same.values : peers.map((p) => evaluate(p).value);
  if (listed && values !== same?.values) kept.set(listed, { intel, players: options.players, gains, values });
  const below = values.filter((v) => v < own.value).length;
  const tied = values.filter((v) => v === own.value).length;
  const score = Math.round(100 * (below + (tied - 1) / 2) / Math.max(1, values.length - 1));
  // An isolated player has no comparative evidence, so stay neutral.
  const normalized = values.length === 1 ? 50 : score;
  const grade = normalized >= 97 ? "A+" : normalized >= 90 ? "A" : normalized >= 85 ? "A-" : normalized >= 78 ? "B+" : normalized >= 70 ? "B" : normalized >= 63 ? "B-" : normalized >= 56 ? "C+" : normalized >= 44 ? "C" : normalized >= 37 ? "C-" : normalized >= 30 ? "D+" : normalized >= 20 ? "D" : "F";
  return { letter: grade, score: normalized, reasons: [own.reasons[0]!, ...own.reasons.slice(1, 3), ...(own.reasons.length === 1 ? ["Compared only with available players in this position and pickup group."] : [])] };
}
