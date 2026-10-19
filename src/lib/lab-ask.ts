/**
 * "Ask the Lab": a free, rules-based question reader. It recognizes common
 * fantasy questions and the players in them, then hands off to the tools.
 * No AI calls — answers are built from our own numbers.
 */

export type AskIntent = "startsit" | "trade" | "pickup" | "drop" | "value" | "playoffs" | "handcuff" | "bye" | "range" | "ros" | "unknown";

export interface AskPlayerRef { id: string; name: string }
export interface AskResult { intent: AskIntent; players: AskPlayerRef[]; give: AskPlayerRef[]; get: AskPlayerRef[]; position: string | null; week?: number | null }

const POSITIONS: Record<string, string> = {
  qb: "QB", qbs: "QB", quarterback: "QB", quarterbacks: "QB",
  rb: "RB", rbs: "RB", "running back": "RB", "running backs": "RB",
  wr: "WR", wrs: "WR", receiver: "WR", receivers: "WR", "wide receiver": "WR",
  te: "TE", tes: "TE", "tight end": "TE", "tight ends": "TE",
  k: "K", kicker: "K", kickers: "K",
  def: "DEF", dst: "DEF", defense: "DEF", defenses: "DEF", "d/st": "DEF",
};

export function normName(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[.'’]/g, "").replace(/[^a-z0-9/ ]+/g, " ").replace(/\s+/g, " ").trim();
}

interface Indexed { ref: AskPlayerRef; full: string; last: string; first: string; rank: number }

/** Build once per pool; `rank` breaks ties (lower = more relevant). */
export function buildNameIndex(players: (AskPlayerRef & { rank?: number })[]): Indexed[] {
  return players.map((p, i) => {
    const full = normName(p.name).replace(/ (jr|sr|ii|iii|iv)$/, "");
    const parts = full.split(" ");
    return { ref: { id: p.id, name: p.name }, full, first: parts[0] ?? "", last: parts[parts.length - 1] ?? "", rank: p.rank ?? i };
  });
}

/** Finds a single player in a chunk of text: full name, then "first last" partials, then unique-ish last name. */
export function resolvePlayer(chunk: string, index: Indexed[]): AskPlayerRef | null {
  const t = normName(chunk).replace(/^(start|sit|play|trade|drop|add|pick up|is|should i|the)\s+/g, "").trim();
  if (!t) return null;
  const exact = index.filter((p) => p.full === t);
  if (exact.length) return best(exact);
  const contains = index.filter((p) => t.includes(p.full));
  if (contains.length) return best(contains.sort((a, b) => b.full.length - a.full.length).slice(0, 1));
  const words = t.split(" ").filter((w) => w.length > 1);
  const lastHits = index.filter((p) => words.includes(p.last) && p.last.length > 2);
  if (lastHits.length) {
    const withFirst = lastHits.filter((p) => words.includes(p.first) || words.some((w) => w.length >= 2 && p.first.startsWith(w)));
    return best(withFirst.length ? withFirst : lastHits);
  }
  const firstHits = index.filter((p) => words.includes(p.first) && p.first.length > 3);
  if (firstHits.length) return best(firstHits);
  return searchPlayers(t, index, 1)[0] ?? null;
}

function best(list: Indexed[]) {
  return [...list].sort((a, b) => a.rank - b.rank)[0]!.ref;
}

function splitList(text: string) {
  return text.split(/,|\band\b|\+|&/).map((s) => s.trim()).filter(Boolean);
}

function resolveAll(text: string, index: Indexed[]) {
  const out: AskPlayerRef[] = [];
  for (const piece of splitList(text)) {
    const p = resolvePlayer(piece, index);
    if (p && !out.some((x) => x.id === p.id)) out.push(p);
  }
  return out;
}

export function parseQuestion(question: string, index: Indexed[]): AskResult {
  const q = normName(question);
  const empty: AskResult = { intent: "unknown", players: [], give: [], get: [], position: null };
  if (!q) return empty;
  const posWord = Object.keys(POSITIONS).sort((a, b) => b.length - a.length).find((k) => new RegExp(`(^| )${k.replace("/", "\\/")}( |$)`).test(q));
  const position = posWord ? POSITIONS[posWord]! : null;

  // Trade: "X for Y", "trade X for Y", "give X get Y".
  const giveGet = q.match(/give (.+?) (?:get|for) (.+)/);
  const forMatch = giveGet ?? q.match(/^(?:is |should i )?(?:trade |do )?(.+?) for (.+?)(?: fair| a good trade| worth it| good)?$/);
  if (forMatch && !/\bfor (this|next) week\b/.test(q)) {
    const give = resolveAll(forMatch[1]!, index);
    const get = resolveAll(forMatch[2]!.replace(/ (fair|worth it|a good trade|good)$/, ""), index);
    if (give.length && get.length) return { intent: "trade", players: [...give, ...get], give, get, position };
  }

  // Start / sit: "X or Y", "start X or Y", "who should I start X, Y".
  if (/\bor\b|\bvs\b|\bversus\b|start|sit|who should i play/.test(q)) {
    const body = q.replace(/\b(who|should|i|start|sit|play|this|week|next|in|my|flex|lineup)\b/g, " ");
    const parts = body.split(/\bor\b|\bvs\b|\bversus\b|,/).map((s) => s.trim()).filter(Boolean);
    const players: AskPlayerRef[] = [];
    for (const part of parts) {
      const p = resolvePlayer(part, index);
      if (p && !players.some((x) => x.id === p.id)) players.push(p);
    }
    if (players.length >= 2) return { intent: "startsit", players: players.slice(0, 4), give: [], get: [], position };
    if (players.length === 1 && /start|sit/.test(q)) return { intent: "startsit", players, give: [], get: [], position };
  }

  if (/handcuff|backup|back up|\bcuff\b/.test(q)) {
    const p = resolvePlayer(q.replace(/\b(handcuffs?|backups?|back up|cuff|who is|whos|the|for|s)\b/g, " "), index);
    return { intent: "handcuff", players: p ? [p] : [], give: [], get: [], position };
  }
  if (/\bbyes?\b/.test(q)) return { ...empty, intent: "bye", position, week: Number(q.match(/week (\d{1,2})/)?.[1]) || null };
  if (/floor|ceiling|range|boom|bust/.test(q)) {
    const p = resolvePlayer(q.replace(/\b(floor|ceiling|range|of outcomes|boom|bust|whats|what is|his|and)\b/g, " "), index);
    return { intent: "range", players: p ? [p] : [], give: [], get: [], position };
  }
  if (/rest of season|\bros\b/.test(q)) {
    const p = resolvePlayer(q.replace(/\b(rest of season|ros|rank|ranking|value|of|where|is)\b/g, " "), index);
    if (p) return { intent: "ros", players: [p], give: [], get: [], position };
  }

  if (/\bdrop\b|\bcut\b|\brelease\b/.test(q)) {
    const p = resolvePlayer(q.replace(/.*\b(drop|cut|release)\b/, ""), index);
    return { intent: "drop", players: p ? [p] : [], give: [], get: [], position };
  }

  if (/pick ?up|waiver|add|free agent|stream|grab/.test(q)) {
    const p = resolvePlayer(q.replace(/.*\b(pick ?up|add|grab)\b/, ""), index);
    return { intent: "pickup", players: p ? [p] : [], give: [], get: [], position };
  }

  if (/playoff|weeks? 1[5-7]|championship/.test(q)) {
    const p = resolvePlayer(q.replace(/playoffs?.*$/, ""), index);
    return { intent: "playoffs", players: p ? [p] : [], give: [], get: [], position };
  }

  const p = resolvePlayer(q.replace(/\b(value|worth|rest of season|ros|good|buy|sell|hold|of|what is|whats|how)\b/g, " "), index);
  if (p) return { intent: "value", players: [p], give: [], get: [], position };
  return { ...empty, position };
}

export const ASK_EXAMPLES = [
  "Jeanty or Hall this week?",
  "Is Chase for Bijan and Pickens fair?",
  "Who should I pick up at RB?",
  "Should I drop Jaylen Wright?",
  "Rest-of-season value of Puka Nacua",
  "Best playoff schedules at WR",
];

/* ------------------------------ Fuzzy search ------------------------------ */

/** Common fantasy nicknames → full names (normalized). */
export const NICKNAMES: Record<string, string> = {
  jsn: "jaxon smith njigba", cmc: "christian mccaffrey", arsb: "amon ra st brown", "amon ra": "amon ra st brown", sunshine: "amon ra st brown",
  ja: "jamarr chase", jj: "justin jefferson", jjettas: "justin jefferson", bijan: "bijan robinson", puka: "puka nacua", ceedee: "ceedee lamb", cd: "ceedee lamb",
  kwiii: "kenneth walker", k9: "kenneth walker", dk: "dk metcalf", aj: "aj brown", mhj: "marvin harrison", tmac: "terry mclaurin", "scary terry": "terry mclaurin",
  jt: "jonathan taylor", dhop: "deandre hopkins", sauce: "ahmad gardner", lamar: "lamar jackson", mahomes: "patrick mahomes", "josh allen": "josh allen",
  cmc2: "christian mccaffrey", btj: "brian thomas", tet: "tetairoa mcmillan", hollywood: "marquise brown", kyren: "kyren williams", achane: "devon achane",
  gibbs: "jahmyr gibbs", jahmyr: "jahmyr gibbs", saquon: "saquon barkley", jeanty: "ashton jeanty", mcbride: "trey mcbride", kittle: "george kittle",
};

function lev(a: string, b: string, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let diag = prev[0]!; prev[0] = i; let rowMin = prev[0];
    for (let j = 1; j <= b.length; j++) {
      const tmp = prev[j]!;
      prev[j] = Math.min(prev[j]! + 1, prev[j - 1]! + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = tmp; rowMin = Math.min(rowMin, prev[j]!);
    }
    if (rowMin > max) return max + 1;
  }
  return prev[b.length]!;
}

/**
 * Typeahead player search: nicknames, initials ("jsn"), prefixes, last names
 * and small typos. Returns refs ranked by match quality, then relevance.
 */
export function searchPlayers(query: string, index: ReturnType<typeof buildNameIndex>, limit = 8): AskPlayerRef[] {
  let t = normName(query).replace(/-/g, " ");
  if (!t) return [];
  if (NICKNAMES[t]) t = NICKNAMES[t]!;
  const words = t.split(" ");
  const scored: { ref: AskPlayerRef; s: number; rank: number }[] = [];
  for (const p of index) {
    const full = p.full.replace(/-/g, " ");
    const parts = full.split(" ");
    const initials = parts.map((x) => x[0]).join("");
    let s = 0;
    if (full === t) s = 100;
    else if (full.startsWith(t)) s = 90;
    else if (words.every((w) => parts.some((x) => x.startsWith(w)))) s = 80;
    else if (t.length >= 2 && t.length <= 4 && !t.includes(" ") && initials === t) s = 75;
    else if (full.includes(t) && t.length >= 3) s = 60;
    else if (t.length >= 4) {
      const d = Math.min(lev(t, full), lev(t, p.last), words.length > 1 ? lev(words[words.length - 1]!, p.last) : 9);
      if (d <= (t.length >= 6 ? 2 : 1)) s = 50 - d * 10;
    }
    if (s) scored.push({ ref: p.ref, s, rank: p.rank });
  }
  return scored.sort((a, b) => b.s - a.s || a.rank - b.rank).slice(0, limit).map((x) => x.ref);
}
