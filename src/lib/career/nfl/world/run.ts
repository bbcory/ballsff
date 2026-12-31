/**
 * Career · Football world — pieces every stage shares: a season run (his schedule, totals, grades),
 * taking a finished game into it, the weekly off-the-field choice and its effects, cast names.
 */
import { yds } from "@/lib/rebuild/yards";
import { addToBook, bookRows } from "../../box";
import type { BoxScore, CareerPlayer, Fact, GameResult, Person, SeasonLine, Squad, Stage } from "../../contract";
import type { NflWorld, SchedGame, SeasonRun, TeamTag } from "./state";
import { FIRST, LAST, castName, clamp, madeUpName, rngFor, type Rng } from "./util";

export const newRun = (year: number, games: SchedGame[]): SeasonRun => ({ year, games, stats: {}, gp: 0, gs: 0, grades: [], hurt: 0, chose: [] });

/** The next game not played yet, and its index. */
export function nextGame(run: SeasonRun): { g: SchedGame; i: number } | null {
  const i = run.games.findIndex((g) => !g.res);
  return i < 0 ? null : { g: run.games[i] as SchedGame, i };
}

/** Add his line from one game to the season. */
export function addGame(run: SeasonRun, g: SchedGame, r: GameResult, started: boolean) {
  const played = (r.stats["snaps"] ?? r.plays) > 0;
  if (played) {
    run.gp++;
    if (started) run.gs++;
    run.grades.push(r.grade);
    for (const [k, v] of Object.entries(r.stats)) run.stats[k] = (run.stats[k] ?? 0) + v;
  }
  g.res = { us: r.score[0], them: r.score[1], won: r.won, grade: played ? r.grade : 0, mode: r.mode, line: statLine(r.stats) };
  if (r.box) {
    (run.boxes ??= {})[g.id] = r.box;
    addToBook((run.mates ??= {}), r.box.us);
  }
}

/** A finished season's team for the book: everyone who played, with what the world knows about each. */
export function squadOf(stage: Stage, run: SeasonRun, team: TeamTag, me: string, more?: (id: string) => { year?: string; ovr?: number } | undefined): Squad | null {
  const mates = bookRows(run.mates ?? {}, me, more);
  return mates.length ? { season: run.year, stage, team: team.name, ab: team.ab, record: record(run).s, mates } : null;
}

/** A game he did not play in (hurt, redshirt): the score only. */
export function addGameWithout(g: SchedGame, us: number, them: number, run?: SeasonRun, box?: BoxScore) {
  g.res = { us, them, won: us > them, grade: 0, mode: "sim", line: "Did not play" };
  if (run && box) {
    (run.boxes ??= {})[g.id] = box;
    addToBook((run.mates ??= {}), box.us);
  }
}

export const avgGrade = (run: SeasonRun) => (run.grades.length ? run.grades.reduce((a, b) => a + b, 0) / run.grades.length : 0);

export const record = (run: SeasonRun) => {
  const done = run.games.filter((g) => g.res);
  const w = done.filter((g) => g.res?.won).length;
  return { w, l: done.length - w, s: `${w}-${done.length - w}` };
};

/** One line for a box score: the numbers that matter at his spot. */
export function statLine(s: Record<string, number>): string {
  const parts: string[] = [];
  const g = (k: string) => s[k] ?? 0;
  if (g("att")) parts.push(`${g("cmp")}/${g("att")}, ${yds(g("pyd"))}, ${g("ptd")} TD${g("int") ? `, ${g("int")} INT` : ""}`);
  if (g("car") >= 3 || g("rtd")) parts.push(`${g("car")} car, ${yds(g("ryd"))}${g("rtd") ? `, ${g("rtd")} TD` : ""}`);
  if (g("tgt")) parts.push(`${g("rec")} rec, ${yds(g("recyd"))}${g("rectd") ? `, ${g("rectd")} TD` : ""}`);
  if (g("tkl") || g("sack") || g("pd") || g("dint")) {
    const d = [`${g("tkl")} tkl`];
    if (g("tfl")) d.push(`${g("tfl")} TFL`);
    if (g("sack")) d.push(`${g("sack")} sack${g("sack") > 1 ? "s" : ""}`);
    if (g("pd")) d.push(`${g("pd")} PD`);
    if (g("dint")) d.push(`${g("dint")} INT`);
    parts.push(d.join(", "));
  }
  return parts.join(" · ") || "Quiet day";
}

