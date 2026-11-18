/**
 * Power ranking write-ups: story angles, the checks every note must pass, and
 * a plain fallback when the writer can't produce a clean note. Pure — no I/O.
 *
 * The order is the model's (power-score.ts); the writer only explains it.
 */

/** Structured facts the writer sees for one team (built in power-rankings-ai.server.ts). */
export interface NoteFacts {
  key: string;
  team: string;
  rank: number;
  lastRank: number | null;
  record: string;
  standing?: number | undefined;
  /** Plain-language reasons the model put the team here, strongest first. */
  why: string[];
  streak?: string | undefined;
  lastWeek?: { result: "W" | "L" | "T" | "live"; scored: number; allowed: number; opponent: string; margin: number } | null | undefined;
  scoring: { perWeek: number; perWeekRank: number; last3: number; last3Rank: number; weekly: number[]; seasonHigh?: boolean | undefined; seasonLow?: boolean | undefined };
  luck: { actualWins: number; expectedWins: number; luck: number; label: string; allPlay: string; close?: string | undefined };
  schedule: {
    soFarRank: number;
    oppAvg: number;
    pointsAgainst: number;
    pointsAgainstRank: number;
    /** + = opponents scored above their own average against this team. */
    oppOver: number;
    restRank?: number | undefined;
    restGames?: number | undefined;
    next?: string | undefined;
    nextRank?: number | undefined;
  };
  lineup: { projected: number; projectedRank: number; core: string[]; losses: string[] };
  /** Injured players who don't affect the lineup — never mention them. */
  ignore: string[];
  /** The roster itself: best and weakest position rooms (rank in the league), best bench pieces, bye crunches. */
  roster?: { bestRoom: string; weakestRoom: string; bench: string[]; benchProfile: string; byeCrunch?: number[] | undefined } | undefined;
  /** This week's matchup with the same projections the matchup screen shows. */
  thisWeek?: { projected: number; opponent: string; opponentProjected: number } | undefined;
  /** Adds and trades from the last 8 days. */
  moves?: string[] | undefined;
  /** Dynasty leagues: long-term rank and window. Colour only, never why a team sits where it does this season. */
  dynasty?: { futureRank: number; window: string; note: string } | undefined;
  angle?: string | undefined;
}

export interface Angle { kind: string; why: string; score: number }

/**
 * Give each team its own story angle so the notes don't all say the same
 * thing. Greedy by how notable each angle is; an angle is used for at most
 * two teams. Every team ends up with one.
 */
