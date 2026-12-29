/**
 * Read a player's status straight from a news headline (pure, tested in tests/injury-news.test.ts).
 *
 * ESPN's official injury report often trails the news by a long while ("ruled out" posts minutes
 * after a team announces it; the report can take much longer). A clear headline about ONE player
 * sets his status right away; the official report takes over again once it has newer information.
 *
 * Deliberately strict: only unmistakable wording counts, and anything negated ("not ruled out",
 * "avoids IR", "won't miss") or vague ("out of practice", "breaks out") is ignored.
 */
import { TEAMS } from "./team-identity";

export type NewsStatus = "Out" | "IR" | "Doubtful" | "Questionable" | "";

const NEGATED = /\b(not|n't|never|avoid(?:s|ed)?|escape(?:s|d)?|dodge(?:s|d)?|won't need|no longer)\b[^.;:!?]{0,24}\b(ruled out|miss(?:es|ing)?|out|ir|injured reserve|doubtful|questionable)\b/i;
/**
 * Wording about leaving a game in progress ("ruled out for the rest of the game", "won't
 * return", "questionable to return"). It describes that game only. Dec 9, 2026: Jahmyr Gibbs
 * left a game with an ankle sprain, was day-to-day and officially questionable for the next
 * one, but showed Out at 0 points for days off the in-game report.
 */