/** A season for the history book. */
export function seasonLine(stage: Stage, run: SeasonRun, team: TeamTag, finish: string, awards: string[], ovr: number): SeasonLine {
  return { season: run.year, stage, team: team.name, ab: team.ab, gp: run.gp, gs: run.gs, stats: { ...run.stats }, record: record(run).s, finish, awards, ovr };
}

// ---------------------------------------------------------------- the weekly choice

export interface ChoiceDef {
  id: string;
  label: string;
  note: string;
  /** Who it pleases: head coach and position coach trust, followers, training points, wear. */
  hc?: number;
  pos?: number;
  fans?: number;
  points?: number;
  wear?: number;
  /** Shown only when he has this many followers. */
  minFans?: number;
  fact?: string;
  /** Other ways of saying what came of it: all are heard before one comes back. */
  also?: string[];
}

/** The weekly choice off the field (PLAN.md: class, film, weights, media, rest, a sponsor shoot). */
export const WEEK_CHOICES: Record<"hs" | "college" | "pro", ChoiceDef[]> = {
  hs: [
    { id: "film", label: "Film with coach", note: "Coach trusts you more.", also: ["Coach saw you in the film room. It counts.", "You had an answer when coach asked. He noticed.", "Coach left the projector on for you. He doesn't do that for everybody."], hc: 5 },
    { id: "reps", label: "Extra reps after practice", note: "A training point. A little more wear.", also: ["You stayed late. A training point, and your legs know it.", "Fifty more after the whistle. One training point, a little wear.", "The lights went off on you. A training point, a bit sore."], points: 1, wear: 2 },
    { id: "camp", label: "Weekend camp", note: "College coaches see you up close.", also: ["A man with a clipboard wrote your number down.", "You ran in front of people who hand out scholarships.", "Two days of drills, and a few coaches learned your name."], wear: 1, fans: 120 },
    { id: "post", label: "Post a highlight", note: "More people find you.", also: ["The clip is going round school.", "Strangers are watching your best play twice.", "Your cousin shared it. So did people who aren't your cousin."], fans: 300 },
    { id: "rest", label: "Rest", note: "Wear comes down.", also: ["A quiet week. Your legs came back.", "You slept in. The soreness is going.", "Ice, a couch, an early night. Less wear."], wear: -6 },
  ],
  college: [
    { id: "class", label: "Go to every class", note: "The head coach notices.", also: ["Front row all week. Word got to the head coach.", "The academic adviser sent the head coach a good report.", "Not one class missed. The head coach brought it up."], hc: 4 },
    { id: "film", label: "Film with your position coach", note: "Position coach trusts you more. A training point.", also: ["Your position coach stopped the tape to agree with you. A training point.", "An hour with your position coach. He trusts you more, and you picked up a training point.", "You saw it before he said it. More trust, one training point."], pos: 5, points: 1 },
    { id: "weights", label: "Extra lifting", note: "A training point. More wear.", also: ["A new best on the bar. A training point, heavier legs.", "The strength coach stayed for your last set. One training point, more wear.", "You'll feel that on the stairs. A training point."], points: 1, wear: 3 },
    { id: "media", label: "Talk to the media", note: "More followers. Coaches like it less.", also: ["You gave them a quote. More people follow you, your coaches are less pleased.", "The clip got around. New followers, a few looks from the staff.", "You talked. Fans liked it more than the coaches did."], fans: 900, hc: -1, fact: "media" },
    { id: "rest", label: "Rest", note: "Wear comes down.", also: ["You took the week easy. Less wear.", "Cold tub and sleep. Your legs came back.", "Nothing extra this week, and your body thanks you."], wear: -7 },
    { id: "shoot", label: "Sponsor shoot", note: "Followers go up. Takes a day of work.", also: ["A day under hot lights. More followers, and the coaches noticed the day.", "The ad is up. People found you.", "You said one line eleven ways. The followers came anyway."], fans: 2500, hc: -2, minFans: 8000, fact: "sponsor" },
  ],
  pro: [
    { id: "film", label: "Extra film study", note: "Coaches trust you more. A training point.", also: ["You had their tendencies cold. The staff trusts you more. A training point.", "Late in the film room again. More trust, one training point.", "You asked the question the coaches were about to. A training point."], hc: 3, pos: 3, points: 1 },
    { id: "weights", label: "Extra lifting", note: "A training point. More wear.", also: ["Plates on the bar, a training point, some soreness.", "Heavy week. One training point, more wear.", "You earned a training point and a slow walk to the car."], points: 1, wear: 3 },
    { id: "community", label: "Community event", note: "More followers. The locker room notices.", also: ["You signed until the marker died. New followers, and your teammates heard.", "A long afternoon with good people. Followers up, the locker room liked it.", "A kid wore your number. The room heard about it."], fans: 4000, hc: 1 },
    { id: "media", label: "Go on a talk show", note: "A lot more followers. Coaches like it less.", also: ["The segment went everywhere. So did the staff's eyebrows.", "You were funny on air. A lot of new followers, less patience upstairs.", "Millions heard you. Your coaches would rather they hadn't."], fans: 12000, hc: -2, fact: "media" },
    { id: "rest", label: "Rest and treatment", note: "Wear comes down a lot.", also: ["A full week on the table. Your body feels new.", "Treatment twice a day. A lot less wear.", "You did nothing, properly. Much fresher."], wear: -9 },
    { id: "shoot", label: "Sponsor shoot", note: "Followers go up. Takes a day of work.", also: ["The billboard is up by the highway. A lot more people know you.", "One long shoot, a big jump in followers.", "They had you hold the bottle all afternoon. It worked."], fans: 15000, hc: -1, minFans: 40000, fact: "sponsor" },
  ],
};

