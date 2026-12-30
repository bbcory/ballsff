/**
 * Career — the page at the end of every pro season (CAREER-LEAGUE.md 3.4: a season says what it was), and the summer goal that is picked on it.
 * The new look and a career with the league story only. It reads what the game already wrote down and keeps a few lines of its own in `tale.notes`:
 * no result, rating or dollar is touched by any of it, and a career from before it has none of these notes and goes on as it was. Pure.
 */
import type { CareerSave, GameResult, SeasonLine } from "./contract";
import type { Kit } from "./core";
import { mainStats, readStat, STAT_NAME } from "./stats";
import { isLed, seasonOf } from "./tale/season";

const PAGE = "base.recap", PAGED = "base.paged", NIGHT = "base.night", GOAL = "base.goal", SAID = "base.said";

export interface SeasonGoal {
  id: "starts" | "stat" | "playoffs" | "title";
  /** How big a thing to be after. */
  step?: "Safe" | "Proud" | "Dream";
  /** `at` is a game's worth, not a season's. */
  per?: true;
  /** The stat key, for `stat`. */
  k?: string;
  at?: number;
  text: string;
}
export interface Night { y: number; grade: number; won: boolean; us: number; them: number; foe?: string; where?: string; stats: Record<string, number> }
export interface Said { id: string; who: string; t: string }
export interface Recap {
  y: number;
  n: number;
  team: string;
  record: string;
  finish: string;
  awards: string[];
  /** The season he had said would be his last: a line to close it, and nothing asked about the next. */
  closing?: string;
  /** The one number the season is told by, and the small ones. */
  big: { k: string; label: string; value: string };
  rows: { k: string; label: string; value: string }[];
  night?: { head: string; rows: { k: string; label: string; value: string }[] };
  said: Said[];
  goal?: { text: string; made: boolean };
  next: SeasonGoal[];
}

const note = <T>(s: CareerSave, key: string): T | null => {
  const v = s.tale?.notes[key];
  if (typeof v !== "string") return null;
  try {
    return JSON.parse(v) as T;
  } catch {
    return null;
  }
};
const put = (s: CareerSave, notes: Record<string, string | number>): CareerSave => ({ ...s, tale: { ...s.tale!, notes: { ...s.tale!.notes, ...notes } } });
const drop = (s: CareerSave, ...keys: string[]): CareerSave => ({ ...s, tale: { ...s.tale!, notes: Object.fromEntries(Object.entries(s.tale!.notes).filter(([k]) => !keys.includes(k))) } });

/** A game of his has been played: the best one of the season is remembered. */
export function keepNight(s: CareerSave, year: number, r: GameResult, foe?: string): CareerSave {
  if (!isLed(s.tale)) return s;
  const was = note<Night>(s, NIGHT);
  if (was && was.y === year && was.grade >= r.grade) return s;
  const night: Night = { y: year, grade: r.grade, won: r.won, us: r.score[0], them: r.score[1], ...(foe ? { foe } : {}), ...(r.where ? { where: r.where } : {}), stats: r.stats };
  return put(s, { [NIGHT]: JSON.stringify(night) });
}

const proLines = (k: Kit, s: CareerSave): SeasonLine[] => k.world.history(s.world).filter((l) => l.stage === "pro");
const made = (s: CareerSave, l: SeasonLine, g: SeasonGoal): boolean => {
  if (g.id === "starts") return l.gs >= g.at!;
  if (g.id === "stat") return g.per ? l.gp >= 10 && (l.stats[g.k!] ?? 0) / l.gp >= g.at! : (l.stats[g.k!] ?? 0) >= g.at!;
  if (g.id === "title") return s.facts.some((f) => f.s === l.season && f.k === "title" && f.v === "pro");
  return !!l.finish && !/missed|out of the league|unsigned/i.test(l.finish);
};

