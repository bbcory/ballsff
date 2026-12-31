/**
 * Career mode — the one place a career moves forward. The screens call these; each takes a save and gives back a new
 * one plus what to show. The sport's world decides what happens around him, its engine says what growth and badges are
 * worth, and the story reacts. Pure: saving is store.ts.
 */
import { offersNew } from "./prospect";
import { HS_GAMES, SHORT_HS_GAMES } from "./nfl/world/hs-games";
import { posted } from "./posts";
import { thin } from "./tale/waiting";
import { streaksOn, streakWord } from "./hard-truths";
import { beforeBeats, NUMBER_ASK } from "./before";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { NUMBER } from "./tunnel";
import { gathered, spread, spreads } from "./tale/gap";
import { GOAL, GOAL_FANS, type GoalPay } from "./goals";
import { isPractice, practiceOf, SKIPPED, type Practice } from "./practice";
import { closeSeason, keepNight } from "./recap";
import { followersFrom, isWeek, moreFans, moved } from "./week";
import { newGear } from "./gear-open";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { KICK_BLOCKS } from "@/lib/rebuild/kick-block";
import type { Build, CareerPlayer, CareerSave, CareerSport, EngineKit, Fact, GameAsk, GameMode, GameResult, Stage, Step, WorldKit } from "./contract";
import { animOpen, badgesAfter, birthday, blankBuild, budget, capOf, clamp, growFrom, labelsOf, loadCost, type BadgeUp, type Gain } from "./math";
import { openNorm, overallFor, takeovers } from "./open";
import { climbFrom } from "./climb";
import { OPEN } from "./prospect";
import { categories, fitBadges, spendOf, usedIn } from "./badge-points";
import { abilitiesOf } from "./pie";
import { advance, answer, atClub, newStory, relOf } from "./story/engine";
import type { Effect, Scene, StoryNow } from "./story/types";
import { answerTale, isTale, startTale, taleBefore, tell as tellTale, type TaleStep } from "./tale/engine";
import type { TalePack } from "./tale/types";

/** Everything loaded for one sport. */
export interface Kit {
  engine: EngineKit;
  world: WorldKit;
  scenes: Scene[];
  /** The new story's packs (tale/packs.ts). Without them a new career starts without it. */
  tale?: TalePack[];
}
/** What a move gives the screen to show. */
export interface Out {
  save: CareerSave;
  gains?: Gain[];
  badges?: BadgeUp[];
  /** Badge points he unlocked, by category. */
  points?: { name: string; n: number }[];
  notes: string[];
  facts: Fact[];
  /** Moves he can do now and couldn't before (open builder). `mine`: he picked it when he was made. */
  moves?: { name: string; mine: boolean }[];
  /** What a practice brought (arcade). */
  practice?: Practice;
  /** A career that climbs (climb.ts): his overall before and after the game, and how far he is toward the next point. */
  overall?: { from: number; to: number; toward: number };
  /** What the night's goals paid (arcade). */
  goalPay?: GoalPay;
}
/** Moves that opened between then and now, the ones he picked first. */
function movesOpened(k: Kit, was: CareerPlayer, is: CareerPlayer): Pick<Out, "moves"> {
  if (!is.pie?.open) return {};
  const out = k.engine.anims
    .filter((a) => !a.free && ((a as { positions?: string[] }).positions ?? [is.pos]).includes(is.pos) && !animOpen(a, was) && animOpen(a, is))
    .map((a) => ({ name: a.name, mine: is.anims[a.slot] === a.id }))
    .sort((x, y) => Number(y.mine) - Number(x.mine));
  return out.length ? { moves: out } : {};
}

export const SLOTS = 3;
export const tableOf = (k: Kit, p: Pick<CareerPlayer, "pos">) => k.engine.tables[p.pos];
/** His overall today. Never past what he has earned the right to (math.ts `capOf`). */
export const ovrOf = (k: Kit, p: CareerPlayer) => Math.min(capOf(p), Math.round(tableOf(k, p) ? overallFor(tableOf(k, p)!, p, p.now) : 0));

