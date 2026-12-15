/**
 * Agent HQ nightly checks and outside reports: the pure rules (tested). Each returns an
 * AgentReport, the small row saved in site_settings as agent_report:<agent> that the HQ
 * reads (agent-hq.ts). I/O is in agent-hq-checks.server.ts. No timers of their own: the
 * nightly ones are steps in the existing cleanup job.
 */
import type { AgentReport } from "./agent-hq";
import type { SpeedRow } from "./perf-summary";

export const CHECK_RULES = {
  /** Speed: a screen is flagged when its typical time is this much above its own recent norm... */
  slowerTimes: 1.3,
  /** ...and by at least this many milliseconds... */
  slowerMs: 300,
  /** ...with at least this many timings that day and this many earlier days to compare with. */
  minTimings: 20,
  minDays: 3,
  /** Days of per-screen history kept in the report. */
  keepDays: 21,
  /** Security: one caller hitting a limit this many times in a day is a flag. */
  limitHits: 50,
  /** Release: launch code growing by this share since the last report is a flag. */
  launchGrowth: 0.05,
} as const;

/** One day of phone timings per fantasy screen: typical time (ms) and how many timings. */
export interface SpeedDay { day: string; screens: Record<string, { p50: number; n: number }> }
export interface SpeedReport extends AgentReport { days: SpeedDay[] }

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor((s.length - 1) / 2)]! : 0; };
const secs = (ms: number) => `${(ms / 1000).toFixed(2)}s`;

/**
 * Speed Scout's nightly summary. `rows` are the last day's Speed rows (phone timings only count);
 * `prev` is yesterday's report. A screen is flagged when it is slower than its own last 7 days.
 */
export function speedSummary(rows: SpeedRow[], prev: SpeedReport | null, day: string, at: string): SpeedReport {
  const screens: SpeedDay["screens"] = {};
  for (const r of rows) if (r.source === "phone" && r.samples > 0) screens[r.screen] = { p50: Math.round(r.p50), n: r.samples };
  const history = (Array.isArray(prev?.days) ? prev!.days : []).filter((d) => d && typeof d.day === "string" && d.day !== day && d.screens);
  const flags: NonNullable<AgentReport["flags"]> = [];
  for (const [screen, today] of Object.entries(screens)) {
    const past = history.slice(-7).map((d) => d.screens[screen]?.p50).filter((v): v is number => typeof v === "number");
    if (today.n < CHECK_RULES.minTimings || past.length < CHECK_RULES.minDays) continue;
    const norm = median(past);
    if (today.p50 >= norm * CHECK_RULES.slowerTimes && today.p50 - norm >= CHECK_RULES.slowerMs) {
      flags.push({ key: `slow:${screen}:${day}`, title: `${screen} got slower`, body: `Typical time ${secs(today.p50)} over ${today.n} timings, against ${secs(norm)} on its last ${past.length} days.` });
    }
  }
  const measured = Object.entries(screens).sort((a, b) => b[1].p50 - a[1].p50);
  return {
    at,
    line: flags.length ? flags[0]!.title : measured.length ? `${measured.length} screens timed last night, none slower than its norm` : "No phone timings in the last day",
    flags,
    days: [...history, { day, screens }].slice(-CHECK_RULES.keepDays),
  };
}

/** Security's nightly sweep: new role grants in the last day, and callers that kept hitting a rate limit. */
export function securitySweep(input: { grants: Array<{ role: string; created_at: string }>; limitCounts: number[] }, day: string, at: string): AgentReport {
  const count = (role: string) => input.grants.filter((g) => g.role === role).length;
  const admins = count("admin");
  const creators = count("creator");
  const over = input.limitCounts.filter((n) => n >= CHECK_RULES.limitHits).length;
  const flags: NonNullable<AgentReport["flags"]> = [];
  if (admins) flags.push({ key: `admin-grant:${day}`, title: `${admins} new admin grant${admins === 1 ? "" : "s"}`, body: "An account was given site admin in the last day. Only you should have it." });
  if (creators) flags.push({ key: `creator-grant:${day}`, title: `${creators} new creator grant${creators === 1 ? "" : "s"}`, body: "Check it is one you made (Creator Studio access)." });
  if (over) flags.push({ key: `rate-limit:${day}`, title: `${over} caller${over === 1 ? "" : "s"} kept hitting a rate limit`, body: `${CHECK_RULES.limitHits} or more blocked tries from the same caller in a day.` });
  return {
    at,
    line: flags.length ? flags[0]!.title : "No new admin or creator grants, no rate-limit spikes",
    stats: [{ label: "New admin grants", value: String(admins) }, { label: "New creator grants", value: String(creators) }, { label: "Callers over a limit", value: String(over) }],
    flags,
  };
}