const IN_GAME = /\b(?:rest|remainder|balance) of (?:the |sunday's |monday's |thursday's |saturday's |tonight's |today's |this )?(?:game|contest|night|half|week \d+ game)\b|\b(?:won't|will not|not expected to|unlikely to|doubtful to|questionable to|probable to) return\b|\breturn to (?:the|sunday's|monday's|thursday's|saturday's|tonight's|today's) (?:game|contest)\b|\bfor the (?:rest|remainder) of (?:the )?(?:day|night|afternoon|evening)\b|\b(?:exits?|exited|leaves?|left|carted off|carted to)\b[^.;!?]{0,40}\b(?:game|contest|locker room)\b/i;
/**
 * "Season-ending" said as a fear, not a fact: "what looked like could be a season-ending injury", "fears a
 * season-ending injury". Dec 26, 2026: DJ Moore caught the game-winning TD and was read as IR from that wording.
 */
const HEDGED_SEASON = /\b(?:could|might|may|feared|fears?|possible|possibly|potential(?:ly)?|looked like|looks like|appeared|seemed|scare)\b[^.;!?]{0,40}\bseason[- ]ending\b/i;
/** Placed on IR or out for the season: a fact, whatever else the line says. */
const IR_PLACED = /\bplac(?:e|es|ing)\b[^.;,:]{0,40}\bon\s+(the\s+)?(injured reserve|ir)\b|\b(placed on|moved to|lands? on|landed on|goes on|going on|heads? to|headed to|sent to|to)\s+(the\s+)?(injured reserve|ir)\b|\bout for the (rest of the )?season\b/i;
const SEASON_ENDING = /\bseason[- ]ending\b/i;
/**
 * Verbs that take "out" without meaning unavailable: "airs it out against the Ravens", "can he break out vs.
 * the Jets", "speaks out against the call". Nov 29, 2026: "CJ Stroud aires it out against horrid defense" read
 * as Out on a game-day morning; he played and scored 24.5. ("sits out", "held out", "kept out" are not here:
 * those do mean he isn't playing.)
 */
const OUT_IDIOM = "(?:aire?|break|broke|bust|stand|stood|speak|spoke|lash|strike|struck|call|turn|come|came|go|goe|went|pull|bow|sell|sold|slug|duke|fight|fought|battle|grind|tough|gut|play|shoot|shot|throw|threw|work|point|figure|lay|laid|run|ran|get|got|wipe|blow|blew|shut|close|round|start|cash|max|top|check|miss|lose|lost|win|won|find|found|carve|bail|help|reach|ride|rode|wait|sort|step|walk|roll|trot|line|hit|try|trie|fill|luck|pan|pour|bang|crank|churn|dish|hand|send|sent|put|take|took|bring|brought|give|gave|make|made|stretch|spread|set|head|move|burn|wear|wore|tap|test|ball|all|flat|way|far|night|day|week|year|and|inside)";
const NOT_IDIOM = `(?<!\\b${OUT_IDIOM}(?:s|es|ed|d|ped|ted|ing)?\\s(?:(?:it|them|him|things)\\s)?)`;
const OUT = new RegExp(String.raw`\bruled out\b|\b(will not|won't|will miss|to miss|is set to miss|expected to miss)\s+(play|suit up|dress|sunday|monday|thursday|saturday|week \d+|vs\.?|against|this week|tonight|the game)\b|${NOT_IDIOM}\bout\s+(play|suit up|dress|sunday|monday|thursday|saturday|week \d+|vs\.?|against|this week|tonight|the game)\b|` + String.raw`\bis out (for|vs\.?|against|this|indefinitely)\b|\bdeclared inactive\b|\binactive\b|\bout indefinitely\b|\b(will not|won't) have\b|\bwill (sit|sit out|be sidelined)\b|\bsitting out\b|\bmissing (his |their )?(first |second |third |fourth |fifth |\d+(st|nd|rd|th) )?(straight |consecutive )?games?\b|\bout (sunday|monday|thursday|saturday) night\b`, "i");
const DOUBTFUL = /\b(listed|is|as|now)\s+doubtful\b|\bdoubtful (for|vs\.?|against|to play|sunday|monday|thursday)\b/i;
const QUESTIONABLE = /\b(listed|is|as|now)\s+questionable\b|\bquestionable (for|vs\.?|against|to play|sunday|monday|thursday)\b/i;
const CLEARED = /\b(is active|are active|will be active|active (for|vs\.?|against|tonight|sunday|monday|thursday)|will play|cleared to play|activat(?:e|es|ed)\b[^.;]{0,30}\b(from|off)( the)? (injured reserve|ir|pup)|removed from( the)? injury report|off( the)? injury report|no injury designation|good to go|back in action|set (?:to return|for (?:a |his )?return)|will start|gets the start|named (?:the )?starter|will return (?:vs\.?|against|this week|sunday|monday|thursday|saturday|tonight)|returns (?:vs\.?|against|this week|sunday|monday|thursday|saturday|tonight))\b/i;
/** "Jahmyr Gibbs back" as its own clause: he's back. (Never "back injury": that has a word after it.) */
const BACK_AT_END = /\bback\s*$/i;

const NICK_TO_TEAM = new Map(TEAMS.filter((t) => t.sport === "nfl").map((t) => [t.nick.toLowerCase(), t.code]));
const CITY_TO_TEAM = (() => {
  const seen = new Map<string, string | null>();
  for (const t of TEAMS) if (t.sport === "nfl") seen.set(t.city.toLowerCase(), seen.has(t.city.toLowerCase()) ? null : t.code);
  return seen; // a city with two teams (Los Angeles, New York) names neither
})();

/**
 * The opponent a game-status line names: "inactive vs. Dolphins" gives "MIA". Null when it names none.
 * Dec 16, 2026: a news feed re-dated a three-day-old "D'Andre Swift (knee) inactive vs. Dolphins" story. He had
 * been cleared the day before and the Bears' next game was the Bills, but he showed Out for 17 hours. A status
 * for a game against a team he isn't playing this week is old news (or next week's), never this week's.
 */
export function namedOpponent(text: string): string | null {
  for (const m of text.matchAll(/\b(?:[Vv]s\.?|[Vv]ersus|[Aa]gainst|[Aa]t)\s+(?:the\s+)?((?:[A-Z][A-Za-z.]+|49ers)(?:\s[A-Z][A-Za-z.]+)?)/g)) {
    const words = m[1]!.toLowerCase().replace(/\./g, "").split(/\s+/);
    for (const cand of [words.join(" "), words[0]!, words.at(-1)!]) {
      const code = NICK_TO_TEAM.get(cand) ?? CITY_TO_TEAM.get(cand);
      if (code) return code;
    }
  }
  return null;
}

/** Night-game names and their Eastern weekday (0 = Sunday). Plain day names aren't here: "won't practice Monday" isn't a game. */
const NIGHT_GAME: Array<[RegExp, number]> = [[/\b(?:mnf|monday night)\b/i, 1], [/\b(?:tnf|thursday night)\b/i, 4], [/\b(?:snf|sunday night)\b/i, 0]];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const easternWeekday = (ms: number) => WEEKDAYS.indexOf(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short" }).format(new Date(ms)));

/** What the schedule says about a player's team: this week's opponent and kickoff, and last week's opponent. */
export interface TeamWeek { opp?: string | null; kickoff?: string | null; prevOpp?: string | null }

/**
 * Is this game status about a game that is already over? True when the line names last week's opponent, or
 * names this week's opponent more than five hours after that game kicked off. IR and season-long news never
 * counts (it isn't about one game), and a line that names no opponent is taken at face value.
 */
export function aboutAFinishedGame(code: string, text: string, team: TeamWeek | null | undefined, now = Date.now()): boolean {
  if (code === "IR" || !team) return false;
  // A named night game that isn't on this week's game day is a game already played (Dec 29, 2026: "inactive for
  // MNF" arrived Tuesday morning and put Isaac TeSlaa Out for the Lions' Sunday game).
  const slot = NIGHT_GAME.find(([re]) => re.test(text));
  const kickMs = team.kickoff ? Date.parse(team.kickoff) : NaN;
  if (slot && Number.isFinite(kickMs) && easternWeekday(kickMs) !== slot[1]) return true;
  const named = namedOpponent(text);
  if (!named) return false;
  if (team.prevOpp && named === team.prevOpp && named !== team.opp) return true;
  const kick = team.kickoff ? Date.parse(team.kickoff) : NaN;
  return Boolean(team.opp) && named === team.opp && Number.isFinite(kick) && now > kick + 5 * 3_600_000;
}

/** The status a headline announces, or null when it doesn't clearly announce one. */
export function statusFromHeadline(text: string): NewsStatus | null {
  const t = ` ${text.replace(/\s+/g, " ").trim()} `;
  if (!t.trim()) return null;
  if (NEGATED.test(t)) return null;
  // About the game being played, not the next one: says nothing about his status for the week.
  if (IN_GAME.test(t)) return null;
  if (IR_PLACED.test(t) || (SEASON_ENDING.test(t) && !HEDGED_SEASON.test(t))) return "IR";
  if (OUT.test(t)) return "Out";
  if (DOUBTFUL.test(t)) return "Doubtful";
  if (QUESTIONABLE.test(t)) return "Questionable";
  if (CLEARED.test(t) || /\bactive\s*$/i.test(t) || BACK_AT_END.test(t)) return "";
  return null;
}

/**
 * Should a news-read status replace what the player has now?
 * Worse news always applies; "cleared" only lifts game-status tags (Q/D/Out), and only lifts IR
 * when the headline says activated from IR; a headline never downgrades IR to Q/D.
 */
export function newsStatusApplies(current: string, next: NewsStatus, text: string): boolean {
  const cur = (current ?? "").trim().toLowerCase();
  const norm = (v: string) => v.toLowerCase().replace(/^o$/, "out").replace(/^q$/, "questionable").replace(/^d$/, "doubtful").replace(/^injured reserve$/, "ir");
  if (norm(next) === norm(cur)) return false;
  if (next === "") {
    if (/^(ir|injured reserve|pup)$/.test(cur)) return /\bactivat/i.test(text);
    return /^(q|questionable|d|doubtful|o|out)$/.test(cur);
  }
  if (/^(ir|injured reserve)$/.test(cur) && (next === "Questionable" || next === "Doubtful")) return false;
  return true;
}


const plain = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ").trim();
const SUFFIX = /^(jr|sr|ii|iii|iv|v)$/;

/**
 * One player's status from a news item that may name several (Nov 29, 2026, Cory: Brock Bowers
 * and Denzel Boston were ruled inactive but still showed questionable). Inactive lists usually
 * name a handful of players ("Ladd McConkey active, Brock Bowers inactive"; "Meyers and Bowers
 * were inactive"), and a team-news summary often holds the status the headline doesn't.
 * Splits headline and summary into clauses, finds the one naming him, and reads the first
 * status from there to the end of that sentence. `only` = the item is about him alone, so his
 * last name is enough in the summary and the whole headline still counts.
 */
/** Capitalized pairs that aren't a person. */
const NOT_A_NAME = new Set(["injured", "reserve", "tampa", "bay", "green", "new", "york", "england", "orleans", "los", "angeles", "las", "vegas", "san", "francisco", "kansas", "city", "week", "sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "night", "football", "super", "bowl", "pro", "head", "coach", "the"]);
/**
 * Does this text name a person other than him? Two capitalized words in a row that aren't
 * part of his name or a place/day. A headline in Title Case can't be read this way, so it
 * answers no (the stricter IR rule below still protects that case).
 */
export function namesSomeoneElse(text: string, name: string): boolean {
  const own = new Set(plain(name).split(" "));
  const words = text.replace(/[^A-Za-z'’\s-]/g, " ").split(/\s+/).filter(Boolean).map((w) => w.replace(/['’]s?$/, ""));
  const cap = (w: string) => /^[A-Z][a-z'’-]+$/.test(w);
  const long = words.filter((w) => w.length > 3);
  if (long.length >= 4 && long.filter(cap).length / long.length > 0.7) return false;
  for (let i = 0; i + 1 < words.length; i++) {
    const a = words[i]!, b = words[i + 1]!;
    if (!cap(a) || !cap(b)) continue;
    const la = plain(a), lb = plain(b);
    if (own.has(la) || own.has(lb) || NOT_A_NAME.has(la) || NOT_A_NAME.has(lb)) continue;
    return true;
  }
  return false;
}

const TEAM_WORDS = new Set(["cardinals", "falcons", "ravens", "bills", "panthers", "bears", "bengals", "browns", "cowboys", "broncos", "lions", "packers", "texans", "colts", "jaguars", "chiefs", "raiders", "chargers", "rams", "dolphins", "vikings", "patriots", "saints", "giants", "jets", "eagles", "steelers", "niners", "seahawks", "buccaneers", "bucs", "titans", "commanders", "arizona", "atlanta", "baltimore", "buffalo", "carolina", "chicago", "cincinnati", "cleveland", "dallas", "denver", "detroit", "houston", "indianapolis", "jacksonville", "miami", "minnesota", "philadelphia", "pittsburgh", "seattle", "tennessee", "washington", "nfl"]);
/**
 * The strict test, used for IR only: is ANY capitalized word in this clause something other
 * than his name, a team, a place or day, or the clause's first word? Then the clause may be
 * about someone else ("How is Bucky Irving affected by Kenny Gainwell heading to IR?", or a
 * last name alone: "Irving to start with Gainwell placed on IR"). A Title Case headline fails
 * this too, on purpose: a missed IR is picked up by the official report within hours, a wrong
 * one benches a healthy player.
 */
export function clauseMayBeAboutSomeoneElse(clause: string, name: string): boolean {
  const own = new Set(plain(name).split(" "));
  const words = clause.replace(/[^A-Za-z'’\s-]/g, " ").split(/\s+/).filter(Boolean).map((w) => w.replace(/['’]s?$/, ""));
  return words.some((w, i) => {
    if (i === 0 || !/^[A-Z][a-z'’-]+$/.test(w)) return false;
    const l = plain(w);
    return !own.has(l) && !NOT_A_NAME.has(l) && !TEAM_WORDS.has(l);
  });
}

/** Words that hand the sentence to another subject ("... after Trevor Lawrence is ruled out"). Not "as": "listed as questionable". */
const HANDOFF = /\s+(?:after|with|because|since|while|when|following|amid|despite|so|meaning|leaving|opening|once|until|replacing|in place of|filling in for|for injured)\s+/gi;
/** A clause whose subject is a group or a count is about other players ("2 Lions RBs ruled OUT"). */
const GROUP_SUBJECT = /^\s*(?:\d+|two|three|four|five|several|both|multiple|other|his|their)\b|\b(?:qbs|rbs|wrs|tes|players|starters|teammates|backs|receivers|linemen|others)\b/i;

/** Words a Title Case headline capitalizes that are never part of a person's name. */
const TITLE_WORDS = new Set(["ruled", "rule", "rules", "out", "in", "questionable", "doubtful", "inactive", "inactives", "active", "injury", "injured", "report", "update", "updates", "news", "fantasy", "nfl", "practice", "returns", "return", "returning", "back", "start", "starts", "starting", "starter", "will", "won", "not", "play", "plays", "playing", "game", "games", "vs", "for", "to", "with", "after", "set", "turn", "turns", "officially", "expected", "limited", "full", "misses", "miss", "final", "breaking", "latest", "status", "is", "of", "on", "at", "and", "as", "a", "an", "qb", "rb", "wr", "te", "hq", "listed", "declared", "placed", "activated", "designated", "rookie", "star", "coach", "head", "says", "said", "confirms", "against"]);

/** Index of the first other person's name (two capitalized words, not his, a team, a place or a day) at or after `from`. */
function otherNameAt(text: string, name: string, from = 0): number {
  const own = new Set(plain(name).split(" "));
  const re = /\b([A-Z][a-z'’-]+)\s+([A-Z][a-z'’-]+)\b/g;
  re.lastIndex = from;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const a = plain(m[1]!), b = plain(m[2]!);
    const skip = (w: string) => own.has(w) || NOT_A_NAME.has(w) || TEAM_WORDS.has(w) || TITLE_WORDS.has(w);
    if (!skip(a) || !skip(b)) { if (!(own.has(a) || own.has(b))) return m.index; }
    re.lastIndex = m.index + 1;
  }
  return -1;
}

/**
 * The part of a clause that is about him: from the last hand-off word or other person before his
 * name to the first one after it. Dec 18, 2026: "Quinn Ewers to start for Jags after Trevor Lawrence
 * is ruled out" put the STARTER on Out. `cut` = something else follows, so later clauses aren't his.
 */
function ownSegment(clause: string, name: string, allowLast: boolean): { seg: string; cut: boolean } {
  const text = clause.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const parts = plain(name).split(" ");
  const last = [...parts].reverse().find((w) => !SUFFIX.test(w)) ?? parts[parts.length - 1]!;
  const esc = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const fullRe = new RegExp(parts.map(esc).join("[\\s.'’-]+"), "i");
  let m = fullRe.exec(text);
  if (!m && allowLast) m = new RegExp(`\\b${esc(last)}\\b`, "i").exec(text);
  if (!m) return { seg: clause, cut: false };
  const start = m.index, end = m.index + m[0].length;
  let from = 0;
  for (const h of text.slice(0, start).matchAll(HANDOFF)) from = (h.index ?? 0) + h[0].length;
  const before = otherNameAt(text.slice(0, start), name, from);
  if (before >= 0) from = Math.max(from, before + 1 + (text.slice(before).search(/\s/) + 1 || 0));
  let to = text.length;
  HANDOFF.lastIndex = 0;
  const after = text.slice(end);
  const hand = after.search(HANDOFF);
  if (hand >= 0) to = end + hand;
  const other = otherNameAt(text, name, end);
  if (other >= 0 && other < to) to = other;
  return { seg: text.slice(from, to), cut: to < text.length };
}

/** Nothing in the segment but his name, a team, and an injury in brackets. */
function isBareName(seg: string, name: string, allowLast: boolean): boolean {
  const own = new Set(plain(name).split(" "));
  const words = plain(seg.replace(/\([^)]*\)/g, " ")).split(" ").filter(Boolean);
  if (!words.some((w) => own.has(w))) return false;
  return words.every((w) => own.has(w) || TEAM_WORDS.has(w) || NOT_A_NAME.has(w) || SUFFIX.test(w) || /^(qb|rb|wr|te|s)$/.test(w)) && (allowLast || words.filter((w) => own.has(w)).length >= 2);
}

/** A team defense ("Carolina Panthers") is never read from news: its name is the team's, and every story about the team names it. */
const isTeamName = (name: string) => plain(name).split(" ").every((w) => TEAM_WORDS.has(w) || NOT_A_NAME.has(w) || w === "dst" || w === "d");

export function statusForPlayer(headline: string, summary: string, name: string, only: boolean): NewsStatus | null {
  const full = plain(name);
  if (!full || isTeamName(name)) return null;
  const parts = full.split(" ");
  const last = [...parts].reverse().find((w) => !SUFFIX.test(w)) ?? full;
  const names = (clause: string, allowLast: boolean) => {
    const c = ` ${plain(clause)} `;
    return c.includes(` ${full} `) || (allowLast && c.includes(` ${last} `));
  };
  // Never split after a name suffix or "vs." ("Deebo Samuel Sr. Questionable for Thursday" is one sentence).
  const sentencesOf = (text: string) => text.split(/(?<!\b(?:Jr|Sr|St|Mr|Dr|vs|II|III|IV)\.)(?<=[.!?;])\s+/).map((x) => x.trim()).filter(Boolean);
  const read = (text: string, allowLast: boolean, maxSentences: number) => {
    for (const sentence of sentencesOf(text).slice(0, maxSentences)) {
      // A sentence about leaving the game in progress is skipped whole, whichever clause holds the ruling.
      if (NEGATED.test(` ${sentence} `) || IN_GAME.test(sentence)) continue;
      // A colon starts the report itself ("Raiders' Brock Bowers: Inactive Sunday").
      const clauses = sentence.split(/,\s+|:\s+|\s+(?:and|but|while|as)\s+/i);
      const at = clauses.findIndex((c) => names(c, allowLast));
      if (at < 0) continue;
      let listed = false;
      for (const [k, raw] of clauses.slice(at).entries()) {
        // His own clause: only the part about him. A later clause only while it's still about him:
        // a new subject (a count, a group, another person) ends the reading. Dec 18, 2026: "Jahmyr
        // Gibbs back, 2 Lions RBs ruled OUT" put Gibbs on Out the night before he played.
        let c = raw;
        if (k === 0) {
          const own = ownSegment(raw, name, allowLast);
          c = own.seg;
          // Just his name (and maybe the injury in brackets): he's one item of a list whose status comes
          // after the last name ("Trevor Lawrence (concussion), Bucky Irving (ankle) ruled out").
          listed = isBareName(c, name, allowLast);
          const st0 = statusFromHeadline(c);
          if (st0 === null && own.cut && !listed) break;
        } else if (GROUP_SUBJECT.test(raw)) {
          break;
        } else if (listed) {
          // Still the list: read up to where the sentence hands off to something else.
          HANDOFF.lastIndex = 0;
          const h = raw.search(HANDOFF);
          c = h >= 0 ? raw.slice(0, h) : raw;
        } else if (!/\b(?:were|are)\b/i.test(raw) && (otherNameAt(raw, name) >= 0 || clauseMayBeAboutSomeoneElse(raw, name))) {
          // ("Meyers and Bowers were inactive": a plural verb covers both of them.)
          break;
        }
        const st = statusFromHeadline(c);
        if (st === null) continue;
        // IR is a season-level tag and sticks, so it has to be said about HIM: in the clause that
        // names him, with nobody else named in it. Dec 5, 2026: Bucky Irving showed IR after the
        // Buccaneers put Kenneth Gainwell on IR and the stories named Irving as the next man up.
        // ("Buccaneers' Kenny Gainwell: Placed on IR" is his own report: what follows his colon is about him.)
        const colon = sentence.indexOf(": ");
        const hisReport = colon > 0 && names(sentence.slice(0, colon), allowLast) && sentence.indexOf(c) > colon;
        if (st === "IR" && ((k > 0 && !hisReport) || clauseMayBeAboutSomeoneElse(c, name))) return null;
        return st;
      }
    }
    return null;
  };
  const fromHeadline = read(headline, only, 2);
  if (fromHeadline !== null) return fromHeadline;
  // The whole headline counts for an item about him alone, but never for IR (see above), and
  // not when the headline is about someone else by name.
  if (only && !namesSomeoneElse(headline, name)) {
    // Only the part about him, here too: a Title Case headline can't be checked for other names
    // ("Jaguars Turn to Quinn Ewers as Lawrence Ruled Out vs Texans" put the new starter on Out, Dec 19, 2026).
    const mine = sentencesOf(headline).filter((x) => names(x, true));
    const text = mine.length ? mine.map((x) => ownSegment(x, name, true).seg).join(" ") : headline;
    const whole = statusFromHeadline(text);
    if (whole !== null && whole !== "IR") return whole;
  }
  return read(summary, only, 3);
}


/* ------------------------------------------------------------------------------------------
 * Two more things a headline can settle before the official sources do (Nov 30, 2026, Cory:
 * Aiyuk was projected after the team said he wouldn't play until at least Week 14, and a newly
 * named starting quarterback should be projected as one before other apps catch up).
 * Same rule as above: only unmistakable wording, about one player.
 * ---------------------------------------------------------------------------------------- */

const WEEK_UNTIL = /\b(?:out|sidelined|shelved|won't (?:play|return|be back|debut|suit up)|will not (?:play|return|be back|debut|suit up)|not expected (?:back|to play|to return|to debut)|isn't expected (?:back|to play|to return)|won't be (?:back|available|activated)|will miss|to miss|remain(?:s)? out)\b[^.;!?]{0,60}?\b(?:until|till|before)\s+(?:at least\s+)?week\s+(\d{1,2})\b/i;
const WEEK_TARGET = /\b(?:target(?:s|ing|ed)|eye(?:s|ing|d)|aim(?:s|ing|ed) for|expected (?:back|to return|to play|to debut)|slated to return|set to return|on track (?:to return|for))\b[^.;!?]{0,40}?\bweek\s+(\d{1,2})\b/i;
const MISS_AT_LEAST = /\b(?:miss|out|sidelined)\b[^.;!?]{0,20}?\b(?:at least|a minimum of)\s+(\d{1,2}|one|two|three|four|five|six|seven|eight)\s+(?:more\s+)?(?:games?|weeks?)\b/i;
const WORD_NUM: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8 };

/**
 * The first week a player may be back, when the text says so plainly ("won't play until at least
 * Week 14" → 14; "will miss at least three games" in Week 12 → 15). Null when it doesn't, or when
 * the week isn't after `currentWeek`. Byes aren't counted, so a "games" count can be a week short;
 * it is a floor on his absence, never a promise he returns.
 */
export function returnWeekFromText(text: string, currentWeek: number): number | null {
  const t = ` ${text.replace(/\s+/g, " ").trim()} `;
  if (!t.trim()) return null;
  let week: number | null = null;
  const until = WEEK_UNTIL.exec(t);
  if (until) week = Number(until[1]);
  if (week == null) {
    const target = WEEK_TARGET.exec(t);
    if (target) week = Number(target[1]);
  }
  if (week == null) {
    const miss = MISS_AT_LEAST.exec(t);
    if (miss) {
      const n = WORD_NUM[miss[1]!.toLowerCase()] ?? Number(miss[1]);
      if (Number.isFinite(n) && n > 0) week = currentWeek + n;
    }
  }
  if (week == null || !Number.isFinite(week)) return null;
  return week > currentWeek && week <= 22 ? week : null;
}

const NOT_STARTING = /\b(?:won't|will not|not expected to|isn't expected to|unlikely to|doesn't|does not|not)\s+(?:start|be the starter|get the start)\b|\bbenched\b|\b(?:loses|lost|losing) (?:the |his )?starting job\b|\bas the backup\b|\bback(?:ing)? up\b/i;
const UNSURE = /\b(?:if|could|may|might|possibl[ey]|potential(?:ly)?|competition|compet(?:e|es|ing)|whether|undecided|hasn't (?:named|decided)|haven't (?:named|decided)|has not (?:named|decided)|have not (?:named|decided)|yet to (?:name|decide)|consider(?:s|ing|ed)?|mull(?:s|ing)?|open to)\b/i;
const STARTING = new RegExp(
  [
    "\\bnamed (?:the |their |its |his team's )?(?:week \\d+ |new |starting )?(?:starter|starting quarterback|starting qb|qb1)\\b",
    "\\bnam(?:e|es|ed|ing)\\b[^.;!?]{0,50}?\\b(?:starter|starting quarterback|starting qb|qb1)\\b",
    "\\b(?:will|set to|slated to|expected to|in line to|going to|tabbed to|tapped to)\\s+(?:start|make (?:his|the) (?:first )?(?:nfl |career |pro )?start|get the start|be the starter|take over as (?:the )?(?:starter|starting quarterback|starting qb))\\b(?!\\s+(?:the\\s+)?(?:season|year|camp|training|practic|throwing|running|rehab|on the bench))",
    "\\bto start\\s+(?:sunday|monday|thursday|saturday|week \\d+|vs\\.?|against|at quarterback|at qb|for the)\\b",
    "\\b(?:gets|getting|draws|drawing|earns|earning|lands|landing) the start\\b",
    "\\btak(?:es|ing) over as (?:the )?(?:starter|starting quarterback|starting qb)\\b",
    "\\bstarting (?:sunday|monday|thursday|saturday|week \\d+|vs\\.?|against)\\b",
    "\\bis (?:now )?the (?:new )?(?:starter|starting quarterback|starting qb|qb1)\\b",
  ].join("|"),
  "i",
);

/**
 * True when the text plainly says this player is starting ("named the starter", "will start
 * Sunday", "gets the start"). Anything hedged ("could start", "if Watson can't go"), negated or
 * about a competition is not an announcement. Callers use it for quarterbacks only, on items
 * about one player.
 */
export function namedStarterFromText(text: string): boolean {
  const sentences = text.replace(/\s+/g, " ").split(/(?<=[.!?;])\s+/).slice(0, 3).map((x) => ` ${x.trim()} `);
  // One item, one player: "Sanders benched; Watson named the starter" is not Sanders starting.
  if (sentences.some((s) => NOT_STARTING.test(s))) return false;
  for (const s of sentences) {
    if (!STARTING.test(s)) continue;
    return !UNSURE.test(s);
  }
  return false;
}

/** A week-by-week absence read from the news: he is out for every week before `until`. */
export interface ReturnHold { until: number; season: number; at: string; headline: string }
/** A quarterback a team named its starter. */
export interface StarterCall { id: string; at: string; headline: string }

/** Days a "named the starter" call stands on its own before the depth chart and the market must agree. */
export const STARTER_CALL_DAYS = 10;
/** How long before a kickoff a starter call can have been made and still be about THAT game. */
export const STARTER_GAME_DAYS = 7;

/** Does a starter call made at `at` cover a game kicking off at `kickoff`? Only the next game after the news. */
export function starterCallCovers(at: string, kickoff: string | null | undefined, now = Date.now()): boolean {
  const made = Date.parse(at);
  if (!Number.isFinite(made)) return false;
  const game = kickoff ? Date.parse(kickoff) : NaN;
  if (!Number.isFinite(game)) return now - made <= STARTER_CALL_DAYS * 86_400_000;
  // One game only: the next one after the news. A call made before LAST week's game ("Mac Jones
  // will start Sunday") is seven or more days old by this week's kickoff and no longer counts; by
  // then the market and the depth chart say who the starter is. (Dec 6, 2026: Brock Purdy sat at a
  // backup's 1.5 for the game he started, because the call for his one-week fill-in still stood.)
  return made < game && game - made <= STARTER_GAME_DAYS * 86_400_000;
}