export interface NewPlayer {
  first: string;
  last: string;
  nick?: string;
  num: string;
  town: string;
  origin: string;
  build: Build;
  look: CareerPlayer["look"];
  gear: CareerPlayer["gear"];
}
/** `year`: startYear(sport, nextDraft(sport, today)). */
/** Draft night and the way into camp: the screen opens these by itself, so their news waits behind them. */
export const opensAtOnce = (id: string) => /^(nfl|nba)\.call\.(night-|bus$|door$|drive$)/.test(id);

export function newCareer(k: Kit, sport: CareerSport, slot: number, n: NewPlayer, year: number, seed: number, when: number, one = false): CareerSave {
  const t = k.engine.tables[n.build.pos];
  if (!t) throw new Error("That position isn't ready yet.");
  const age = 17;
  const player: CareerPlayer = {
    id: `me-${seed.toString(36)}`,
    ...(one ? { sight: true as const, scouts: true as const, ...(sport === "nfl" && KICK_BLOCKS.on ? { blk: true as const } : {}) } : {}),
    first: n.first,
    last: n.last,
    ...(n.nick ? { nick: n.nick } : {}),
    num: n.num,
    town: n.town,
    // (The arcade look's careers: nobody picks it, his play decides: prospect.ts.)
    origin: one ? OPEN : n.origin,
    sport,
    pos: n.build.pos,
    age,
    body: n.build.body,
    ceil: { ...blankBuild(t, n.build.body).ceil, ...n.build.ceil },
    // The pies stay with him: they are what his abilities come from and what feats can't push past.
    ...(n.build.pie ? { pie: n.build.pie, ...(sport === "nba" ? { sig: n.build.pie.open ? (n.build.pie.main ?? takeovers(t, n.build.ceil)[0]!.ability.id) : abilitiesOf(t, n.build.pie).main.ability.id } : {}) } : {}),
    // Made with a top: the builder gives 95, and the rest is earned.
    marks: [],
    ...(n.build.open ? { open: true as const, norm: openNorm(t, { ...blankBuild(t, n.build.body).ceil, ...n.build.ceil }) } : {}),
    now: t.start(n.build, age),
    part: {},
    // (The arcade look's careers from here on.)
    ...(one ? { climb: { f: 0 } } : {}),
    points: 0,
    breaks: 0,
    look: n.look,
    gear: n.gear,
    badges: {},
    loadouts: [[], []],
    loadout: 0,
    anims: {},
    persona: { me: 0, loud: 0, brand: 0 },
    wear: 0,
  };
  // A rating no builder point buys (basketball's feel for the game) has no limit but the scale: experience raises it.
  for (const a of Object.keys(player.now)) player.ceil[a] ??= 99;
  for (const a of Object.keys(player.now)) player.now[a] = Math.min(player.now[a]!, player.ceil[a] ?? 99);
  if (player.open) player.base = Math.min(openNorm(t, player.now), (player.norm ?? 95) - 1);
  // (`arrive`: a new career of the open builder has its opening still to come, arrival.tsx. Careers that were running have none.)
  const save: CareerSave = { v: 1, sport, slot, seed, created: when, updated: when, player, world: k.world.create({ player, seed, year }), facts: [], story: newStory(seed, n.last), storyMode: "full", ...(NUMBER.strict && arcadeOn() ? { strictNumber: true as const } : {}) };
  // The new story runs in careers made with it, from the first day, and starts on its big moments only: more is one tap in the settings.
  // (Each sport's story opens its own door `begin` first: who the rival and the friend are in this career.)
  // (The story's own conditions can only ask a flag.)
  if (one) save.story.flags["sight"] = true;
  if (one) save.arrive = true;
  const begun = (k.tale ?? []).reduce<CareerSave>((s, p) => p.world?.(s, "begin") ?? s, { ...save, storyMode: "light" });
  // (Football: a career made with the arcade look has the rookie season as well.)
  const marked = one && sport === "nfl" ? (k.tale ?? []).reduce<CareerSave>((s, p) => p.world?.(s, "arcade") ?? s, begun) : begun;
  return tell(k, k.tale?.length ? startTale(k.tale, marked) : save, undefined, one);
}