export interface ReleaseInput { sha: string; ci?: string | undefined; startupBytes?: number | undefined; url?: string | undefined }
export interface ReleaseReport extends AgentReport {
  sha: string;
  /** Tests and type check for this push ("success", "failure"…), null until that run reports. */
  ci?: string | null;
  /** Launch code of this push (or the last one measured). */
  startupBytes: number | null;
  /** Launch code of the push before this one, the comparison for "grew". */
  baseBytes?: number | null;
}

/**
 * Release Checker: what GitHub reported after a push to main. Two runs report on each push (the test
 * run with `ci`, the bundle build with `startupBytes`), in either order; reports for the same push merge.
 */
export function releaseReport(input: ReleaseInput, prev: ReleaseReport | null, at: string): ReleaseReport {
  const sha = input.sha.slice(0, 7);
  const same = prev?.sha === sha;
  const ci = typeof input.ci === "string" && input.ci ? input.ci : same && typeof prev?.ci === "string" ? prev.ci : null;
  const measured = typeof input.startupBytes === "number" && input.startupBytes > 0 ? Math.round(input.startupBytes) : null;
  const known = (x: unknown) => (typeof x === "number" && x > 0 ? x : null);
  const base = same ? known(prev?.baseBytes) : known(prev?.startupBytes);
  const bytes = measured ?? (same ? known(prev?.startupBytes) : null);
  const flags: NonNullable<AgentReport["flags"]> = [];
  if (ci && ci !== "success") flags.push({ key: `ci:${sha}`, title: "Tests or type check failed on main", body: `Push ${sha} came back "${ci.slice(0, 20)}" on GitHub. Don't Publish until it is green.` });
  if (bytes !== null && base !== null && bytes >= base * (1 + CHECK_RULES.launchGrowth)) {
    flags.push({ key: `launch:${sha}`, title: "Launch code grew", body: `${Math.round(base / 1024)} KB → ${Math.round(bytes / 1024)} KB since the push before (${Math.round((bytes / base - 1) * 100)}% more).` });
  }
  const size = bytes !== null ? `${Math.round(bytes / 1024)} KB` : null;
  return {
    at,
    sha,
    ci,
    startupBytes: bytes ?? base,
    baseBytes: base,
    line: flags.length ? flags[0]!.title : ci === "success" ? `Push ${sha} passed tests and type check${size ? `; launch code ${size}` : ""}` : `Push ${sha}: waiting for the test run${size ? `; launch code ${size}` : ""}`,
    stats: [{ label: "Last push", value: sha, at }, { label: "Tests and types", value: ci === null ? "Waiting" : ci === "success" ? "Passed" : "Failed" }, ...(size ? [{ label: "Launch code", value: size }] : [])],
    flags,
  };
}

/** One line of the automatic-fix log (site_settings agent_fixes, newest first, 30 kept). */
export interface FixEntry { key: string; at: string; agent: string; text: string; ok: boolean }

/** True when this fix was already tried for this problem recently: a fix runs once, then the flag stands. */
export function fixTried(log: FixEntry[], key: string, now: number, withinMs: number): boolean {
  return log.some((e) => e.key === key && now - Date.parse(e.at) < withinMs);
}

export const addFix = (log: FixEntry[], entry: FixEntry): FixEntry[] => [entry, ...log.filter((e) => e && typeof e.key === "string")].slice(0, 30);