/** The number a season is told by: points, yards, tackles. */
const heroOf = (s: CareerSave) => {
  const all = mainStats(s.sport, s.player.pos);
  return all.find((k) => /^(pts|pyd|ryd|recyd|tkl)$/.test(k)) ?? all[0]!;
};
const RUNGS: Record<string, number[]> = { pts: [5, 8, 10, 12, 15, 18, 20, 22, 25, 28, 30], pyd: [1000, 2000, 3000, 3500, 4000, 4500, 5000], ryd: [250, 500, 750, 1000, 1250, 1500, 2000], recyd: [250, 500, 750, 1000, 1250, 1500, 2000], tkl: [25, 50, 75, 100, 125, 150] };
/** What a starter does, for a man who hasn't been one. */
const STARTER: Record<string, number> = { pts: 8, pyd: 2000, ryd: 500, recyd: 500, tkl: 50 };

/** Three steps to be after next season, out of what this one was: one safe, one to be proud of, one to dream on. */
function goalsFrom(s: CareerSave, l: SeasonLine): SeasonGoal[] {
  const nfl = s.sport === "nfl", full = nfl ? 17 : 82, lineup = Math.floor(full / 2) + 1, bench = l.gs < lineup;
  const missed = !l.finish || /missed|out of the league|unsigned/i.test(l.finish);
  const safe: SeasonGoal = bench ? { id: "starts", at: lineup, text: "Make the starting lineup" } : missed ? { id: "playoffs", text: "Make the playoffs" } : { id: "starts", at: lineup, text: "Keep your starting spot" };
  const k = heroOf(s), per = !nfl, have = (l.stats[k] ?? 0) / (per ? Math.max(1, l.gp) : 1);
  const from = Math.max(have * 1.1 + (per ? 0.5 : 1), bench ? (STARTER[k] ?? 0) - 1 : 0);
  const at = RUNGS[k]?.find((v) => v > from) ?? Math.ceil(have * 1.05);
  const name = (STAT_NAME[k] ?? k).toLowerCase();
  const proud: SeasonGoal = { id: "stat", k, at, ...(per ? { per: true as const } : {}), text: `${at.toLocaleString("en-US")} ${name}${per ? " a game" : ""}` };
  const champ = s.facts.some((f) => f.s === l.season && f.k === "title" && f.v === "pro");
  const dream: SeasonGoal = { id: "title", text: champ ? "Win it again" : "Win the title" };
  return [{ ...safe, step: "Safe" }, { ...proud, step: "Proud" }, { ...dream, step: "Dream" }];
}

/** What the season was, in the order the people would pick it up. */
function was(s: CareerSave, l: SeasonLine, before: SeasonLine | undefined): Set<string> {
  const has = (k: string) => s.facts.some((f) => f.s === l.season && f.k === k), full = s.sport === "nfl" ? 17 : 82, out = new Set<string>(["any"]);
  if (s.facts.some((f) => f.s === l.season && f.k === "title" && f.v === "pro")) out.add("title");
  if (l.awards.length) out.add("award");
  if (has("injury")) out.add("hurt");
  if (has("trade")) out.add("traded");
  if (l.gs > full / 2) out.add("starter");
  else out.add("bench");
  if (before && before.gs <= full / 2 && l.gs > full / 2) out.add("newjob");
  if (before && before.gs > full / 2 && l.gs <= full / 2) out.add("lostjob");
  if (/missed|out of the league|unsigned/i.test(l.finish) || !l.finish) out.add("missed");
  else out.add("playoffs");
  return out;
}