export function weekOptions(level: "hs" | "college" | "pro", followers: number): { id: string; label: string; note?: string; locked?: string }[] {
  return WEEK_CHOICES[level].map((c) => ({ id: c.id, label: c.label, note: c.note, ...(c.minFans && followers < c.minFans ? { locked: `Needs ${c.minFans.toLocaleString("en-US")} followers` } : {}) }));
}

// ---------------------------------------------------------------- made-up brands (sponsors)

export const BRANDS = ["Northpeak", "Ridgeline Athletic", "Vantor", "Halcyon Fuel", "Kestrel", "Brightwater", "Summit Line", "Ironclad Gear", "Fieldhouse", "Tidal"];

// ---------------------------------------------------------------- people

const MASCOTS = ["Panthers", "Eagles", "Wildcats", "Bulldogs", "Hawks", "Rams", "Mustangs", "Tigers", "Knights", "Raiders", "Spartans", "Falcons", "Cougars", "Warriors", "Chargers", "Pioneers", "Bears", "Titans"];
const PLACES = ["Ridgeview", "Lakeside", "North Valley", "Cedar Creek", "Westfield", "Pine Bluff", "Oak Grove", "Riverside", "East Ridge", "Fairview", "Stonebridge", "Mill Creek", "Granite Hills", "Harbor", "Prairie View", "Silver Lake", "Maple Heights", "Brookside", "Sandy Point", "Elm Park"];
const PALETTE: [string, string][] = [["#1d3b8f", "#f2c230"], ["#8a1c1c", "#ffffff"], ["#0f5132", "#d4af37"], ["#4b1f6f", "#f5f5f5"], ["#111827", "#f97316"], ["#7c2d12", "#fde68a"], ["#0e7490", "#ffffff"], ["#374151", "#ef4444"], ["#14532d", "#fbbf24"], ["#1e3a8a", "#e5e7eb"], ["#991b1b", "#111827"], ["#065f46", "#a7f3d0"]];

