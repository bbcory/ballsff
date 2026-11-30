/**
 * League Snapshot: the whole league as one block of plain text, built to be copied in one tap and pasted
 * into a chat with an AI helper (Nov 30, 2026, Cory: "one easy copy, not multiple lines of words and
 * multiple images"). Pure formatting only — league-snapshot.server.ts gathers the data. Nothing private
 * goes in: no pending trade offers, no chat, no ESPN credentials.
 */

/** "roster" = daily sports, where lineups change by the day. */
export type SnapSlot = "start" | "bench" | "ir" | "taxi" | "roster";

export interface SnapPlayer {
  name: string;
  pos: string;
  /** Pro team code ("BAL"), "FA" when none. */
  team: string;
  age: number | null;
  slot: SnapSlot;
  /** Lineup spot for starters ("QB", "FLEX", "SF"). */
  slotLabel?: string | undefined;
  /** Long-term trade value on the app's dynasty board (superflex value in superflex leagues). */
  value?: number | null;
  /** Rank at his position on that board. */
  valueRank?: number | null;
  /** Daily sports: overall rank in the league's scoring. */
  overall?: number | null;
  /** Season fantasy points per game and games played. */
  ppg?: number | null;
  games?: number | null;
  /** This week's projection (daily sports: per game). */
  proj?: number | null;
  injury?: string | null;
  yearsExp?: number | null;
}

export interface SnapTeam {
  id: string;
  name: string;
  manager: string | null;
  mine: boolean;
  seed: number | null;
  record: string;
  pointsFor: number | null;
  pointsAgainst: number | null;
  /** True = in a playoff spot today, false = out, null = no playoff picture yet. */
  playoffSpot: boolean | null;
  players: SnapPlayer[];
  /** Draft picks this team owns, already worded ("2027 1st (own, proj 1.04)"). */
  picks?: string[];
  /** Dynasty read: window and ranks, already worded. */
  outlook?: string | null;
  /** This week's game, already worded ("vs Fat Balls"). */
  thisWeek?: string | null;
  /** Remaining regular-season opponents, already worded ("W14 Fat Balls"). */
  schedule?: string[];
}

export interface SnapRaceRow {
  pick: number;
  team: string;
  record: string;
  value: string;
  gap: string;
  first: number | null;
  top3: number | null;
  miss: number | null;
  left: number | null;
  inPlayoffSpot: boolean;
  ifOut: number | null;
}

export interface SnapshotInput {
  builtAt: Date;
  league: {
    name: string;
    sport: string;
    format: string;
    teamCount: number;
    /** Rule lines, already worded ("Lineup: QB, RB x2, …"). */
    rules: string[];
  };
  season: number | null;
  week: number | null;
  /** The team the snapshot is written for. */
  forTeam: string | null;
  forManager: string | null;
  /** The person's own note ("rebuilding, need RBs"). */
  note?: string | null;
  teams: SnapTeam[];
  race?: { how: string; quick: boolean; rows: SnapRaceRow[] } | null;
  trades?: { date: string; text: string }[];
  /** The league's latest draft, every pick in order, with how each player looks now. */
  draft?: { title: string; picks: { pick: string; team: string; player: string; now: string }[] } | null;
  moves?: { date: string; text: string }[];
  /** What the value / stat columns mean for this league. */
  legend: string[];
  /** Parts that could not be loaded, named so the reader knows they are missing. */
  missing?: string[];
}

const SLOT_ORDER: SnapSlot[] = ["start", "roster", "bench", "ir", "taxi"];
const SLOT_TITLE: Record<SnapSlot, string> = { start: "Starters", roster: "Roster", bench: "Bench", ir: "IR", taxi: "Taxi squad" };

export function num(n: number | null | undefined, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return "—";
  const fixed = n.toFixed(digits);
  const [int, dec] = fixed.split(".");
  const withCommas = int!.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return dec ? `${withCommas}.${dec}` : withCommas;
}

