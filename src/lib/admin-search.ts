/**
 * Admin settings search (pure, tested). Loose on purpose: it tolerates typos
 * ("pasword"), different wording ("espn league connect" finds ESPN roster sync)
 * and word order. How it scores:
 *  - query and entry text are lowercased, punctuation dropped, filler words removed,
 *    and words trimmed to a rough stem (settings → sett, packs → pack);
 *  - each query word finds its best match in the entry: same word, same synonym
 *    group, a prefix (typing in progress), or a near-miss spelling (edit distance);
 *  - matches in the title count most, then keywords, then the area, then the description;
 *  - an entry has to match at least half of the query words to show up.
 */

export interface AdminSearchEntry {
  id: string;
  title: string;
  /** Where it lives, shown under the title, e.g. "Site admin › Data & sync". */
  area: string;
  description: string;
  keywords: string[];
  /** Route to open. */
  to: string;
  /** Route search params, when the page needs them (e.g. Cards → Packs). */
  search?: Record<string, string | undefined>;
  /** Component to open on arrival (a section, sheet or tab), see admin-intent.ts. */
  open?: string;
  /** Visible text to scroll to and highlight. */
  find?: string;
}

export interface AdminSearchHit {
  entry: AdminSearchEntry;
  score: number;
}

/* ------------------------------------------------------------ text prep */

const STOP = new Set([
  "the", "a", "an", "to", "of", "for", "my", "me", "i", "how", "do", "does", "where", "is", "are", "in", "and", "with",
  "can", "where's", "wheres", "what", "whats", "which", "page", "setting", "sett", "settings", "option", "options",
  "find", "go", "get", "it", "this", "that", "from", "about", "please", "want", "need", "let", "change", "edit", "manage",
]);

/** Rough stem: one suffix off, enough to line up plurals and -ing/-ed forms. */
export function stem(w: string): string {
  if (w.length > 4 && w.endsWith("ies")) return `${w.slice(0, -3)}y`;
  if (w.length > 5 && w.endsWith("ing")) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith("ed") && !w.endsWith("eed")) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") && !w.endsWith("us")) return w.slice(0, -1);
  return w;
}

/** Words of a text, normalized; filler words dropped unless that leaves nothing. */
export function words(text: string, dropStop = true): string[] {
  const raw = text
    .toLowerCase()
    .replace(/1\s*\/\s*1|one of one|1 of 1/g, " oneofone ")
    .replace(/&/g, " and ")
    .replace(/[’']/g, "")
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .map(stem);
  if (!dropStop) return raw;
  const kept = raw.filter((w) => !STOP.has(w));
  return kept.length ? kept : raw;
}

/* ------------------------------------------------------------- synonyms */

/** Words that mean the same thing here. Written plain; stemmed when loaded. */
const SYNONYMS: string[][] = [
  ["connect", "connection", "link", "sync", "import", "hook", "attach", "integrate", "mirror", "pull", "cookie", "credential", "swid", "espn_s2"],
  ["league", "leagues", "fantasy"],
  ["pack", "packs", "booster", "rip"],
  ["odds", "luck", "chance", "boost", "rate", "probability", "juice", "rng", "pull rate"],
  ["gift", "give", "send", "grant", "comp", "freebie", "present", "award pack"],
  ["user", "member", "person", "people", "account", "profile", "username", "someone", "friend"],
  ["point", "coin", "currency", "balance", "wallet"],
  ["price", "cost", "pricing", "expensive", "cheap"],
  ["limit", "cap", "max", "daily", "quota", "allowance", "per day", "unlimited"],
  ["notification", "notify", "alert", "push", "ping"],
  ["password", "login", "signin", "sign", "locked", "lockout", "reset", "recover"],
  ["graphic", "image", "post", "content", "social", "caption"],
  ["twitter", "x", "tweet"],
  ["rank", "ranking", "board", "tier", "order"],
  ["projection", "forecast", "projected", "estimate"],
  ["score", "grade", "rating"],
  ["trade", "swap", "deal", "offer"],
  ["hide", "hidden", "disable", "off", "toggle", "switch", "enable", "on", "show", "turn", "visible", "kill"],
  ["feedback", "bug", "report", "complaint", "support", "ticket", "message"],
  ["delete", "remove", "revoke", "undo", "cancel", "reverse"],
  ["card", "cards", "collectible"],
  ["set", "series", "rotation", "season set"],
  ["finish", "foil", "rarity", "rare", "parallel"],
  ["error", "crash", "health", "broken", "fail", "failing", "down", "status", "outage", "job", "cron"],
  ["ai", "baller", "claude", "assistant", "bot", "chatbot", "api", "anthropic"],
  ["design", "theme", "look", "style", "color", "colour", "skin", "ui"],
  ["mock", "prospect", "rookie draft"],
  ["bracket", "march", "madness", "pickem", "bowl", "tournament"],
  ["store", "appstore", "listing", "screenshot", "ios", "apple", "app store"],
  ["announce", "announcement", "whats", "new", "highlight", "changelog", "release", "update note"],
  ["honor", "badge", "insignia", "recognize", "flair"],
  ["engagement", "usage", "analytic", "analytics", "retention", "active", "dau", "traffic", "visits", "stats", "metrics"],
  ["test", "sandbox", "fake", "dummy", "demo"],
  ["formula", "math", "logic", "calculation", "internals", "weight"],
  ["week", "rollover", "switchover", "tuesday"],
  ["creator", "studio", "creators"],
  ["calendar", "schedule", "plan", "planner"],
  ["approve", "approval", "review", "moderate", "moderation", "queue", "pending"],
  ["invite", "referral", "refer"],
  ["moment", "moments", "drop", "drops"],
  ["safeguard", "protection", "abuse", "fraud", "farm", "farming", "rule"],
  ["insert", "inserts", "city", "duo", "milestone", "rookie card"],
  ["guarantee", "pity", "bad luck", "protection"],
  ["discord", "server", "channel", "webhook"],
  ["tiktok", "live", "stream", "streaming"],
  ["history", "past", "archive", "old", "previous", "import season"],
  ["value", "worth", "values", "valuation"],
  ["accuracy", "track record", "hit rate", "miss", "backtest"],
  ["picture", "photo", "headshot"],
  ["pff", "pro football focus"],
  ["preview", "sample", "demo animation"],
  ["predict", "prediction", "stake", "stakes"],
  ["black", "oneofone"],
];

const GROUP = new Map<string, number>();
SYNONYMS.forEach((g, i) => {
  // Single words only: a phrase's parts ("pro football focus") would drag unrelated words into the group.
  for (const phrase of g) {
    const ws = words(phrase, false);
    if (ws.length === 1 && !GROUP.has(ws[0]!)) GROUP.set(ws[0]!, i);
  }
});
const GROUP_WORDS = [...GROUP.keys()];

/* --------------------------------------------------------- word matching */

/** Optimal string alignment distance (Levenshtein + adjacent swaps), capped. */
export function editDistance(a: string, b: string, cap = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > cap) return cap + 1;
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) d[0]![j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    let rowMin = Infinity;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, d[i - 2]![j - 2]! + 1);
      d[i]![j] = v;
      rowMin = Math.min(rowMin, v);
    }
    if (rowMin > cap) return cap + 1;
  }
  return d[a.length]![b.length]!;
}