/** The morning push: what needs the admin, in one line. Null = nothing worth a push. */
export function morningBriefing(input: { needs: number; titles: string[]; errors: number; topErrors: string[] }): { title: string; body: string } | null {
  if (input.needs > 0) {
    return { title: `${input.needs} thing${input.needs === 1 ? "" : "s"} need${input.needs === 1 ? "s" : ""} you`, body: [...input.titles.slice(0, 3), ...(input.errors ? [`${input.errors} app error${input.errors === 1 ? "" : "s"} in the last day`] : [])].join(" · ").slice(0, 300) };
  }
  if (input.errors > 0) return { title: `${input.errors} app error${input.errors === 1 ? "" : "s"} in the last day`, body: input.topErrors.slice(0, 3).join(" · ").slice(0, 300) };
  return null;
}

/* ------------------------------------------------------------ league math audit */

/** One season-long football league as the audit reads it (ids only, nothing private). */
export interface AuditLeague {
  id: string;
  name: string;
  teams: string[];
  /** The league's real first week (mid-season startups) and the NFL week now; weeks before `nowWeek` are finished. */
  firstWeek: number;
  nowWeek: number;
  /** Regular-season games only. */
  matchups: Array<{ week: number; home: string; away: string }>;
  scores: Array<{ team: string; week: number; actual: number; final: boolean }>;
  /** Players rostered by more than one team in this league. */
  dupPlayers: number;
}

const weekList = (ws: number[]) => {
  const s = [...new Set(ws)].sort((a, b) => a - b);
  return s.length > 4 ? `${s.slice(0, 3).join(", ")} and ${s.length - 3} more` : s.join(", ");
};

/**
 * League Auditor's nightly pass over the numbers the standings are added up from. Standings are
 * computed from saved weekly scores, so a finished game with a missing or zero score silently drops
 * out of the records. Flags: games missing a score, finished weeks never locked, a team booked twice
 * or not at all in a week, and a player on two rosters in one league.
 */
export function leagueAudit(leagues: AuditLeague[], at: string): AgentReport {
  const flags: NonNullable<AgentReport["flags"]> = [];
  let games = 0;
  for (const lg of leagues) {
    const score = new Map(lg.scores.map((s) => [`${s.team}:${s.week}`, s]));
    const finished = lg.matchups.filter((m) => m.week >= lg.firstWeek && m.week < lg.nowWeek);
    games += finished.length;
    const missing: number[] = [];
    for (const m of finished) {
      const h = score.get(`${m.home}:${m.week}`);
      const a = score.get(`${m.away}:${m.week}`);
      if (!h || !a || h.actual === 0 || a.actual === 0) missing.push(m.week);
    }
    if (missing.length) flags.push({ key: `missing:${lg.id}`, title: `${lg.name}: ${missing.length} finished game${missing.length === 1 ? "" : "s"} missing a score`, body: `Week ${weekList(missing)}. A game with a missing or zero team score is left out of the standings or counted as 0.` });

    const open = new Set(lg.scores.filter((s) => s.week >= lg.firstWeek && s.week < lg.nowWeek - 1 && !s.final).map((s) => s.week));
    if (open.size) flags.push({ key: `unlocked:${lg.id}`, title: `${lg.name}: ${open.size} old week${open.size === 1 ? "" : "s"} never locked`, body: `Week ${weekList([...open])} should have been marked final after the Friday stat corrections, so those scores can still change.` });

    const bad: number[] = [];
    for (let w = lg.firstWeek; w < lg.nowWeek; w += 1) {
      const wk = lg.matchups.filter((m) => m.week === w);
      if (!wk.length) continue;
      const seen = new Map<string, number>();
      for (const m of wk) for (const t of [m.home, m.away]) seen.set(t, (seen.get(t) ?? 0) + 1);
      const twice = [...seen.values()].some((n) => n > 1);
      const left = lg.teams.length % 2 === 0 && lg.teams.some((t) => !seen.has(t));
      if (twice || left) bad.push(w);
    }
    if (bad.length) flags.push({ key: `schedule:${lg.id}`, title: `${lg.name}: schedule problem in ${bad.length} week${bad.length === 1 ? "" : "s"}`, body: `Week ${weekList(bad)}: a team plays twice or has no game.` });

    if (lg.dupPlayers > 0) flags.push({ key: `dupe:${lg.id}`, title: `${lg.name}: ${lg.dupPlayers} player${lg.dupPlayers === 1 ? " is" : "s are"} on two teams`, body: "The same player is on more than one roster in this league." });
  }
  return {
    at,
    line: flags.length ? flags[0]!.title : leagues.length ? `${leagues.length} league${leagues.length === 1 ? "" : "s"}, ${games} finished games: everything adds up` : "No football league is in season",
    stats: [{ label: "Leagues checked", value: String(leagues.length) }, { label: "Finished games", value: String(games) }, { label: "Problems", value: String(flags.length) }],
    flags,
  };
}