/** "Mon Nov 30, 2026, 4:52 AM ET" — always Eastern, the league clock. */
export function stampET(d: Date): string {
  return `${d.toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })} ET`;
}

function healthy(injury: string | null | undefined): string {
  const s = (injury ?? "").trim();
  if (!s || /^(active|healthy|a)$/i.test(s)) return "";
  return s;
}

/** One player as one line. Empty fields are dropped, never printed as zeros. */
export function playerLine(p: SnapPlayer): string {
  const who = `${p.slot === "start" && p.slotLabel ? `${p.slotLabel.padEnd(4)} ` : ""}${p.name} (${p.pos}, ${p.team || "FA"}${p.age ? `, ${p.age}` : ""}${p.yearsExp === 0 ? ", rookie" : ""})`;
  const bits = [who];
  if (p.value != null && p.value > 0) bits.push(`value ${num(p.value, 0)}${p.valueRank ? ` (${p.pos}${p.valueRank})` : ""}`);
  if (p.ppg != null && (p.games ?? 0) > 0) bits.push(`${num(p.ppg)} pts/g in ${p.games}`);
  if (p.overall != null && p.overall > 0) bits.push(`rank ${p.overall} overall`);
  if (p.proj != null && p.proj > 0) bits.push(`proj ${num(p.proj)}`);
  const inj = healthy(p.injury);
  if (inj) bits.push(inj.toUpperCase());
  return `  ${bits.join(" | ")}`;
}

function teamBlock(t: SnapTeam): string[] {
  const head = [
    `${t.seed != null ? `${t.seed}. ` : ""}${t.name}${t.mine ? " (YOU)" : ""}`,
    t.manager ? `manager ${t.manager}` : "no manager",
    t.record,
    t.pointsFor != null ? `PF ${num(t.pointsFor)}` : "",
    t.pointsAgainst != null ? `PA ${num(t.pointsAgainst)}` : "",
    t.playoffSpot == null ? "" : t.playoffSpot ? "in a playoff spot" : "out of the playoffs",
  ].filter(Boolean).join(" · ");
  const out = [`### ${head}`];
  if (t.outlook) out.push(`Outlook: ${t.outlook}`);
  for (const slot of SLOT_ORDER) {
    const list = t.players.filter((p) => p.slot === slot);
    if (!list.length) continue;
    out.push(`${SLOT_TITLE[slot]} (${list.length}):`);
    // Starters keep lineup order; everyone else best value first, then position.
    const sorted = slot === "start" ? list : [...list].sort((a, b) => (b.value ?? -1) - (a.value ?? -1) || (a.overall ?? 9999) - (b.overall ?? 9999) || (b.ppg ?? -1) - (a.ppg ?? -1) || a.pos.localeCompare(b.pos));
    for (const p of sorted) out.push(playerLine(p));
  }
  if (t.picks) out.push(`Picks: ${t.picks.length ? t.picks.join(", ") : "none"}`);
  if (t.thisWeek) out.push(`This week: ${t.thisWeek}`);
  if (t.schedule?.length) out.push(`Left on the schedule: ${t.schedule.join(", ")}`);
  return out;
}

function raceBlock(race: NonNullable<SnapshotInput["race"]>): string[] {
  const out = ["## RACE TO THE 1.01 (next rookie draft)", race.how];
  if (race.quick) out.push("(Quick view: the exact season numbers were still adding up when this was copied.)");
  for (const r of race.rows) {
    const odds = [
      r.first != null ? `${r.first}% for the 1.01` : "",
      r.top3 != null ? `${r.top3}% top 3` : "",
      r.inPlayoffSpot && r.miss != null ? `${r.miss}% to miss the playoffs` : "",
      r.left != null ? `${r.left} starters left this week` : "",
    ].filter(Boolean).join(", ");
    const pick = r.inPlayoffSpot ? `in a playoff spot${r.ifOut ? ` (would pick ${r.ifOut} if out)` : ""}` : `pick ${r.pick}`;
    out.push(`- ${r.team} (${r.record}): ${pick} · ${r.value}${r.gap ? ` (${r.gap} behind)` : ""}${odds ? ` · ${odds}` : ""}`);
  }
  return out;
}