type Voice = "coach" | "parent" | "friend" | "barber" | "lou" | "writer";
/** [what has to be true, who, the line]. Specific ones are picked before "any". Nothing here names a sport's plays, and nothing calls the parent "Mom" or "Dad". */
const LINES: readonly [string, Voice, string][] = [
  ["title", "parent", "I keep saying it in the grocery store. Champion. A man asked me to stop, and I said no."],
  ["title", "friend", "you WON. i yelled so much i lost my voice and then i texted you this from inside the silence"],
  ["title", "coach", "Enjoy it. Really. Then come back hungry, because everybody saw what you can do."],
  ["award", "writer", "I voted for you. I don't usually say that out loud, so please don't make me do it twice."],
  ["award", "barber", "You got a trophy and you still can't sit still in my chair. Unbelievable."],
  ["hurt", "parent", "I don't care about the games. Well, I care. But tell me how it feels when you walk down stairs."],
  ["hurt", "coach", "Take the whole summer to get right. I'd rather have you in September than in June."],
  ["hurt", "friend", "i watched you get up slow and i did not like that at all. ice it. i'll check"],
  ["traded", "parent", "I had to buy a whole new shirt. I'm not complaining, I'm just telling you it was a new shirt."],
  ["traded", "lou", "New city, huh? I'm keeping your sandwich on the board. I don't care who you play for, man."],
  ["newjob", "coach", "You started this year like you'd been doing it for ten. Don't let anybody tell you that was luck."],
  ["newjob", "barber", "Look at you, starting. I told them. Nobody listens to me until they see it on the TV."],
  ["lostjob", "coach", "I know you didn't like sitting. Good. Show me that in camp and we'll talk."],
  ["lostjob", "friend", "ok so you came off the bench. my whole life has come off the bench. it's fine. call me"],
  ["playoffs", "writer", "Your team went further than I wrote they would. I'll be saying I always knew."],
  ["playoffs", "lou", "All those extra games, my stand stayed open late. I sold a lot of fish. Thank you."],
  ["missed", "parent", "So you're home early. I'm not happy about why, but I made the big pot."],
  ["missed", "lou", "No playoffs, huh? Sit down. You can be sad and eat at the same time."],
  ["missed", "coach", "That one's on all of us, me too. I don't want to hear sorry. I want to see you in May."],
  ["starter", "writer", "You were out there nearly every time I looked. That's harder than it sounds."],
  ["starter", "barber", "Every week, there you are. Chair two had to find somebody else to argue about."],
  ["bench", "parent", "I watch the whole thing, you know. Even when you're sitting. You look very nice sitting."],
  ["bench", "coach", "You didn't play as much as you wanted. I noticed you never once dogged a practice."],
  ["bench", "barber", "Don't worry about your minutes. Worry about that hairline, and sit still."],
  ["any", "parent", "Come by before you go anywhere fun. I mean it. Bring your laundry if that makes it easier."],
  ["any", "friend", "season's over so you have no excuse. thursday. i'm not asking"],
  ["any", "lou", "You look tired. That's a good tired or a bad one? Never mind, eat first."],
  ["any", "barber", "Another one in the books. Sit. You're not getting on a plane looking like that."],
  ["any", "coach", "Get some rest, then get back to work. In that order, please."],
  ["any", "writer", "I asked around about your year. Mostly people said you showed up, and they meant it nicely."],
  ["any", "parent", "I kept the ticket from the first game this year. Don't ask me why. It's on the fridge."],
  ["any", "friend", "i have thoughts about your season. there are nine. we'll do them in the car"],
];
const NAMES: Record<Voice, string> = { coach: "Coach", parent: "Home", friend: "A friend", barber: "The barber", lou: "Lou", writer: "A writer" };

function pickSaid(s: CareerSave, l: SeasonLine, before: SeasonLine | undefined): { said: Said[]; used: string[] } {
  const true_ = was(s, l, before), used = note<string[]>(s, SAID) ?? [];
  const name = (v: Voice) => (v === "coach" ? (typeof s.tale!.notes["base.coach"] === "string" ? String(s.tale!.notes["base.coach"]) : NAMES.coach) : v === "parent" ? (s.story.cast.parent ?? NAMES.parent) : v === "friend" ? (s.tale!.people[s.sport === "nfl" ? "friend" : "tay"]?.name ?? NAMES.friend) : NAMES[v]);
  const all = LINES.map(([is, v, t], i) => ({ id: `${is}:${i}`, is, v, t })).filter((x) => true_.has(x.is) && !(x.v === "coach" && lastSaid(s, l.season)) && !(x.v === "friend" && s.tale!.people[s.sport === "nfl" ? "friend" : "tay"]?.where === "gone"));
  // (Never heard before, the particular before the general, no two from one mouth and only one about the same thing.)
  const out: typeof all = [];
  for (const fresh of [true, false])
    for (const general of [false, true])
      for (let j = 0; j < all.length && out.length < 3; j++) {
        const x = all[(j + l.season) % all.length]!;
        if ((x.is === "any") !== general || used.includes(x.id) === fresh || out.some((y) => y.v === x.v || (x.is !== "any" && y.is === x.is))) continue;
        out.push(x);
      }
  return { said: out.map((x) => ({ id: x.id, who: name(x.v), t: x.t })), used: [...new Set([...used, ...out.map((x) => x.id)])] };
}