/* ------------------------------------------------------------ card economy */

export const ECONOMY_RULES = {
  /** BB Points paid out in the last day against the median day of the two weeks before. */
  spikeTimes: 3,
  spikeMin: 5_000,
  /** One account earning this much in a day is looked at. */
  accountDay: 5_000,
  /** Rare finishes (rarer than Refractor) pulled at this many times the shown odds, with at least `rareMin` pulled. Pity and boosts lift real rates, so the bar is high. */
  rareTimes: 4,
  rareMin: 5,
  /** Fewer cards than this in 30 days is too few to judge the odds. */
  oddsCards: 300,
} as const;

export interface EconomyInput {
  /** Packs opened in 30 days (gifts and boxes left out) and how many cards came out at each finish. */
  packs: number;
  finishes: Record<string, number>;
  /** The shown odds per finish (packs.ts FINISH_ODDS). */
  odds: Record<string, number>;
  /** BB Points paid out (positive ledger rows): [last 24 h, the day before, …] up to 15 days. */
  paidByDay: number[];
  /** Accounts that earned at least ECONOMY_RULES.accountDay in the last day: amount and top reasons. No names. */
  bigEarners: Array<{ amount: number; reasons: string[] }>;
  /** Ledger rows in the last day that left a balance below zero. */
  negatives: number;
  /** Numbered cards pulled past their print run. */
  oversold: number;
}

const fmt = (n: number) => Math.round(n).toLocaleString("en-US");

/** Card Economist's nightly pass: points paid out, single accounts, balances, numbered cards and pull rates. */
export function cardEconomy(input: EconomyInput, at: string): AgentReport {
  const flags: NonNullable<AgentReport["flags"]> = [];
  const [today = 0, ...before] = input.paidByDay;
  const norm = median(before.filter((x) => x > 0));
  if (before.length >= 3 && today >= ECONOMY_RULES.spikeMin && today >= norm * ECONOMY_RULES.spikeTimes) {
    flags.push({ key: `spike:${at.slice(0, 10)}`, title: "BB Points payouts spiked", body: `${fmt(today)} paid in the last day against a usual ${fmt(norm)}.` });
  }
  for (const [i, e] of input.bigEarners.slice(0, 3).entries()) {
    flags.push({ key: `earner:${at.slice(0, 10)}:${i}`, title: `One account earned ${fmt(e.amount)} points in a day`, body: `Mostly: ${e.reasons.slice(0, 3).join(", ") || "unknown"}. Check it is a payout you meant.` });
  }
  if (input.negatives > 0) flags.push({ key: `negative:${at.slice(0, 10)}`, title: `${input.negatives} balance${input.negatives === 1 ? "" : "s"} went below zero`, body: "A spend went through without enough BB Points." });
  if (input.oversold > 0) flags.push({ key: "oversold", title: `${input.oversold} numbered card${input.oversold === 1 ? " was" : "s were"} pulled past the print run`, body: "More copies exist than the number printed on the card." });

  const cards = Object.values(input.finishes).reduce((a, b) => a + b, 0);
  const rare = Object.keys(input.odds).filter((f) => !["base", "holo", "refractor"].includes(f));
  if (cards >= ECONOMY_RULES.oddsCards) {
    for (const f of rare) {
      const got = input.finishes[f] ?? 0;
      const expected = cards * (input.odds[f] ?? 0);
      if (got >= ECONOMY_RULES.rareMin && got >= expected * ECONOMY_RULES.rareTimes) {
        flags.push({ key: `odds:${f}`, title: `${f} pulls far above the shown odds`, body: `${got} in ${fmt(cards)} cards over 30 days; the shown odds would give about ${expected.toFixed(1)}.` });
      }
    }
  }
  return {
    at,
    line: flags.length ? flags[0]!.title : `${fmt(today)} points paid in the last day; ${input.packs} packs in 30 days${cards < ECONOMY_RULES.oddsCards ? " (too few to judge the odds)" : ", pulls in line with the odds"}`,
    stats: [{ label: "Points paid, last day", value: fmt(today) }, { label: "Usual day", value: fmt(norm) }, { label: "Packs, 30 days", value: String(input.packs) }],
    flags,
  };
}