/** The whole snapshot as one string. Sections with nothing in them are left out. */
export function buildSnapshotText(s: SnapshotInput): string {
  const lines: string[] = [];
  const push = (...l: string[]) => lines.push(...l);
  push(
    "BB SPORTS LEAGUE SNAPSHOT",
    `League: ${s.league.name} · ${s.league.sport} · ${s.league.format} · ${s.league.teamCount} teams`,
    `Copied: ${stampET(s.builtAt)}${s.week ? ` · week ${s.week}` : ""}${s.season ? ` of the ${s.season} season` : ""}`,
  );
  if (s.forTeam) push(`Written for: ${s.forTeam}${s.forManager ? ` (${s.forManager})` : ""} — marked (YOU) below`);
  if (s.note?.trim()) push(`My note: ${s.note.trim()}`);
  push("", "## HOW TO READ THIS", ...s.legend.map((l) => `- ${l}`));
  if (s.missing?.length) push(`- Not included this time (couldn't load): ${s.missing.join(", ")}.`);

  if (s.league.rules.length) push("", "## LEAGUE RULES", ...s.league.rules.map((l) => `- ${l}`));

  const ordered = [...s.teams].sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99) || a.name.localeCompare(b.name));
  push("", "## STANDINGS");
  for (const t of ordered) {
    push(`${t.seed ?? "-"}. ${t.name}${t.mine ? " (YOU)" : ""} — ${t.record}${t.pointsFor != null ? `, PF ${num(t.pointsFor)}` : ""}${t.pointsAgainst != null ? `, PA ${num(t.pointsAgainst)}` : ""}${t.playoffSpot == null ? "" : t.playoffSpot ? " · playoff spot" : " · out"}`);
  }

  if (s.race?.rows.length) push("", ...raceBlock(s.race));

  push("", "## ROSTERS");
  // Your team first, then the standings order.
  for (const t of [...ordered.filter((x) => x.mine), ...ordered.filter((x) => !x.mine)]) push("", ...teamBlock(t));

  if (s.draft?.picks.length) {
    push("", `## ${s.draft.title}`, "Each pick, then how that player looks today (value, points per game, who has him now).");
    for (const d of s.draft.picks) push(`${d.pick} ${d.team} — ${d.player}${d.now ? ` · now: ${d.now}` : ""}`);
  }
  if (s.trades?.length) push("", "## TRADES THIS SEASON (newest first)", ...s.trades.map((t) => `- ${t.date}: ${t.text}`));
  if (s.moves?.length) push("", "## RECENT ADDS AND DROPS (newest first)", ...s.moves.map((m) => `- ${m.date}: ${m.text}`));
  push("", "END OF SNAPSHOT");
  return lines.join("\n");
}

/** "1st", "2nd", "3rd", "4th"… */
export function ordinal(n: number): string {
  const v = n % 100;
  if (v >= 11 && v <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
}

/** Lineup spots as one line: "QB, RB x2, WR x2, TE, FLEX x2, SUPERFLEX · Bench 10 · IR 3 · Taxi 4". */
export function lineupLine(slots: { slot: string; count: number }[]): string {
  const name = (s: string) => (s === "BN" ? "Bench" : s === "SUPERFLEX" || s === "OP" ? "Superflex" : s === "TAXI" ? "Taxi" : s);
  const starters = slots.filter((s) => !["BN", "IR", "IL", "TAXI"].includes(s.slot) && s.count > 0);
  const extra = slots.filter((s) => ["BN", "IR", "IL", "TAXI"].includes(s.slot) && s.count > 0);
  return [
    starters.map((s) => (s.count > 1 ? `${name(s.slot)} x${s.count}` : name(s.slot))).join(", "),
    ...extra.map((s) => `${name(s.slot)} ${s.count}`),
  ].filter(Boolean).join(" · ");
}