export function hsTeam(rng: Rng, town: string): TeamTag {
  const [c, c2] = rng.pick(PALETTE);
  const name = `${town} ${rng.pick(MASCOTS)}`;
  return { name, ab: abbrev(town), c, c2 };
}

export function otherHs(rng: Rng, avoid: string, /** His own school's name, when nobody else may share its nickname. */ own?: string): TeamTag {
  for (let i = 0; i < 10; i++) {
    const place = rng.pick(PLACES);
    if (place === avoid) continue;
    const [c, c2] = rng.pick(PALETTE);
    let at = MASCOTS.indexOf(rng.pick(MASCOTS));
    // (The next one along, not another draw: everything drawn after it stays as it was.)
    if (own?.endsWith(` ${MASCOTS[at]}`)) at = (at + 1) % MASCOTS.length;
    return { name: `${place} ${MASCOTS[at]}`, ab: abbrev(place), c, c2 };
  }
  return { name: "Central Panthers", ab: "CEN", c: "#1d3b8f", c2: "#f2c230" };
}

export function abbrev(place: string): string {
  const words = place.replace(/[^A-Za-z ]/g, "").split(/\s+/).filter(Boolean);
  if (words.length >= 2) return words.map((w) => w[0]).join("").slice(0, 3).toUpperCase();
  return (words[0] ?? "HS").slice(0, 3).toUpperCase();
}

/** A person of the cast. Same seed and role give the same person. */
export { castName };

/** A parent shares his last name. */
export function parentName(seed: number, last: string): string {
  const rng = rngFor(seed, "cast", "parent");
  const first = rng.pick(["Angela", "Denise", "Monica", "Karen", "Tasha", "Linda", "Renee", "Michelle", "Robert", "Darnell", "Mike", "Greg", "Anthony", "Lisa"]);
  return `${first} ${last}`;
}

export function setPerson(cast: Person[], p: Person) {
  const i = cast.findIndex((x) => x.role === p.role);
  if (i >= 0) cast[i] = p;
  else cast.push(p);
}

export const personOf = (cast: Person[], role: string) => cast.find((x) => x.role === role);

/** The next of several ways to say one thing. Every one is heard before any comes back. */
export function turn(w: NflWorld, id: string, lines: string[]): string {
  const said = (w.said ??= {});
  const n = said[id] ?? 0;
  said[id] = n + 1;
  return lines[n % lines.length]!;
}

/** Apply a choice's effect to coaches and followers. Returns the fact and the player changes. */
export function applyChoice(w: NflWorld, c: ChoiceDef, coaches: { hc?: { trust: number }; pos?: { trust: number } }, p: CareerPlayer): { facts: Fact[]; player: { points?: number; wear?: number }; note: string } {
  if (coaches.hc && c.hc) coaches.hc.trust = clamp(coaches.hc.trust + c.hc, 0, 100);
  if (coaches.pos && c.pos) coaches.pos.trust = clamp(coaches.pos.trust + c.pos, 0, 100);
  if (c.fans) w.followers = Math.round(w.followers + c.fans * (1 + w.followers / 200000));
  const facts: Fact[] = [];
  if (c.fact === "sponsor") {
    const brand = BRANDS[(w.n + p.num.length) % BRANDS.length] as string;
    facts.push({ k: "sponsor", v: brand, t: `Shot a campaign for ${brand}` });
  }
  if (c.fans) facts.push({ k: "followers", v: w.followers });
  const player: { points?: number; wear?: number } = {};
  // Training points are handed to the core as a change (Step.player.points is added); wear as the new level.
  if (c.points) player.points = c.points;
  if (c.wear) player.wear = clamp(p.wear + c.wear, 0, 100);
  return { facts, player, note: turn(w, `week:${w.stage}:${c.id}`, [c.note, ...(c.also ?? [])]) };
}

export { FIRST, LAST };