export function storyNow(k: Kit, s: CareerSave, last?: StoryNow["last"]): StoryNow {
  const now = k.world.now(s.world, s.player);
  const ovr = ovrOf(k, s.player);
  return { stage: now.stage, when: now.when, season: now.season, team: now.team, people: k.world.people(s.world), ovr, labels: labelsOf(s.facts, { stage: now.stage, season: now.season, ovr }), last };
}
/** Lets the story react to where things stand. */
/** `one`: at most one conversation after a step (the arcade look). */
function tell(k: Kit, s: CareerSave, last?: StoryNow["last"], one = false, step: TaleStep = {}): CareerSave {
  // (What comes of a step is headed with the week it was done in: by now the world is a week on.)
  const now = { ...storyNow(k, s, last), ...(step.when ? { when: step.when } : {}) };
  if (s.tale && k.tale) {
    if (!spreads(k.tale, s)) return tellTale(k.tale, k, s, now, one, step);
    const out = tellTale(k.tale, k, gathered(s), now, one, step);
    return spread(k.tale, s, out, { games: step.games ?? 0, inSeason: gameAhead(k, out) });
  }
  // (A new club: its veteran and its teammate are other men.)
  const club = now.stage === "pro" && now.team?.ab !== "FA" ? now.team?.ab : undefined;
  const at = club ? { ...s, story: atClub(s.story, s.seed, s.player.last, club, k.world.history?.(s.world).filter((l) => l.stage === "pro").at(-1)?.ab) } : s;
  return { ...at, story: advance(k.scenes, at, now, one) };
}

function file(s: CareerSave, facts: Fact[], season: number): CareerSave {
  if (!facts.length) return s;
  const out = [...s.facts];
  for (const f of facts) {
    // (A starting spot won or lost is news once a season; after that it happens without a line.)
    const told = !!s.player.sight && (f.k === "starter" || f.k === "benched") && out.some((x) => x.k === f.k && x.s === season && x.t);
    const { t, ...quiet } = f;
    out.push({ ...(told ? quiet : { ...quiet, ...(t === undefined ? {} : { t }) }), s: season, at: s.story.step + 1 });
  }
  return { ...s, facts: out };
}
/** Takes what the world gave back into the save. */
function take(k: Kit, s: CareerSave, step: Step<unknown>, extra: Fact[] = []): CareerSave {
  const c = step.player ?? {};
  let p = s.player;
  // Birthdays go one at a time, so a skipped year still fades the body.
  if (c.age !== undefined) while (p.age < c.age) p = birthday(p, k.engine);
  p = { ...p, wear: clamp(c.wear ?? p.wear, 0, 100), points: p.points + (c.points ?? 0), breaks: p.breaks + (c.breaks ?? 0), num: c.num ?? p.num, ...(c.origin ? { origin: c.origin } : {}) };
  const next: CareerSave = { ...s, player: p, world: step.world };
  return file(next, [...extra, ...step.facts], k.world.now(step.world, p).season);
}
/** Badges have to keep fitting: a new season's budget, a badge that slipped. */
export function badgeBudget(k: Kit, s: CareerSave): number {
  const now = k.world.now(s.world, s.player);
  return budget(now.stage, k.world.history(s.world).filter((l) => l.stage === "pro").length, ovrOf(k, s.player));
}
/** Badge points he can still place: with a skill pie each category has its own (what the player page says), before that one budget for all. */
export function badgesFree(k: Kit, s: CareerSave): number {
  const p = s.player, t = tableOf(k, p);
  if (!k.engine.badges.length) return 0;
  if (p.pie && t) return Math.max(0, categories(t, p, k.engine.badges).reduce((n, c) => n + c.have - usedIn(t, c.k, spendOf(p), k.engine.badges), 0));
  return Math.max(0, badgeBudget(k, s) - loadCost(p.loadouts[p.loadout] ?? [], p, k.engine.badges));
}
/** Badge points unlocked between two versions of him. */
function unlocked(k: Kit, was: CareerPlayer, now: CareerPlayer): { name: string; n: number }[] {
  const t = tableOf(k, now);
  if (!t || !now.pie) return [];
  const before = new Map(categories(t, was, k.engine.badges).map((c) => [c.k, c.have]));
  return categories(t, now, k.engine.badges).map((c) => ({ name: c.name, n: c.have - (before.get(c.k) ?? 0) })).filter((x) => x.n > 0);
}
function fitLoadouts(k: Kit, s: CareerSave): CareerSave {
  const t = tableOf(k, s.player);
  if (t && s.player.pie) return { ...s, player: fitBadges(t, s.player, k.engine.badges, k.world.now(s.world, s.player).stage, featsOf(s)) };
  const max = badgeBudget(k, s);
  const loadouts = s.player.loadouts.map((l) => {
    let x = l.filter((id) => s.player.badges[id]?.tier);
    while (loadCost(x, s.player, k.engine.badges) > max) x = x.slice(0, -1);
    return x;
  });
  return { ...s, player: { ...s.player, loadouts } };
}