export function assignAngles(teams: NoteFacts[], teamCount = teams.length): void {
  const n = teamCount;
  const edge = (r: number | undefined) => r !== undefined && r > 0 && (r <= 2 || r >= n - 1);
  const cands: (Angle & { t: number })[] = [];
  teams.forEach((f, t) => {
    const add = (kind: string, why: string, score: number) => cands.push({ t, kind, why, score });
    const move = f.lastRank ? f.lastRank - f.rank : 0;
    if (Math.abs(move) >= 2) add("movement", `${move > 0 ? "up" : "down"} ${Math.abs(move)} spots — explain what changed (${f.why[0] ?? "see why"})`, 2.6 + Math.abs(move) * 0.3);
    if (f.lineup.losses.length) add("lineup loss", `starter out: ${f.lineup.losses[0]}`, 3.4);
    if (Math.abs(f.luck.luck) >= 1) add("luck", `${f.luck.label}: ${f.luck.actualWins} wins vs ${f.luck.expectedWins} expected from its weekly scores`, 2 + Math.abs(f.luck.luck) * 1.2);
    const gap = (f.standing ?? f.rank) - f.lineup.projectedRank;
    if (Math.abs(gap) >= 3) add("roster vs record", gap > 0 ? `roster projects ${f.lineup.projectedRank} of ${n} but sits ${f.standing} in the standings` : `standings spot (${f.standing}) is ahead of a roster that projects ${f.lineup.projectedRank} of ${n}`, 2.9);
    if (f.moves?.length) add("recent move", `${f.moves[0]}: say what it does for this roster`, 3.3);
    if (f.roster) {
      const best = Number(/ranks (\d+)/.exec(f.roster.bestRoom)?.[1] ?? 0);
      const worst = Number(/ranks (\d+)/.exec(f.roster.weakestRoom)?.[1] ?? 0);
      if (best === 1) add("best room", `${f.roster.bestRoom}: the best in the league at it, name the players`, 2.8);
      if (worst >= n - 1 && n >= 6) add("weak spot", `${f.roster.weakestRoom}: the hole in this roster`, 2.7);
      if (f.roster.bench.length) add("bench", `bench ${f.roster.benchProfile.toLowerCase()}: ${f.roster.bench.join("; ")}`, f.roster.benchProfile === "Upside-heavy" ? 2.6 : f.roster.benchProfile === "Thin" ? 2.4 : 1.9);
      if (f.roster.byeCrunch?.length) add("bye crunch", `two or more core starters on bye in week ${f.roster.byeCrunch.join(" and ")}`, 2.1);
    }
    if (f.thisWeek) {
      const gap = f.thisWeek.projected - f.thisWeek.opponentProjected;
      if (Math.abs(gap) <= 6) add("this week", `projected ${f.thisWeek.projected} vs ${f.thisWeek.opponent} at ${f.thisWeek.opponentProjected}: a coin flip`, 2.5);
      else add("this week", `projected ${f.thisWeek.projected} vs ${f.thisWeek.opponent} at ${f.thisWeek.opponentProjected}`, 1.6);
    }
    if (f.dynasty && Math.abs(f.dynasty.futureRank - f.rank) >= Math.max(4, Math.round(n / 3))) add("dynasty contrast", `${f.rank} this season but ${f.dynasty.futureRank} of ${n} on the long-term board (${f.dynasty.window}); one clause of colour, not the reason for the spot`, 2.2);
    if (edge(f.schedule.soFarRank)) add("schedule so far", f.schedule.soFarRank <= 2 ? `has drawn one of the toughest schedules (opponents average ${f.schedule.oppAvg})` : `has drawn one of the softest schedules (opponents average ${f.schedule.oppAvg})`, 2.4);
    if (Math.abs(f.schedule.oppOver) >= 6) add("opponents vs them", f.schedule.oppOver > 0 ? `opponents scored ${f.schedule.oppOver} above their own average against them` : `opponents scored ${Math.abs(f.schedule.oppOver)} below their own average against them`, 2 + Math.abs(f.schedule.oppOver) / 8);
    if (edge(f.schedule.restRank) && (f.schedule.restGames ?? 0) >= 2) add("rest of schedule", `${f.schedule.restRank! <= 2 ? "one of the hardest" : "one of the easiest"} remaining schedules (${f.schedule.restGames} games left)`, 2.3);
    const sn = Number((f.streak ?? "").slice(1)) || 0;
    if (sn >= 3) add("streak", `${f.streak![0] === "W" ? "won" : "lost"} ${sn} straight`, 1.5 + sn * 0.4);
    const lw = f.lastWeek;
    if (lw && lw.result !== "live") {
      if (lw.margin < 6) add("close game", `last week ${lw.result === "W" ? "won" : lw.result === "L" ? "lost" : "tied"} ${lw.scored}-${lw.allowed} vs ${lw.opponent}`, 4.2 - lw.margin / 2);
      if (lw.margin > 35) add("blowout", `last week ${lw.result === "W" ? "won" : "lost"} ${lw.scored}-${lw.allowed} vs ${lw.opponent}`, 2 + lw.margin / 25);
    }
    if (f.scoring.seasonHigh) add("season high", `season-high ${f.scoring.weekly.at(-1)} last week`, 3.1);
    if (f.scoring.seasonLow) add("season low", `season-low ${f.scoring.weekly.at(-1)} last week`, 3.1);
    if (f.scoring.perWeek > 0 && Math.abs(f.scoring.last3 - f.scoring.perWeek) / f.scoring.perWeek > 0.1)
      add("trend", `last 3 weeks average ${f.scoring.last3} vs ${f.scoring.perWeek} on the season`, 2.2);
    if (f.schedule.next) add("next matchup", `faces ${f.schedule.next}${f.schedule.nextRank ? ` (${f.schedule.nextRank} in these rankings)` : ""} next`, 1.1);
  });
  cands.sort((a, b) => b.score - a.score);
  const used = new Map<string, number>();
  const got = new Set<number>();
  // Schedule talk gets old fast: at most two schedule-based angles in the whole article.
  const SCHEDULE = new Set(["schedule so far", "rest of schedule", "opponents vs them", "next matchup"]);
  let scheduleUsed = 0;
  for (const c of cands) {
    if (got.has(c.t) || (used.get(c.kind) ?? 0) >= 2) continue;
    if (SCHEDULE.has(c.kind)) { if (scheduleUsed >= 2) continue; scheduleUsed++; }
    got.add(c.t);
    used.set(c.kind, (used.get(c.kind) ?? 0) + 1);
    teams[c.t]!.angle = `${c.kind}: ${c.why}`;
  }
  teams.forEach((f, t) => { if (!got.has(t)) f.angle = `players: who this roster runs through (${f.lineup.core.slice(0, 2).join(", ") || "top players"})`; });
}

/** Phrases that read like an AI or a press release. Matched case-insensitively. */
export const BANNED = [
  "in conclusion", "overall", "it is important to note", "this team has shown", "continues to", "moving forward",
  "solid squad", "bounce back", "step up", "one to watch", "poised", "dangerous", "potential", "look to", "looking to",
  "statement", "testament", "remains to be seen", "only time will tell", "make no mistake", "firmly", "juggernaut",
  "force to be reckoned", "on paper", "at the end of the day", "it's worth noting", "playoff odds", "odds",
  "bet", "lock of the week", "vegas", "spread", "—",
];

