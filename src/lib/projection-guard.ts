/**
 * Projection watchdog (Dec 13, 2026; Cory: "we need to ensure something like this NEVER happens
 * again"). Pure rules; projection.server.ts runs them after every rebuild, saves the result for
 * the admin panel and pushes the site admin when something new turns up.
 *
 * It reads the FINISHED numbers, not the steps that made them, so it catches a broken result
 * whatever broke it:
 *  - work-lost: a back with real work is newly out and the backs playing are projected for well
 *    under the room's usual carries (his work went to nobody).
 *  - no-lead: a team that hands off plenty has no back projected for a starter's workload.
 *  - drop: a player's number fell hard between two builds while his injury tag and the outside
 *    weekly number stayed where they were (nothing about him changed, so the model did it).
 */
export interface WatchBack {
  name: string;
  /** Carries a game lately (his healthy level). */
  usual: number;
  /** Share of his role lost this week (1 = out). */
  lost: number;
  activeRecently: boolean;
  /** Tagged healthy but not really in the backfield. */
  idle: boolean;
  /** Carries the finished projection gives him. */
  projected: number;
}
export interface WatchRoom { team: string; backs: WatchBack[]; /** "targets" = the team's pass catchers (flag only). Default: running back carries. */ kind?: "carries" | "targets" }
export interface WatchSeen { points: number; anchor: number | null; tag: string }
export interface WatchPlayer extends WatchSeen { id: string; name: string; position: string; team: string }
export interface WatchFlag { kind: "work-lost" | "targets-lost" | "no-lead" | "drop"; key: string; text: string }

export const WATCH = {
  /** A ruled-out back with this many carries a game leaves real work behind. */
  realWork: 4,
  /** Playing backs under this share of the room's usual carries = work lost. */
  roomFloor: 0.75,
  /** A room this busy should have a back with at least `leadCarries`. */
  /** Passing game: an out pass catcher with this many targets a game, and the floor for the rest. */
  realTargets: 5,
  targetsFloor: 0.75,
  busyRoom: 18,
  leadCarries: 7,
  /** Drop: he was at least this, fell by at least `dropPoints` and to under `dropRatio` of it. */
  dropFrom: 6,
  dropPoints: 3,
  dropRatio: 0.65,
  /** The outside number counts as unchanged within this many points. */
  sameAnchor: 1.5,
} as const;

const norm = (tag: string) => tag.trim().toUpperCase();

export function roomFlags(rooms: WatchRoom[]): WatchFlag[] {
  const flags: WatchFlag[] = [];
  for (const room of rooms) {
    if (room.kind === "targets") {
      const gone = room.backs.filter((b) => b.lost >= 0.5 && b.activeRecently && b.usual >= WATCH.realTargets);
      const rest = room.backs.filter((b) => b.lost < 0.5 && !b.idle);
      const was = [...gone, ...rest].reduce((n, b) => n + Math.max(0, b.usual), 0);
      const now = rest.reduce((n, b) => n + Math.max(0, b.projected), 0);
      if (gone.length && was > 0 && now < was * WATCH.targetsFloor)
        flags.push({
          kind: "targets-lost",
          key: `targets-lost:${room.team}`,
          text: `${room.team}: ${gone.map((b) => b.name).join(" and ")} out, and the pass catchers playing are projected for ${now.toFixed(0)} of the team's usual ${was.toFixed(0)} targets.`,
        });
      continue;
    }
    const out = room.backs.filter((b) => b.lost >= 0.5 && b.activeRecently && b.usual >= WATCH.realWork);
    const healthy = room.backs.filter((b) => b.lost < 0.5 && !b.idle);
    const usual = [...out, ...healthy].reduce((n, b) => n + Math.max(0, b.usual), 0);
    const projected = healthy.reduce((n, b) => n + Math.max(0, b.projected), 0);
    if (out.length && usual > 0 && projected < usual * WATCH.roomFloor) {
      flags.push({
        kind: "work-lost",
        key: `work-lost:${room.team}`,
        text: `${room.team}: ${out.map((b) => b.name).join(" and ")} out, and the backs playing are projected for ${projected.toFixed(0)} of the room's usual ${usual.toFixed(0)} carries.`,
      });
      continue;
    }
    const top = [...healthy].sort((a, b) => b.projected - a.projected)[0];
    if (top && usual >= WATCH.busyRoom && top.projected < WATCH.leadCarries) {
      flags.push({
        kind: "no-lead",
        key: `no-lead:${room.team}`,
        text: `${room.team}: the room averages ${usual.toFixed(0)} carries a game, but its top back (${top.name}) is projected for only ${top.projected.toFixed(0)}.`,
      });
    }
  }
  return flags;
}

/** Players whose number fell hard since the last build with nothing about them changed. */
export function dropFlags(now: WatchPlayer[], before: Record<string, WatchSeen>, limit = 12): WatchFlag[] {
  const drops: Array<{ p: WatchPlayer; was: number }> = [];
  for (const p of now) {
    const b = before[p.id];
    if (!b || b.points < WATCH.dropFrom) continue;
    // Out now, or a zero: that is a status call, not an unexplained move.
    if (!(p.points > 0) || norm(p.tag) !== norm(b.tag)) continue;
    if (Math.abs((p.anchor ?? 0) - (b.anchor ?? 0)) > WATCH.sameAnchor) continue;
    if (b.points - p.points >= WATCH.dropPoints && p.points <= b.points * WATCH.dropRatio) drops.push({ p, was: b.points });
  }
  return drops
    .sort((x, y) => y.was - y.p.points - (x.was - x.p.points))
    .slice(0, limit)
    .map(({ p, was }) => ({
      kind: "drop" as const,
      key: `drop:${p.id}:${Math.round(p.points)}`,
      text: `${p.name} (${p.team} ${p.position}) fell from ${was.toFixed(1)} to ${p.points.toFixed(1)} with the same injury tag and the same outside number.`,
    }));
}

/** What to remember about this build for the next comparison (players worth watching only). */
export function seenFrom(now: WatchPlayer[]): Record<string, WatchSeen> {
  const out: Record<string, WatchSeen> = {};
  for (const p of now) if (p.points >= WATCH.dropFrom - 2) out[p.id] = { points: Math.round(p.points * 10) / 10, anchor: p.anchor == null ? null : Math.round(p.anchor * 10) / 10, tag: norm(p.tag) };
  return out;
}

/** Flags not pushed in the last `quietMs`; returns them and the updated ledger. */
export function newFlags(flags: WatchFlag[], alerted: Record<string, string>, nowMs: number, quietMs = 12 * 3600_000): { fresh: WatchFlag[]; alerted: Record<string, string> } {
  const keep: Record<string, string> = {};
  for (const [k, at] of Object.entries(alerted)) if (nowMs - Date.parse(at) < quietMs) keep[k] = at;
  const fresh = flags.filter((f) => !keep[f.key]);
  for (const f of fresh) keep[f.key] = new Date(nowMs).toISOString();
  return { fresh, alerted: keep };
}