/** Badge ids he has done something special with: what Legend asks for. */
export const featsOf = (s: CareerSave) => new Set(s.facts.filter((f) => f.k === "feat").map((f) => String(f.v)));

/** Gear he has earned opens by itself; the first time, it is said (gear-open.ts). */
function tellGear(k: Kit, s: CareerSave, notes: string[]): CareerSave {
  const g = newGear(k.world.gear ?? [], s.facts, s.gearTold ?? []);
  if (!g) return s;
  notes.push(g.say);
  return { ...s, gearTold: g.told };
}

/** A choice, a drill, or moving the calendar on. */
/** `show` (the arcade look): what a week's answer promises happens to the numbers he is shown, and is said (week.ts). */
export function act(k: Kit, s: CareerSave, todo: string, input?: { option?: string; score?: number }, o?: { show?: boolean; /** The practice was skipped, not played. */ skipped?: boolean }): Out {
  const week = !!o?.show && isWeek(todo);
  const drill = !!o?.show && isPractice(todo);
  const step = k.world.act(s.world, s.player, todo, week || drill ? { ...input, ...(drill ? { score: Math.max(SKIPPED, input?.score ?? SKIPPED) } : {}), show: true } : input);
  let from = s;
  const badges: BadgeUp[] = [];
  if (step.results?.length) {
    // Games he skipped past still teach him: the same growth a simmed game gives, one after another.
    const { stage, season } = k.world.now(s.world, s.player);
    for (const r of step.results) {
      const grown = from.player.climb && o?.show ? climbFrom(from.player, { ...r, wear: 0 }, k.engine, stage, season) : growFrom(from.player, { ...r, wear: 0 }, k.engine, coachingOf(k, from), !!o?.show, stage);
      const b = badgesAfter(grown.player, r.badgeXp, k.engine, stage, featsOf(s));
      badges.push(...b.ups);
      from = { ...from, player: b.player };
    }
  }
  let mid = take(k, from, step);
  const notes = [...(step.notes ?? [])];
  if (week) {
    const stage = k.world.now(s.world, s.player).stage;
    const fans = followersFrom(s.sport, input?.option, s.story.followers, followersNear(s, stage, ovrOf(k, s.player), 65));
    mid = { ...mid, story: { ...mid.story, followers: fans } };
    const seen = (x: CareerSave) => ({ people: k.world.people(x.world), fans: x.story.followers, points: x.player.points, wear: x.player.wear });
    const more = moved(stage, seen(s), seen(mid));
    if (more) notes[0] = notes[0] ? `${notes[0]} ${more}` : more;
  }
  // The season's best night, for its page at the end (recap.ts).
  if (o?.show) {
    const at = k.world.now(s.world, s.player);
    if (at.stage === "pro") for (const r of step.results ?? []) mid = keepNight(mid, at.season, r, r.foe);
  }
  const n = step.results?.length ?? 0;
  const final = step.results?.at(-1);
  if (final) mid = { ...mid, story: { ...mid.story, last: { won: final.won, score: final.score, stats: final.stats, stage: k.world.now(s.world, s.player).stage, at: mid.facts.length } } };
  // The pro season is in the books: its page is put by (both sports' last step of a season).
  if (o?.show && (todo === "p:season-end" || todo === "review") && k.world.now(s.world, s.player).stage === "pro") mid = closeSeason(k, mid);
  const save = fitLoadouts(k, tell(k, mid, undefined, o?.show, { games: n, when: k.world.now(s.world, s.player).when, ...(final ? { last: taleGame(final) } : {}) }));
  const run = n ? onARun(save) : null;
  if (run) (save.story = run.story), notes.push(run.line);
  if (o?.show) hearOfHim(k, save);
  if (n > 1) {
    const [was, is] = [ovrOf(k, s.player), ovrOf(k, save.player)];
    notes.push(`${n === 1 ? "A game" : `${n} games`} went by.${is > was ? ` You went from a ${was} to a ${is}.` : ` You're still a ${is}.`}`);
  }
  const { moves } = movesOpened(k, s.player, save.player);
  for (const m of moves?.filter((x) => x.mine) ?? []) notes.push(`${m.name} is open. He uses it from now on.`);
  const look = (x: CareerSave) => ({ people: k.world.people(x.world), points: x.player.points, ...(k.world.toward ? { toward: k.world.toward(x.world) } : {}) });
  const out = posted(s, save, storyNow(k, save), step.facts);
  return { save: waitingThin(k, tellGear(k, out, notes), n > 0), notes, facts: step.facts, ...(drill ? { practice: practiceOf(look(s), look(mid), input?.score ?? SKIPPED, input?.score !== undefined && !o?.skipped) } : {}), points: unlocked(k, s.player, save.player), ...(moves ? { moves } : {}), ...(n ? { badges } : {}) };
}

/** A game in the new story's words. */
const taleGame = (r: GameResult, started = r.role?.starter ?? false) => ({ won: r.won, margin: r.score[0] - r.score[1], stats: r.stats, started });
/** He is about to play: what the new story has to say before this game, in the queue. */
export const beforeGame = (k: Kit, s: CareerSave, todo: string): CareerSave =>
  !s.tale || !k.tale ? s : waitingThin(k, !spreads(k.tale, s) ? taleBefore(k.tale, k, s, todo) : spread(k.tale, s, taleBefore(k.tale, k, gathered(s), todo), { games: 0, inSeason: true }), false);
/** No more than three scenes wait to be read (tale/waiting.ts). */
/** A winning or losing run, said out loud (hard-truths.ts). */
function onARun(save: CareerSave): { line: string; story: CareerSave["story"] } | null {
  if (save.storyMode === "off" || !streaksOn(save.world as { hard?: true })) return null;
  const w = streakWord(save.facts, save.story.streak, save.story.cast.parent === "Dad" ? "Dad" : "Mom");
  return w && { line: w.line, story: { ...save.story, streak: w.said } };
}
/** The last career's man, heard of (before.ts). Written into the save that is going out. */
function hearOfHim(k: Kit, save: CareerSave, bigNight = false) {
  if (!save.before) return;
  const now = k.world.now(save.world, save.player);
  const next = beforeBeats(save, { stage: now.stage, when: now.when, team: now.team?.name ?? null }, bigNight);
  if (next.before) save.before = next.before;
  save.story = next.story;
}
const waitingThin = (k: Kit, s: CareerSave, game: boolean): CareerSave => (s.tale && k.tale ? thin(k.tale, s, k.world.now(s.world, s.player).stage, game) : s);
const gameAhead = (k: Kit, s: CareerSave): boolean => k.world.now(s.world, s.player).todos.some((t) => t.kind === "game");

/** How well he's taught: his staff, and how much film he watches. */
function coachingOf(k: Kit, s: CareerSave): Record<string, number> {
  const film = s.player.badges["film"]?.tier ?? 0;
  return Object.fromEntries(Object.keys(k.engine.growth.groups).map((g) => [g, (k.world.coaching?.(s.world)[g] ?? 1) * (1 + film * 0.02)]));
}

/**
 * How many people follow him after a game. Every stage and rating has a size it settles near (a good college player, a
 * pro star), a bit bigger for a showman and for playing well; each game moves him part of the way there. Falling is slow.
 */
export function followersAfter(s: CareerSave, stage: Stage, ovr: number, grade: number): number {
  const near = followersNear(s, stage, ovr, grade);
  const long = s.sport === "nba" && stage !== "hs" ? 0.35 : 1;
  const f = s.story.followers;
  return Math.round(f + (near - f) * (near > f ? 0.055 : 0.01) * long);
}
/** The size his following settles near. */
function followersNear(s: CareerSave, stage: Stage, ovr: number, grade: number): number {
  const [lo, hi, from, to] = { hs: [600, 80_000, 45, 80], college: [3_000, 1_500_000, 52, 88], predraft: [6_000, 2_000_000, 55, 88], pro: [70_000, 38_000_000, 62, 96], retired: [70_000, 38_000_000, 62, 96] }[stage] as [number, number, number, number];
  const show = 1 + (s.player.badges["showman"]?.tier ?? 0) * 0.12 + Math.max(0, s.player.persona.brand) / 160;
  return lo * Math.pow(hi / lo, clamp((ovr - from) / (to - from), 0, 1)) * show * (0.45 + grade / 110);
}

/** The game behind a todo, with how people feel about him worked in. `earn`: his minutes follow how he plays (basketball, the arcade look). */
export function askFor(k: Kit, s: CareerSave, todo: string, mode: GameMode, o?: { earn?: boolean }): GameAsk {
  const a = k.world.ask(s.world, s.player, todo, mode, o);
  const room = (relOf(s.story, "friend") + relOf(s.story, "teammate")) / 2;
  const tier = (id: string) => s.player.badges[id]?.tier ?? 0;
  return { ...a, trust: clamp(a.trust + relOf(s.story, "coach") * 0.08 + tier("ice") * 1.5, 0, 100), chem: clamp(a.chem + room * 0.12 + tier("leader") * 2 + tier("mentor"), 0, 100) };
}

/** (Football's high school is five games now where it was two: each climbs two fifths as much, so the season is worth what it was.) */
const hsShare = (s: CareerSave, stage: string): number => (stage === "hs" && s.player.sport === "nfl" && offersNew() ? SHORT_HS_GAMES / HS_GAMES : 1);

export function finishGame(k: Kit, s: CareerSave, todo: string, ask: GameAsk, r: GameResult, o?: { show?: boolean }): Out {
  const now = k.world.now(s.world, s.player);
  const iron = s.player.badges["iron"]?.tier ?? 0;
  const tired = { ...r, wear: r.wear * (1 - iron * 0.07) };
  const grown = s.player.climb && o?.show ? climbFrom(s.player, tired, k.engine, now.stage, now.season, hsShare(s, now.stage)) : growFrom(s.player, tired, k.engine, coachingOf(k, s), !!o?.show, now.stage);
  const b = badgesAfter(grown.player, r.badgeXp, k.engine, now.stage, featsOf(s));
  const mid: CareerSave = { ...s, player: b.player };
  const step = k.world.played(s.world, b.player, todo, ask.role.mins === undefined ? r : { ...r, role: ask.role });
  const has = new Set(step.facts.map((f) => f.k));
  // The world files wins, losses and big moments; anything it left out is filed here so the story always has them.
  const extra: Fact[] = [];
  if (!has.has("game.win") && !has.has("game.loss") && !has.has("game.tie")) extra.push({ k: r.won ? "game.win" : "game.loss", v: ask.them.ab });
  if (!has.has("game.big")) for (const m of r.moments.filter((x) => x.text.length > 14).slice(0, 2)) extra.push({ k: "game.big", v: m.k, t: m.text });
  const followers = Math.round(followersAfter(s, now.stage, ovrOf(k, s.player), r.grade) * (step.player?.fans ?? 1));
  let mid2: CareerSave = { ...take(k, mid, step, extra), story: { ...s.story, followers } };
  // The night's goals pay a little (arcade: goals.ts).
  let goalPay: GoalPay | undefined;
  const met = r.goals?.filter(Boolean).length ?? 0;
  if (o?.show && ask.goals?.length && k.world.give && k.world.toward && GOAL[now.stage]) {
    const from = k.world.toward(mid2.world), g = k.world.give(mid2.world, met * GOAL[now.stage]);
    const to = k.world.toward(g.world);
    // (Work pays less late in a career, and this is work: he is told what it really was.)
    goalPay = { met, each: met ? (to + g.points - from) / met : GOAL[now.stage], toward: { from, to, earned: g.points } };
    const fans = moreFans(followers, met * GOAL_FANS, followersNear(s, now.stage, ovrOf(k, s.player), 65));
    mid2 = { ...mid2, world: g.world, player: { ...mid2.player, points: mid2.player.points + g.points }, story: { ...mid2.story, followers: fans } };
  }
  if (o?.show && now.stage === "pro") mid2 = keepNight(mid2, now.season, ask.where ? { ...r, where: ask.where } : r, ask.them.name);
  mid2 = { ...mid2, story: { ...mid2.story, last: { won: r.won, score: r.score, stats: r.stats, stage: now.stage, foe: ask.them.name, started: ask.role.starter, at: mid2.facts.length } } };
  const save = fitLoadouts(k, tell(k, mid2, { stats: r.stats, grade: r.grade, won: r.won, score: r.score, opp: ask.them.name }, o?.show, { games: 1, when: now.when, last: taleGame(r, ask.role.starter) }));
  const notes = [...(step.notes ?? [])];
  const out = posted(s, save, { ...storyNow(k, save), stage: now.stage, when: now.when, season: now.season }, [...extra, ...step.facts], r);
  const run = onARun(out);
  if (run) (out.story = run.story), notes.push(run.line);
  if (o?.show) hearOfHim(k, out, r.won && r.grade >= 90);
  return { save: waitingThin(k, tellGear(k, out, notes), true), ...(goalPay ? { goalPay } : {}), ...(o?.show && s.player.climb ? { overall: { from: ovrOf(k, s.player), to: ovrOf(k, save.player), toward: save.player.climb?.f ?? 0 } } : {}), gains: grown.gains, badges: b.ups, points: unlocked(k, s.player, save.player), notes, facts: [...extra, ...step.facts], ...movesOpened(k, s.player, save.player) };
}
export function simGame(k: Kit, s: CareerSave, todo: string, o?: { earn?: boolean; show?: boolean }): Out & { result: GameResult; ask: GameAsk } {
  const ask = askFor(k, s, todo, "sim", o);
  const result = k.world.sim(ask);
  return { ...finishGame(k, s, todo, ask, result, o), result, ask };
}

/** He read a scene, and answered it if it asked something. */
export function reply(k: Kit, s: CareerSave, id: string, pick?: string): CareerSave {
  if (s.tale && k.tale && isTale(s.story.queue.find((q) => q.id === id))) {
    if (!spreads(k.tale, s)) return answerTale(k.tale, k, s, id, pick);
    return spread(k.tale, s, answerTale(k.tale, k, gathered(s), id, pick), { games: 0, inSeason: gameAhead(k, s) });
  }
  const a = answer(k.scenes, s.story, id, pick);
  // (He took the old man's number.)
  let p = id === NUMBER_ASK && pick === "wear" && s.before ? { ...s.player, num: s.before.num } : s.player;
  let world = s.world;
  const badgeXp: Record<string, number> = {};
  for (const e of a.effects as Effect[]) {
    if ("persona" in e) p = { ...p, persona: { ...p.persona, [e.persona]: clamp(p.persona[e.persona] + e.by, -100, 100) } };
    else if ("points" in e) p = { ...p, points: p.points + e.points };
    else if ("wear" in e) p = { ...p, wear: clamp(p.wear + e.wear, 0, 100) };
    else if ("badge" in e) badgeXp[e.badge] = (badgeXp[e.badge] ?? 0) + e.xp;
    else if ("rel" in e && (e.rel === "coach" || e.rel === "posCoach")) world = k.world.nudge?.(world, e.rel, e.by) ?? world;
    // In high school the head coach is this one, and his trust is what gets him on the floor. (Older careers: it never reached him, and stays so.)
    else if (s.tale && "rel" in e && e.rel === "hsCoach" && k.world.now(world, p).stage === "hs") world = k.world.nudge?.(world, "coach", e.by) ?? world;
  }
  const now = k.world.now(world, p);
  if (Object.keys(badgeXp).length) p = badgesAfter(p, badgeXp, k.engine, now.stage, featsOf(s)).player;
  return file({ ...s, player: p, world, story: a.story }, a.facts, now.season);
}

export const newSeed = (r: number) => mixSeed(Math.floor(r * 2 ** 31), "career");
export const rngFor = (s: CareerSave, k: string) => makeRng(mixSeed(s.seed, k));