/** Every number written in a piece of text ("4-5" gives 4 and 5, "3rd" gives 3). */
export function numbersIn(text: string): number[] {
  return [...text.replace(/,(?=\d{3}\b)/g, "").matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
}

/** Numbers the note may use: every number in the facts, plus whole and one-decimal roundings. */
export function allowedNumbers(...sources: unknown[]): Set<string> {
  const out = new Set<string>();
  const add = (n: number) => {
    out.add(String(n));
    out.add(String(Math.round(n)));
    out.add(String(Math.round(n * 10) / 10));
    out.add(String(Math.trunc(n)));
  };
  for (const s of sources) for (const n of numbersIn(JSON.stringify(s))) add(n);
  for (let i = 0; i <= 3; i++) add(i);
  return out;
}

export interface NoteProblem { key: string; problem: string }

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean);

/** Everything wrong with one note, in words the writer can act on. */
export function checkNote(note: string, f: NoteFacts, league: unknown): string[] {
  const out: string[] = [];
  const text = note.trim();
  const w = words(text);
  if (w.length < 8) out.push("too short");
  if (w.length > 55) out.push(`too long (${w.length} words, max 55)`);
  const lower = text.toLowerCase();
  for (const b of BANNED) {
    const hit = b === "—" ? text.includes("—") : new RegExp(`\\b${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text);
    if (hit) out.push(b === "—" ? "uses an em dash" : `uses banned phrase "${b}"`);
  }
  if (lower.startsWith(f.team.toLowerCase()) || /^they\b/i.test(text)) out.push("opens with the team name or 'They'");
  const ok = allowedNumbers(f, league);
  const bad = numbersIn(text).filter((n) => !ok.has(String(n)));
  if (bad.length) out.push(`uses numbers not in the facts: ${[...new Set(bad)].join(", ")}`);
  for (const name of f.ignore) {
    const last = name.trim().split(/\s+/).at(-1) ?? "";
    if (last.length >= 3 && new RegExp(`\\b${last.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)) out.push(`mentions ${name}, a bench player whose injury doesn't affect this lineup`);
  }
  return out;
}

/** The intro: one sentence, no AI phrasing, no numbers or bench injuries that aren't in the facts. */
export function checkIntro(intro: string, facts: NoteFacts[], league: unknown): string[] {
  const out: string[] = [];
  const text = intro.trim();
  if (words(text).length < 5) out.push("too short");
  if (words(text).length > 35) out.push("too long (max 35 words)");
  for (const b of BANNED) if (b === "—" ? text.includes("—") : new RegExp(`\\b${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(text)) out.push(b === "—" ? "uses an em dash" : `uses banned phrase "${b}"`);
  const ok = allowedNumbers(facts, league);
  const bad = numbersIn(text).filter((n) => !ok.has(String(n)));
  if (bad.length) out.push(`uses numbers not in the facts: ${[...new Set(bad)].join(", ")}`);
  return out;
}

/** Checks every note plus the cross-note rules (no shared openings, every team present). */
export function checkAll(notes: Map<string, string>, facts: NoteFacts[], league: unknown): NoteProblem[] {
  const out: NoteProblem[] = [];
  const openings = new Map<string, string>();
  for (const f of facts) {
    const note = notes.get(f.key);
    if (!note) { out.push({ key: f.key, problem: "missing" }); continue; }
    for (const p of checkNote(note, f, league)) out.push({ key: f.key, problem: p });
    const open = words(note).slice(0, 2).join(" ").toLowerCase().replace(/[^a-z0-9 ]/g, "");
    const first = openings.get(open);
    if (first) out.push({ key: f.key, problem: `opens the same way as ${first} ("${open}")` });
    else openings.set(open, f.key);
  }
  return out;
}

/** Plain, factual note for when the writer fails twice. Short and true beats long and wrong. */
export function fallbackNote(f: NoteFacts): string {
  const parts: string[] = [];
  const why = f.why[0];
  if (why) parts.push(cap(why) + ".");
  const lw = f.lastWeek;
  if (lw && lw.result !== "live") parts.push(`${lw.result === "W" ? "Beat" : lw.result === "L" ? "Lost to" : "Tied"} ${lw.opponent} ${lw.scored}-${lw.allowed} last week.`);
  if (f.lineup.losses.length) parts.push(`Lineup hit: ${f.lineup.losses[0]}.`);
  else if (Math.abs(f.luck.luck) >= 1) parts.push(`${f.luck.actualWins} wins against ${f.luck.expectedWins} expected from the scoring.`);
  else if (f.schedule.restRank && (f.schedule.restGames ?? 0) >= 2) parts.push(`Remaining schedule ranks ${ordinalText(f.schedule.restRank)} toughest.`);
  return parts.join(" ");
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function ordinalText(n: number) {
  const s = ["th", "st", "nd", "rd"], v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}
