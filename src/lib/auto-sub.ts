/**
 * Auto-sub for late scratches (Dec 11, 2026). Pure, tested in tests/auto-sub.test.ts. The job
 * that runs it and the per-team switch: auto-sub.server.ts.
 *
 * A league allows it (schedule.auto_sub) and each manager turns it on for his own team. When a
 * starter is ruled out (Out, IR, PUP, suspended) and his game hasn't kicked off, the best-projected
 * healthy bench player who fits that spot and hasn't played takes it, and the scratched player goes
 * to the bench. Doubtful and Questionable starters are left alone: that call is the manager's.
 * One bench player fills one spot; if nobody fits, nothing moves and the normal alert still goes out.
 */
import { nflSlotAccepts } from "./nfl-slots";

export interface SubSlot {
  slotId: string;
  slot: string;
  player: { id: string; name: string; position: string; injury: string | null; gameStatus: "pre" | "in" | "post" | "bye"; kickoff: string | null; projected: number } | null;
}
export interface SubMove { starterSlotId: string; benchSlotId: string; slot: string; out: { id: string; name: string }; in: { id: string; name: string; projected: number } }

const RULED_OUT = new Set(["o", "out", "ir", "pup", "sus", "suspended"]);
const NOT_HEALTHY = new Set([...RULED_OUT, "d", "doubtful"]);
const tag = (s: string | null | undefined) => String(s ?? "").trim().toLowerCase();

/** True when his game hasn't started (by status and by the clock, so a slow feed can't leave a started game open). */
export function notStarted(p: { gameStatus: string; kickoff: string | null }, now: number): boolean {
  return p.gameStatus === "pre" && !(p.kickoff && Date.parse(p.kickoff) <= now);
}

/** The swaps to make for one lineup right now. */
export function planAutoSubs(slots: SubSlot[], now: number): SubMove[] {
  const moves: SubMove[] = [];
  const used = new Set<string>();
  const bench = slots.filter((s) => s.slot === "BN" && s.player && notStarted(s.player, now) && !NOT_HEALTHY.has(tag(s.player.injury)) && s.player.projected > 0);
  for (const s of slots) {
    if (s.slot === "BN" || s.slot === "IR" || !s.player) continue;
    if (!RULED_OUT.has(tag(s.player.injury)) || !notStarted(s.player, now)) continue;
    const pick = bench.filter((b) => !used.has(b.slotId) && nflSlotAccepts(s.slot, b.player!.position)).sort((a, b) => b.player!.projected - a.player!.projected)[0];
    if (!pick) continue;
    used.add(pick.slotId);
    moves.push({ starterSlotId: s.slotId, benchSlotId: pick.slotId, slot: s.slot, out: { id: s.player.id, name: s.player.name }, in: { id: pick.player!.id, name: pick.player!.name, projected: pick.player!.projected } });
  }
  return moves;
}

/** The notification for a set of swaps. */
export function subMessage(moves: SubMove[]): { title: string; body: string } {
  const m = moves[0]!;
  return moves.length === 1
    ? { title: `Auto-sub: ${m.in.name} in for ${m.out.name}`, body: `${m.out.name} was ruled out, so ${m.in.name} is starting at ${m.slot}. You can change it until kickoff.` }
    : { title: `Auto-sub: ${moves.length} lineup changes`, body: `${moves.map((x) => `${x.in.name} in for ${x.out.name}`).join(", ")}. You can change them until kickoff.` };
}