/** The season has just been closed: its page is put by for him to read. */
export function closeSeason(k: Kit, s: CareerSave): CareerSave {
  if (!isLed(s.tale)) return s;
  const lines = proLines(k, s), l = lines.at(-1), d = seasonOf(s.tale);
  if (!l || !d || s.tale!.notes[PAGED] === l.season) return s;
  const goal = note<SeasonGoal & { y: number }>(s, GOAL), { said, used } = pickSaid(s, l, lines.at(-2));
  const page = { y: l.season, n: d.n, said, ...(goal && goal.y < l.season ? { goal: { text: goal.text, made: made(s, l, goal) } } : {}) };
  const kept = put(s, { [PAGE]: JSON.stringify(page), [PAGED]: l.season, [SAID]: JSON.stringify(used) });
  return goal && goal.y < l.season ? drop(kept, GOAL) : kept;
}
/** Was this season told on its page? (Then the two-line card for a skipped one has nothing to add.) */
export const paged = (s: CareerSave, year: number): boolean => s.tale?.notes[PAGED] === year;

const CLOSING = "You said this one would be the last. There's nothing left you have to go and get.";
/** Was this the season he had said would be his last? (Basketball keeps the year, football the year and whether it was taken back once.) */
const lastSaid = (s: CareerSave, year: number): boolean => {
  const bye = (s.world as { tale?: { bye?: number | { y: number } } }).tale?.bye;
  return bye !== undefined && (typeof bye === "number" ? bye : bye.y) <= year;
};

/** The page waiting to be read, or null. */
export function recapOf(k: Kit, s: CareerSave): Recap | null {
  const page = note<{ y: number; n: number; said: Said[]; goal?: { text: string; made: boolean } }>(s, PAGE);
  if (!page) return null;
  const l = proLines(k, s).find((x) => x.season === page.y);
  if (!l) return null;
  const rows = (stats: Record<string, number>, gp: number, many: number) =>
    mainStats(s.sport, s.player.pos)
      .slice(0, many)
      .map((key) => ({ k: key, label: STAT_NAME[key] ?? key, value: readStat(s.sport, key, stats[key] ?? 0, gp) }));
  const night = note<Night>(s, NIGHT);
  const key = heroOf(s), per = s.sport === "nba", name = STAT_NAME[key] ?? key;
  const big = { k: key, label: per ? `${name} a game` : name, value: readStat(s.sport, key, l.stats[key] ?? 0, l.gp) };
  return {
    y: page.y,
    n: page.n,
    team: l.team,
    record: l.record,
    finish: l.finish,
    awards: l.awards,
    big,
    rows: [{ k: "gp", label: "Games", value: String(l.gp) }, { k: "gs", label: "Starts", value: String(l.gs) }, ...(l.gp ? rows(l.stats, l.gp, 4).filter((x) => x.k !== key).slice(0, 2) : [])],
    ...(night && night.y === page.y ? { night: { head: `${night.won ? "Won" : night.us === night.them ? "Tied" : "Lost"} ${night.us} to ${night.them}${night.foe ? ` against ${night.foe}` : ""}${night.where ? `, ${night.where}` : ""}`, rows: rows(night.stats, 1, 3).map((x) => ({ ...x, value: (night.stats[x.k] ?? 0).toLocaleString("en-US") })) } } : {}),
    said: page.said,
    ...(page.goal ? { goal: page.goal } : {}),
    ...(lastSaid(s, l.season) ? { closing: CLOSING } : {}),
    next: lastSaid(s, l.season) || s.facts.some((f) => f.k === "retire") ? [] : goalsFrom(s, l),
  };
}

/** He has read it, with or without picking something to be after. */
export function shutRecap(k: Kit, s: CareerSave, pick?: SeasonGoal): CareerSave {
  const page = note<{ y: number }>(s, PAGE);
  if (!page) return s;
  const gone = drop(s, PAGE);
  return pick ? put(gone, { [GOAL]: JSON.stringify({ ...pick, y: page.y }) }) : gone;
}
