/**
 * Member profile (the page you see for another person) — pure rules, tested in
 * tests/member-profile.test.ts. Head-to-head and career records are built from
 * the same league games the Rivalries screen uses (rivalry-data.server.ts).
 */

export interface ProfileGame {
  season: number;
  week: number;
  homeId: string;
  awayId: string;
  homePts: number;
  awayPts: number;
  playoff?: boolean;
}

export interface WLT { w: number; l: number; t: number }

export const recordText = (r: WLT) => `${r.w}-${r.l}${r.t ? `-${r.t}` : ""}`;

/** One team's record over a set of games (optionally one season only). */
export function teamRecord(games: ProfileGame[], teamIds: Set<string>, season?: number): WLT {
  const out: WLT = { w: 0, l: 0, t: 0 };
  for (const g of games) {
    if (season !== undefined && g.season !== season) continue;
    const home = teamIds.has(g.homeId), away = teamIds.has(g.awayId);
    if (home === away) continue; // not theirs, or both sides theirs
    const mine = home ? g.homePts : g.awayPts, theirs = home ? g.awayPts : g.homePts;
    if (mine > theirs) out.w += 1; else if (mine < theirs) out.l += 1; else out.t += 1;
  }
  return out;
}

export interface HeadToHead extends WLT {
  games: number;
  playoffs: number;
  /** Most recent meeting, from the viewer's side. */
  last: { season: number; week: number; mine: number; theirs: number } | null;
}

/** The viewer's record against the member across the games both played in. */
export function headToHead(games: ProfileGame[], viewerTeams: Set<string>, memberTeams: Set<string>): HeadToHead {
  const out: HeadToHead = { w: 0, l: 0, t: 0, games: 0, playoffs: 0, last: null };
  for (const g of games) {
    const vHome = viewerTeams.has(g.homeId) && memberTeams.has(g.awayId);
    const vAway = viewerTeams.has(g.awayId) && memberTeams.has(g.homeId);
    if (!vHome && !vAway) continue;
    const mine = vHome ? g.homePts : g.awayPts, theirs = vHome ? g.awayPts : g.homePts;
    out.games += 1;
    if (g.playoff) out.playoffs += 1;
    if (mine > theirs) out.w += 1; else if (mine < theirs) out.l += 1; else out.t += 1;
    if (!out.last || g.season > out.last.season || (g.season === out.last.season && g.week > out.last.week)) {
      out.last = { season: g.season, week: g.week, mine, theirs };
    }
  }
  return out;
}

export function addRecords(a: WLT, b: WLT): WLT {
  return { w: a.w + b.w, l: a.l + b.l, t: a.t + b.t };
}

export function mergeHeadToHead(list: HeadToHead[]): HeadToHead {
  const out: HeadToHead = { w: 0, l: 0, t: 0, games: 0, playoffs: 0, last: null };
  for (const h of list) {
    out.w += h.w; out.l += h.l; out.t += h.t; out.games += h.games; out.playoffs += h.playoffs;
    if (h.last && (!out.last || h.last.season > out.last.season || (h.last.season === out.last.season && h.last.week > out.last.week))) out.last = h.last;
  }
  return out;
}

/** People both of you are friends with (friends = follow each other). */
export function mutualIds(viewerFriends: string[], memberFriends: string[], exclude: string[] = []): string[] {
  const mine = new Set(viewerFriends), skip = new Set(exclude);
  return memberFriends.filter((id) => mine.has(id) && !skip.has(id));
}

/** "Since Nov 2026" from a created_at timestamp. */
export function memberSince(createdAt: string | null | undefined): string | null {
  if (!createdAt) return null;
  const d = new Date(createdAt);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
}

/** "Active now", "Active 3h ago", "Active Dec 2". Null when hidden or unknown. */
export function lastSeenText(lastSeenAt: string | null | undefined, now: Date): string | null {
  if (!lastSeenAt) return null;
  const t = Date.parse(lastSeenAt);
  if (Number.isNaN(t)) return null;
  const min = Math.floor((now.getTime() - t) / 60_000);
  if (min < 10) return "Active now";
  if (min < 60) return `Active ${min}m ago`;
  if (min < 24 * 60) return `Active ${Math.floor(min / 60)}h ago`;
  if (min < 7 * 24 * 60) return `Active ${Math.floor(min / 1440)}d ago`;
  return `Active ${new Date(t).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}`;
}
