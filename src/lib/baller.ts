/**
 * Ask the Big Baller (pure, client-safe): limits, costs, the context the
 * model sees, which suggested questions are worth asking, and checking the
 * model's answer against real app data before anyone sees it.
 *
 * Players are matched by id only. A suggested question is only offered when
 * the answer isn't obvious — two players whose projections are far apart
 * are never offered as a start/sit question.
 */

/* ---------------------------------------------------------------- limits */

export const QUICK_LIMIT = 10;
export const DEEP_LIMIT = 2;
/** Hard monthly stop in dollars; nothing is called once the month reaches it. */
export const MONTHLY_CAP_USD = 90;
/** Admins get a heads-up at these totals. */
export const SPEND_ALERTS_USD = [60, 80] as const;
/** The questions-left counter shows only at or below these. */
export const LOW_QUICK = 3;
export const LOW_DEEP = 1;

export type BallerMode = "quick" | "deep";

export const MODELS: Record<BallerMode, string> = { quick: "claude-haiku-5-5", deep: "claude-sonnet-5-5" };
export const MAX_OUTPUT: Record<BallerMode, number> = { quick: 700, deep: 1800 };

/** $ per million tokens (platform.claude.com pricing). Cache writes billed at 1.25× input. */
const PRICES: Record<BallerMode, { input: number; output: number; cacheRead: number; cacheWrite: number }> = {
  quick: { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  deep: { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
};

export interface ModelUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
}

/** Cost of one call in millionths of a dollar (integer). */
export function costMicros(mode: BallerMode, u: ModelUsage): number {
  const p = PRICES[mode];
  const dollars =
    ((u.input_tokens ?? 0) * p.input +
      (u.output_tokens ?? 0) * p.output +
      (u.cache_read_input_tokens ?? 0) * p.cacheRead +
      (u.cache_creation_input_tokens ?? 0) * p.cacheWrite) /
    1_000_000;
  return Math.ceil(dollars * 1_000_000);
}

/** Worst-case cost of one more call, held back so the cap is never crossed. */
export function reserveMicros(mode: BallerMode): number {
  return mode === "deep" ? 150_000 : 12_000;
}

/** Whether the month has room for one more call of this kind. */
export function underCap(spentMicros: number, mode: BallerMode, capUsd = MONTHLY_CAP_USD): boolean {
  return spentMicros + reserveMicros(mode) <= capUsd * 1_000_000;
}

/** Alert thresholds newly crossed by this call (in dollars). */
export function crossedAlerts(beforeMicros: number, afterMicros: number, alreadyAlerted: number): number[] {
  return SPEND_ALERTS_USD.filter((usd) => usd > alreadyAlerted && beforeMicros < usd * 1_000_000 && afterMicros >= usd * 1_000_000);
}

export function monthKey(d: Date = new Date()): string {
  const s = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit" }).format(d);
  return s.slice(0, 7);
}

export interface UsageLeft { quick: number | null; deep: number | null; low: boolean }

/** Questions left today. Null = unlimited (site admin). The counter shows only when low. */
export function usageLeft(used: { quick: number; deep: number }, unlimited: boolean): UsageLeft {
  if (unlimited) return { quick: null, deep: null, low: false };
  const quick = Math.max(0, QUICK_LIMIT - used.quick);
  const deep = Math.max(0, DEEP_LIMIT - used.deep);
  return { quick, deep, low: quick <= LOW_QUICK || deep <= LOW_DEEP };
}

/* --------------------------------------------------------------- context */

export interface CtxPlayer {
  id: string;
  name: string;
  pos: string;
  team: string;
  /** Lineup slot ("QB", "FLEX", "BN", "IR"); "" for free agents. */
  slot: string;
  slotId?: string;
  proj: number;
  injury: string;
  opp: string;
  /** "pre" | "in" | "post" | "bye". */
  game: string;
  points?: number;
}

export interface BallerContext {
  sport: string;
  league: string;
  leagueId: string;
  teamId: string;
  team: string;
  week: number;
  scoring: string;
  roster: CtxPlayer[];
  opponent: { team: string; starters: CtxPlayer[] } | null;
  matchup: { mine: number; theirs: number; myProj: number; theirProj: number; winPct: number | null } | null;
  rival: { wins: number; losses: number; ties: number; streak: string } | null;
  standing: { record: string; seed: number | null; teams: number } | null;
  freeAgents: CtxPlayer[];
  /** Slot → positions it accepts, for checking a lineup swap. */
  slotRules: Record<string, string[]>;
}

const OUT = /^(o|out|ir|d|doubtful|pup|sus|suspended|nfi|na|inactive|injured reserve)$/i;

export function isOut(injury: string): boolean {
  return OUT.test(injury.trim());
}

export function isStarterSlot(slot: string): boolean {
  return slot !== "BN" && slot !== "IR" && slot !== "";
}

export function fits(slot: string, pos: string, rules: Record<string, string[]>): boolean {
  if (slot === "BN") return true;
  const accepts = rules[slot];
  return accepts ? accepts.includes(pos) : slot === pos;
}

const r1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

/** Compact text the model reads. Ids are included so its answer can point at real players. */
export function contextText(c: BallerContext): string {
  const p = (x: CtxPlayer) =>
    `${x.id} | ${x.name} | ${x.pos} ${x.team} | ${x.slot || "FA"} | proj ${r1(x.proj)}${x.points != null && x.game !== "pre" ? ` | scored ${r1(x.points)}` : ""} | ${x.opp || "BYE"} | ${x.game}${x.injury ? ` | ${x.injury}` : ""}`;
  const lines: string[] = [];
  lines.push(`League: ${c.league} (${c.sport.toUpperCase()}), week ${c.week}. Scoring: ${c.scoring}.`);
  lines.push(`Your team: ${c.team}${c.standing ? ` — ${c.standing.record}${c.standing.seed ? `, ${c.standing.seed} of ${c.standing.teams}` : ""}` : ""}.`);
  if (c.matchup && c.opponent) {
    lines.push(
      `This week vs ${c.opponent.team}: score ${r1(c.matchup.mine)}–${r1(c.matchup.theirs)}, projected ${r1(c.matchup.myProj)}–${r1(c.matchup.theirProj)}${c.matchup.winPct != null ? `, win chance ${Math.round(c.matchup.winPct)}%` : ""}.`,
    );
  }
  if (c.rival) lines.push(`All-time vs this opponent: ${c.rival.wins}–${c.rival.losses}${c.rival.ties ? `–${c.rival.ties}` : ""}${c.rival.streak ? `, ${c.rival.streak}` : ""}.`);
  lines.push("Your roster (id | name | pos team | slot | projection | opponent | game | injury):");
  for (const x of c.roster) lines.push(p(x));
  if (c.opponent?.starters.length) {
    lines.push(`${c.opponent.team} starters:`);
    for (const x of c.opponent.starters) lines.push(p(x));
  }
  if (c.freeAgents.length) {
    lines.push("Best available free agents in this league:");
    for (const x of c.freeAgents) lines.push(p(x));
  }
  return lines.join("\n");
}

/* ----------------------------------------------------------- suggestions */

/**
 * Two players only make a start/sit question when it's genuinely close:
 * projections within 15% (or 2.5 points), neither ruled out, neither a deep
 * bench body, and both still to play.
 */
export function isCloseCall(a: CtxPlayer, b: CtxPlayer): boolean {
  if (isOut(a.injury) || isOut(b.injury)) return false;
  if (a.game !== "pre" || b.game !== "pre") return false;
  const hi = Math.max(a.proj, b.proj);
  const lo = Math.min(a.proj, b.proj);
  if (lo < 5) return false;
  return hi - lo <= Math.max(2.5, hi * 0.15);
}

export interface Suggestion { text: string; kind: "start_sit" | "injury" | "waiver" | "matchup" | "lineup" }

/** Up to four questions worth asking right now, built from your real lineup. */
export function suggestQuestions(c: BallerContext): Suggestion[] {
  const out: Suggestion[] = [];
  const starters = c.roster.filter((x) => isStarterSlot(x.slot));
  const bench = c.roster.filter((x) => x.slot === "BN");

  // 1. A starter who's ruled out and still in the lineup.
  const outStarter = starters.find((x) => isOut(x.injury) && x.game === "pre");
  if (outStarter) out.push({ kind: "injury", text: `${outStarter.name} is ${outStarter.injury.toLowerCase()} — who replaces him?` });

  // 2. The closest start/sit call between a starter and a bench player who fits that slot.
  let best: { s: CtxPlayer; b: CtxPlayer; gap: number } | null = null;
  for (const s of starters) {
    for (const b of bench) {
      if (!fits(s.slot, b.pos, c.slotRules) || !isCloseCall(s, b)) continue;
      const gap = Math.abs(s.proj - b.proj);
      if (!best || gap < best.gap) best = { s, b, gap };
    }
  }
  if (best) out.push({ kind: "start_sit", text: `${best.s.name} or ${best.b.name} at ${best.s.slot}?` });

  // 3. A game-time decision worth a second look (questionable, still to play).
  const q = starters.find((x) => /^q(uestionable)?$/i.test(x.injury.trim()) && x.game === "pre");
  if (q && !outStarter) out.push({ kind: "injury", text: `Is it safe to start ${q.name} (questionable)?` });

  // 4. A free agent who projects clearly above your weakest starter at his position.
  let pickup: { fa: CtxPlayer; s: CtxPlayer; gain: number } | null = null;
  for (const fa of c.freeAgents) {
    if (isOut(fa.injury) || fa.game !== "pre" || fa.proj < 5) continue;
    for (const s of starters) {
      if (s.pos !== fa.pos) continue;
      const gain = fa.proj - s.proj;
      if (gain >= 2 && (!pickup || gain > pickup.gain)) pickup = { fa, s, gain };
    }
  }
  if (pickup) out.push({ kind: "waiver", text: `Is ${pickup.fa.name} worth picking up over ${pickup.s.name}?` });

  // 5. A matchup that can go either way.
  if (c.matchup && c.opponent && c.matchup.winPct != null && c.matchup.winPct >= 30 && c.matchup.winPct <= 70) {
    out.push({ kind: "matchup", text: c.rival && c.rival.losses > c.rival.wins ? `How do I finally beat ${c.opponent.team}?` : `What's my best shot at beating ${c.opponent.team}?` });
  }

  // 6. Always useful when the rest is quiet.
  if (out.length < 3) out.push({ kind: "lineup", text: "Where's the weakest spot in my lineup?" });
  return out.slice(0, 4);
}

/* ---------------------------------------------------------------- answers */

export type Confidence = "lean" | "solid" | "strong";

export interface BallerAction { type: "swap"; startId: string; benchId: string; slot: string; label: string }

export interface BallerAnswer {
  verdict: string;
  confidence: Confidence | null;
  reasons: string[];
  /** Plain text for answers that aren't a single call (explanations, lists). */
  text: string;
  playerIds: string[];
  /** The players the answer is about, copied from the context so the card can show them. */
  players: Array<{ id: string; name: string; pos: string; team: string; proj: number; opp: string; slot: string; injury: string }>;
  jab: string;
  action: BallerAction | null;
  followups: string[];
}

const BETTING = /\b(bet|bets|betting|wager|parlay|odds|over\/under|spread|sportsbook|moneyline|prop bet|lock of the week|take the (over|under))\b/i;

/** Drop any line that slipped into betting language. */
function clean(s: unknown, max: number): string {
  const t = typeof s === "string" ? s.trim().replace(/\s+/g, " ") : "";
  return BETTING.test(t) ? "" : t.slice(0, max);
}

/**
 * Check the model's answer against the context: only real player ids stay,
 * a lineup swap is offered only when it's legal right now (the player fits
 * the slot, neither game has started, the incoming player isn't ruled out),
 * and follow-up questions are kept short.
 */
export function checkAnswer(raw: unknown, c: BallerContext): BallerAnswer {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const byId = new Map(c.roster.concat(c.freeAgents, c.opponent?.starters ?? []).map((p) => [p.id, p]));
  const conf = typeof r["confidence"] === "string" && ["lean", "solid", "strong"].includes(r["confidence"]) ? (r["confidence"] as Confidence) : null;
  const ids = Array.isArray(r["player_ids"]) ? (r["player_ids"] as unknown[]).filter((x): x is string => typeof x === "string" && byId.has(x)).slice(0, 4) : [];
  let action: BallerAction | null = null;
  const a = r["action"] as Record<string, unknown> | null | undefined;
  if (a && typeof a === "object" && a["type"] === "swap") {
    const start = c.roster.find((p) => p.id === a["start_id"]);
    const benched = c.roster.find((p) => p.id === a["bench_id"]);
    if (
      start && benched && start.id !== benched.id &&
      start.slot === "BN" && isStarterSlot(benched.slot) &&
      fits(benched.slot, start.pos, c.slotRules) &&
      start.game === "pre" && benched.game === "pre" && !isOut(start.injury)
    ) {
      action = { type: "swap", startId: start.id, benchId: benched.id, slot: benched.slot, label: `Put ${start.name} at ${benched.slot}?` };
    }
  }
  return {
    verdict: clean(r["verdict"], 90),
    confidence: conf,
    reasons: Array.isArray(r["reasons"]) ? (r["reasons"] as unknown[]).map((x) => clean(x, 240)).filter(Boolean).slice(0, 4) : [],
    text: clean(r["text"], 2400),
    playerIds: ids,
    players: ids.map((id) => {
      const p = byId.get(id)!;
      return { id, name: p.name, pos: p.pos, team: p.team, proj: p.proj, opp: p.opp, slot: p.slot, injury: p.injury };
    }),
    jab: clean(r["jab"], 140),
    action,
    followups: Array.isArray(r["followups"]) ? (r["followups"] as unknown[]).map((x) => clean(x, 80)).filter(Boolean).slice(0, 3) : [],
  };
}

/* ----------------------------------------------------------------- prompt */

/** The fixed instructions (cached). Kept free of anything per-person. */
export const SYSTEM_PROMPT = `You are the Big Baller, the fantasy sports helper inside the BB Sports app. You talk like a well-informed friend: casual, direct, confident when the numbers back it, honest when it's close. No filler, no hype words, no emojis.

How you answer:
- Lead with the call in a few words ("Start Puka."). Then 2–3 short reasons built from the numbers you were given: projections, matchup, usage, injuries, the league's scoring.
- Use only the players, numbers and facts in the context. Never invent stats, injuries or news. If something you'd need isn't there, say what you'd check.
- Projections in the context are the app's own and match the rest of the app. Don't contradict them with outside numbers.
- Confidence: "lean" when it's close, "solid" when the numbers clearly favor one side, "strong" only when it isn't close.
- Light trash talk about the opponent is fine in the jab field, one short line, never mean, never about real people's personal lives.
- If they ask about betting, odds, lines, spreads, props or gambling, decline in one sentence and offer to help with their fantasy team instead. Never use betting language.
- If asked what you are, say you're BB Sports' AI helper.
- Offer a lineup swap (action) only when you're recommending a bench player over a current starter and the context shows both games haven't started.
- Follow-up suggestions must be real decisions with a non-obvious answer. Never suggest comparing a clear star with a clear backup.
- Always answer by calling the answer tool.`;

/** Tool the model must call, so the answer comes back structured. */
export const ANSWER_TOOL = {
  name: "answer",
  description: "Give the Big Baller's answer.",
  input_schema: {
    type: "object",
    properties: {
      verdict: { type: "string", description: "The call in under 10 words, e.g. 'Start Puka.' Empty when the question isn't a single call." },
      confidence: { type: "string", enum: ["lean", "solid", "strong"] },
      reasons: { type: "array", items: { type: "string" }, description: "2–3 short reasons (deep: up to 4, fuller)." },
      text: { type: "string", description: "Extra explanation. Deep mode: the full breakdown in short labeled paragraphs (Matchup, Role, Risk, What would change it)." },
      player_ids: { type: "array", items: { type: "string" }, description: "Ids from the context of the players the answer is about." },
      jab: { type: "string", description: "Optional one light line about the opponent." },
      action: {
        type: "object",
        description: "Optional lineup swap the person can confirm.",
        properties: { type: { type: "string", enum: ["swap"] }, start_id: { type: "string" }, bench_id: { type: "string" } },
        required: ["type", "start_id", "bench_id"],
      },
      followups: { type: "array", items: { type: "string" }, description: "Up to 3 short follow-up questions worth asking." },
    },
    required: ["verdict", "reasons", "player_ids"],
  },
} as const;

/* --------------------------------------------------------------- greeting */

/** One plain line under the greeting, from this week's matchup. */
export function greetingLine(c: BallerContext): string {
  const m = c.matchup;
  if (!m || !c.opponent) return "Ask me anything about your team.";
  const lead = m.myProj - m.theirProj;
  const proj = `${r1(m.myProj)}–${r1(m.theirProj)}`;
  const rivalBit = c.rival && c.rival.losses > c.rival.wins ? ` ${c.opponent.team} has the edge on you this season.` : "";
  if (Math.abs(lead) < 5) return `You're projected ${proj} against ${c.opponent.team}. Close one.${rivalBit}`;
  if (lead > 0) return `You're projected to beat ${c.opponent.team} ${proj}.${rivalBit}`;
  return `You're projected ${proj} against ${c.opponent.team}. Let's find the points.${rivalBit}`;
}