/* ------------------------------------------------------------ content nudge */

export const CONTENT_RULES = {
  /** Days without a What's New note before Patch Notes nudges. */
  noteDays: 21,
  /** Days without a post going out on a platform the calendar plans for. */
  postDays: 7,
} as const;

export interface ContentInput {
  lastNoteAt: string | null;
  /** Per platform on the content calendar: last post that went out, planned posts whose time passed without going out, failures in 30 days. */
  platforms: Array<{ platform: string; lastPostedAt: string | null; pastDue: number; failed: number; next7: number }>;
}

const DAY = 86_400_000;
const daysSince = (iso: string | null, now: number) => (iso ? Math.floor((now - Date.parse(iso)) / DAY) : null);
const platformName = (p: string) => (p === "x" ? "X" : p === "tiktok" ? "TikTok" : p.charAt(0).toUpperCase() + p.slice(1));

/** Patch Notes and Content Studio nudges: the What's New note and the content calendar going quiet. */
export function contentNudge(input: ContentInput, now: number): { notes: AgentReport; content: AgentReport } {
  const at = new Date(now).toISOString();
  const noteAge = daysSince(input.lastNoteAt, now);
  const noteFlags: NonNullable<AgentReport["flags"]> = [];
  if (noteAge === null || noteAge >= CONTENT_RULES.noteDays) {
    noteFlags.push({ key: `note:${input.lastNoteAt ?? "never"}`, title: noteAge === null ? "No What's New note posted yet" : `No What's New note in ${noteAge} days`, body: "Members see What's New when they open the app. The Sunday What's New draft task sends you ready lines each week." });
  }
  const flags: NonNullable<AgentReport["flags"]> = [];
  for (const p of input.platforms) {
    const age = daysSince(p.lastPostedAt, now);
    const quiet = age === null ? p.pastDue > 0 : age >= CONTENT_RULES.postDays;
    if (quiet && (p.pastDue > 0 || p.next7 > 0)) {
      flags.push({ key: `quiet:${p.platform}:${p.lastPostedAt ?? "never"}`, title: age === null ? `Nothing has gone out on ${platformName(p.platform)} yet` : `${platformName(p.platform)}: nothing posted in ${age} days`, body: `${p.pastDue} planned post${p.pastDue === 1 ? "" : "s"} passed their time without going out${p.next7 ? `; ${p.next7} more planned this week` : ""}.` });
    }
    if (p.failed > 0) flags.push({ key: `failed:${p.platform}:${p.failed}`, title: `${platformName(p.platform)}: ${p.failed} post${p.failed === 1 ? "" : "s"} failed in 30 days`, body: "Open the content calendar to see the error on each." });
  }
  const sent = input.platforms.map((p) => ({ p, age: daysSince(p.lastPostedAt, now) }));
  return {
    notes: { at, line: noteFlags[0]?.title ?? `Last What's New note ${noteAge} day${noteAge === 1 ? "" : "s"} ago`, stats: [{ label: "Days since a note", value: noteAge === null ? "Never" : String(noteAge) }], flags: noteFlags },
    content: {
      at,
      line: flags[0]?.title ?? (input.platforms.length ? "Posts are going out on schedule" : "Nothing planned on the content calendar"),
      stats: sent.slice(0, 3).map(({ p, age }) => ({ label: `Last ${platformName(p.platform)} post`, value: age === null ? "Never" : `${age} day${age === 1 ? "" : "s"} ago` })),
      flags,
    },
  };
}