/** How many typos a word of this length may have. */
function allowedTypos(w: string): number {
  return w.length >= 8 ? 2 : w.length >= 3 ? 1 : 0;
}

/** Typos allowed between two words: three-letter words only fuzzy-match longer words ("pak" → "pack"). */
function allowedBetween(a: string, b: string): number {
  if (a.length < 4 && b.length < 4) return 0;
  return Math.min(allowedTypos(a), allowedTypos(b));
}

/** A misspelled word's synonym group, if it's close to a known word. */
function fuzzyGroup(w: string): number | undefined {
  const exact = GROUP.get(w);
  if (exact !== undefined) return exact;
  if (w.length < 4) return undefined;
  const allow = allowedTypos(w);
  let best: number | undefined;
  let bestD = allow + 1;
  for (const g of GROUP_WORDS) {
    if (Math.abs(g.length - w.length) > allow || g.length < 4) continue;
    const dist = editDistance(w, g, allow);
    if (dist < bestD) { bestD = dist; best = GROUP.get(g); }
  }
  return best;
}

/** 0–1: how well one query word matches one entry word. */
export function wordMatch(q: string, e: string, qGroup?: number): number {
  if (q === e) return 1;
  const eg = GROUP.get(e);
  if (qGroup !== undefined && eg === qGroup) return 0.85;
  if (q.length >= 2 && e.startsWith(q)) return q.length >= 4 ? 0.8 : 0.6;
  if (e.length >= 4 && q.startsWith(e)) return 0.6;
  const allow = allowedBetween(q, e);
  if (allow) {
    const dist = editDistance(q, e, allow);
    if (dist <= allow) return dist === 1 ? 0.7 : 0.55;
  }
  return 0;
}

/* --------------------------------------------------------------- scoring */

interface Prepared {
  entry: AdminSearchEntry;
  fields: Array<{ words: string[]; weight: number }>;
  titleText: string;
}

const W_TITLE = 3, W_KEYWORDS = 2, W_AREA = 1.2, W_DESC = 1;

export function prepare(entries: AdminSearchEntry[]): Prepared[] {
  return entries.map((entry) => ({
    entry,
    titleText: words(entry.title, false).join(" "),
    fields: [
      { words: words(entry.title, false), weight: W_TITLE },
      { words: entry.keywords.flatMap((k) => words(k, false)), weight: W_KEYWORDS },
      { words: words(entry.area, false), weight: W_AREA },
      { words: words(entry.description, false), weight: W_DESC },
    ],
  }));
}

function scorePrepared(p: Prepared, qWords: string[], qGroups: Array<number | undefined>, qText: string): number {
  let total = 0;
  let matched = 0;
  qWords.forEach((q, i) => {
    let best = 0;
    for (const f of p.fields) {
      for (const e of f.words) {
        const m = wordMatch(q, e, qGroups[i]);
        if (m > 0) best = Math.max(best, m * f.weight);
        if (best >= W_TITLE) break;
      }
    }
    if (best > 0) matched += 1;
    total += best;
  });
  const n = qWords.length;
  // Loose, but not random: at least half the words must land somewhere.
  if (matched === 0 || matched < Math.ceil(n / 2)) return 0;
  let score = total / n;
  score *= 0.6 + 0.4 * (matched / n);
  if (qText.length >= 3 && p.titleText.includes(qText)) score += 1.5;
  if (qText.length >= 3 && p.titleText.startsWith(qText)) score += 0.5;
  return score;
}

/** Best matches for a query, highest first. */
export function searchAdmin(entries: AdminSearchEntry[] | Prepared[], query: string, limit = 12): AdminSearchHit[] {
  const prepared = (entries.length && "fields" in (entries[0] as object) ? entries : prepare(entries as AdminSearchEntry[])) as Prepared[];
  const qWords = words(query);
  if (!qWords.length) return [];
  const qGroups = qWords.map(fuzzyGroup);
  const qText = qWords.join(" ");
  const hits: AdminSearchHit[] = [];
  for (const p of prepared) {
    const score = scorePrepared(p, qWords, qGroups, qText);
    if (score >= 0.9) hits.push({ entry: p.entry, score });
  }
  return hits.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title)).slice(0, limit);
}
