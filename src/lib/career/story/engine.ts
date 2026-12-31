/**
 * Career mode — the story engine. It looks at what has happened, finds the scenes whose conditions are true,
 * and picks the few that belong now. It never makes anything happen on the field. Pure and seeded.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { clearName } from "@/lib/names/famous";
import { ACTS, told } from "./acts";
import { apartFrom, theirs } from "./namesake";
import { makeRng, mixSeed } from "@/lib/games/rng";
import type { Fact } from "../contract";
import type { Beat, Cond, Effect, Played, Role, Scene, StoryNow, StorySave, StoryState, Voice } from "./types";

const FIRST = ["Marcus", "Dana", "Terrence", "Renee", "Luis", "Andre", "Carla", "Victor", "Denise", "Isaiah", "Monica", "Reggie", "Tamika", "Curtis", "Elena", "Omar", "Janelle", "Darnell", "Patrice", "Owen", "Nadia", "Quentin", "Bianca", "Malik", "Gwen", "Theo", "Yolanda", "Jerome", "Sofia", "Wes"];
const BOYS = ["Jalen", "Trey", "Cam", "Dre", "Mason", "Kobi", "Zeke", "Tariq", "Colt", "Rashad", "Eli", "Donte", "Nico", "Amari", "Beau", "Khalil", "Ty", "Marquis", "Luka", "Devin"];
const LAST = ["Whitlock", "Okafor", "Reyes", "Barlow", "Tennant", "Hollis", "Vance", "Ibarra", "Pruitt", "Castellano", "Dunbar", "Mercer", "Asante", "Lindqvist", "Fontaine", "Kessler", "Boone", "Navarro", "Sutter", "Greer", "Mbeki", "Rourke", "Delacroix", "Hargrove", "Shaw", "Ybarra", "Coleman", "Trask", "Winslow", "Abbott"];

/** Names the made-to-order people of the career's stories already have (tale/faces.ts and the two sports' tales): Dez Hollis, Sunny Reyes, Dana Mercer and the rest. */
const TALE_LAST = ["Boone", "Hollis", "Mercer", "Pruitt", "Reyes", "Sutter", "Vance"];
const TALE_FIRST = ["Dana", "Eli"];

/** Everyone the story brings along itself. Coaches, the general manager and the owner come from the world. */
export function newStory(seed: number, surname: string): StoryState {
  const rng = makeRng(mixSeed(seed, "cast"));
  // (In the new look nobody made up here shares a name with them. A career keeps the cast it began with.)
  const free = (of: readonly string[], taken: readonly string[]) => (arcadeOn() ? of.filter((x) => !taken.includes(x)) : [...of]);
  const firsts = rng.shuffle(free(FIRST, TALE_FIRST));
  const boys = rng.shuffle(free(BOYS, TALE_FIRST));
  const lasts = rng.shuffle(free(LAST, TALE_LAST).filter((x) => x !== surname));
  return {
    step: 0,
    cast: {
      parent: rng.next() < 0.5 ? "Mom" : "Dad",
      hsCoach: `Coach ${lasts[0]}`,
      coach: `Coach ${lasts[1]}`,
      posCoach: `Coach ${lasts[2]}`,
      rival: clearName(boys[0]!, lasts[3]!, lasts),
      friend: clearName(boys[1]!, lasts[4]!, lasts),
      agent: clearName(firsts[0]!, lasts[5]!, lasts),
      writer: clearName(firsts[1]!, lasts[6]!, lasts),
      voice: clearName(firsts[2]!, lasts[7]!, lasts),
      mentor: clearName(boys[2]!, lasts[8]!, lasts),
      gm: clearName(firsts[3]!, lasts[9]!, lasts),
      owner: `${firsts[4]} ${lasts[10]}`,
      teammate: `${boys[3]} ${lasts[11]}`,
      rookie: `${boys[4]} ${lasts[12]}`,
    },
    rel: { parent: 40, hsCoach: 20, friend: 20, rival: -10 },
    flags: {},
    seen: {},
    followers: 400,
    log: [],
    queue: [],
  };
}

export function castOf(s: StoryState, now: Pick<StoryNow, "people">): Record<Role, string> {
  const out = { ...s.cast } as Record<Role, string>;
  for (const p of now.people) if (p.name) out[p.role as Role] = p.name;
  return out;
}
export const relOf = (s: StoryState, r: Role) => s.rel[r] ?? 0;

const between = (v: number, c: { gte?: number; lte?: number }) => (c.gte === undefined || v >= c.gte) && (c.lte === undefined || v <= c.lte);
type Filed = Fact & { s: number; at?: number };
function latest(facts: Filed[], k: string): Filed | undefined {
  for (let i = facts.length - 1; i >= 0; i--) if (facts[i]!.k === k) return facts[i];
  return undefined;
}

/** The men of his club the story makes up itself: a move leaves them behind. */
const OF_THE_CLUB: readonly Role[] = ["mentor", "teammate"];
/** The veteran says goodbye to the kid he took in: only the first one did. */
const GOODBYES = new Set(["nfl.pro.mentor-retires", "all.pro.mentor-leaves"]);
/**
 * A new pro club: the veteran and the teammate there are other men, who don't know him yet, and what the old ones left him (a cactus, a pile of
 * crosswords) is over. `club` = where he is now, `before` = where his last season was, for a career that didn't keep it yet.
 */
export function atClub(s: StoryState, seed: number, surname: string, club: string, before?: string): StoryState {
  const was = s.club ?? before ?? club;
  if (was === club) return s.club === club ? s : { ...s, club };
  const rng = makeRng(mixSeed(seed, `club:${club}:${s.step}`)), taken = new Set([surname, ...Object.values(s.cast).flatMap((x) => (x ?? "").split(" "))]);
  const boys = rng.shuffle(BOYS.filter((x) => !taken.has(x))), lasts = rng.shuffle(LAST.filter((x) => !taken.has(x)));
  const cast = { ...s.cast }, rel = { ...s.rel }, flags = { ...s.flags };
  OF_THE_CLUB.forEach((r, i) => ((cast[r] = `${boys[i]} ${lasts[i]}`), delete rel[r]));
  for (const f of ["cactus", "crosswords"]) delete flags[f];
  return { ...s, cast, rel, flags, club, moved: s.step };
}
/** Between him and somebody he has left behind: it goes on from what they said at the old club. */
const leftBehind = (sc: Scene, st: StoryState): boolean =>
  st.moved !== undefined && OF_THE_CLUB.includes(sc.from as Role) && (GOODBYES.has(sc.id) || sc.if.some((c) => "after" in c && (st.seen[c.after]?.at ?? Infinity) <= st.moved!));

export function holds(c: Cond, s: StorySave, now: StoryNow): boolean {
  const st = s.story;
  const facts = s.facts as Filed[];
  const recent = (f: Filed, within?: number) => within === undefined || st.step - (f.at ?? 0) <= within;
  if ("any" in c) return c.any.some((x) => holds(x, s, now));
  if ("fact" in c) {
    const f = latest(facts, c.fact);
    if (!f || !recent(f, c.within)) return false;
    if (c.is !== undefined && f.v !== c.is) return false;
    return c.gte === undefined && c.lte === undefined ? true : typeof f.v === "number" && between(f.v, c);
  }
  if ("noFact" in c) {
    const f = latest(facts, c.noFact);
    return !f || !recent(f, c.within);
  }
  if ("count" in c) return between(facts.filter((f) => f.k === c.count && (!c.season || f.s === now.season)).length, c);
  if ("last" in c) {
    const l = now.last;
    if (!l) return false;
    const v = c.last === "grade" ? l.grade : c.last === "won" ? (l.won ? 1 : 0) : c.last === "margin" ? l.score[0] - l.score[1] : l.stats[c.last];
    return v !== undefined && between(v, c);
  }
  if ("flag" in c) return c.is === undefined ? !!st.flags[c.flag] : st.flags[c.flag] === c.is;
  if ("noFlag" in c) return !st.flags[c.noFlag];
  if ("rel" in c) return between(relOf(st, c.rel), c);
  if ("persona" in c) return between(s.player.persona[c.persona], c);
  if ("me" in c) return between(c.me === "age" ? s.player.age : c.me === "wear" ? s.player.wear : c.me === "ovr" ? now.ovr : st.followers, c);
  if ("pos" in c) return c.pos.includes(s.player.pos);
  if ("origin" in c) return c.origin.includes(s.player.origin);
  if ("label" in c) return now.labels.includes(c.label);
  const seen = st.seen[c.after];
  return !!seen && st.step - seen.at >= (c.gap ?? 1) && (c.choice === undefined || seen.pick === c.choice);
}

// ---------------------------------------------------------------- words

/**
 * The tokens a line may use:
 *   {first} {last} {name} {nick} {num} {town} {team} {season} {opp} {score} {ovr}
 *   any role: {coach} {rival} {friend}… and {rival.first} / {coach.last} for part of a name
 *   {v:fact}  the latest value of a fact ("{v:commit}" → his school)
 *   {t:fact}  the latest fact's own sentence
 *   {s:stat}  a stat from his last game ("{s:pts}"), and {s:grade}
 */
export function fill(text: string, s: StorySave, now: StoryNow): string | null {
  return apartFrom(s.player, (me) => filled(text, me === s.player ? s : { ...s, player: { ...s.player, ...me } }, now));
}
function filled(text: string, s: StorySave, now: StoryNow): string | null {
  const cast = castOf(s.story, now);
  const p = s.player;
  let ok = true;
  const out = text.replace(/\{([^}]+)\}/g, (_, k: string) => {
    let v: string | number | undefined;
    // (Football files a school by its letters: he texts about Fresno State, not "FRES".)
    if (k === "v:offer" || k === "v:commit") {
      const f = latest(s.facts as Filed[], k.slice(2));
      v = /^(?:Signed with )?(.+?)(?: offered.*)?$/.exec(f?.t ?? "")?.[1] ?? f?.v;
    } else if (k.startsWith("v:")) v = latest(s.facts as Filed[], k.slice(2))?.v;
    else if (k.startsWith("t:")) v = latest(s.facts as Filed[], k.slice(2))?.t;
    else if (k.startsWith("s:")) v = k === "s:grade" ? now.last?.grade : now.last?.stats[k.slice(2)];
    else if (k === "first") v = p.first;
    else if (k === "last") v = p.last;
    else if (k === "name") v = `${p.first} ${p.last}`;
    else if (k === "nick") v = p.nick || p.first;
    else if (k === "num") v = p.num;
    else if (k === "town") v = p.town;
    else if (k === "team") v = now.team?.name;
    else if (k === "season") v = now.season;
    else if (k === "ovr") v = now.ovr;
    else if (k === "opp") v = now.last?.opp;
    // (Nobody says "the Dallas Cowboys": it is "the Cowboys". A school is just its name. The new look only: the old one reads as it did.)
    else if (k === "theopp" || k === "oppnick") {
      const pro = !!now.last?.opp && now.stage === "pro" && arcadeOn();
      // (A side's own name is its last word; one has two.)
      v = !pro ? now.last?.opp : `${k === "theopp" ? "the " : ""}${now.last!.opp.endsWith("Trail Blazers") ? "Trail Blazers" : now.last!.opp.split(" ").at(-1)}`;
    }
    else if (k === "score") v = now.last ? `${Math.max(...now.last.score)}-${Math.min(...now.last.score)}` : undefined;
    else {
      const [role, part] = k.split(".") as [Role, string | undefined];
      const n = cast[role];
      v = !n ? undefined : part === "first" ? n.split(" ")[0] : part === "last" ? n.split(" ").slice(1).join(" ") || n : n;
    }
    if (v === undefined || v === "") ok = false;
    return String(v ?? "");
  });
  return ok ? out : null;
}

function play(sc: Scene, s: StorySave, now: StoryNow): Played | null {
  const cast = castOf(s.story, now);
  const nameOf = (v: Voice) => (v === "me" ? s.player.first : v === "anon" || v === "narrator" ? "" : theirs(cast[v] ?? "", s.player));
  let bad = false;
  const say = (b: Beat) => {
    const t = fill(b.t, s, now);
    if (t === null) bad = true;
    return { who: b.who, name: nameOf(b.who), t: t ?? "" };
  };
  const title = sc.title === undefined ? undefined : fill(sc.title, s, now);
  // A feed scene can hold a whole pool of posts: three come up, different ones each time.
  const said = sc.kind === "feed" && sc.beats.length > 4 ? makeRng(mixSeed(s.seed, `${sc.id}${s.story.step}`)).shuffle(sc.beats).filter((b) => fill(b.t, s, now) !== null).slice(0, 3) : sc.beats;
  const beats = said.map(say);
  const choices = sc.choices
    ?.filter((c) => (c.if ?? []).every((x) => holds(x, s, now)))
    .map((c) => {
      const t = say({ who: "me", t: c.t }).t;
      return { id: c.id, t, ...(ACTS.has(c.t) && t ? { act: told(c.t, t) } : {}), ...(c.then ? { then: c.then.map(say) } : {}) };
    });
  if (bad || title === null || (sc.choices && !choices?.length)) return null;
  return { id: sc.id, kind: sc.kind, from: sc.from, name: nameOf(sc.from), ...(sc.place ? { place: sc.place } : {}), ...(title ? { title } : {}), at: s.story.step, when: now.when, beats, ...(choices?.length ? { choices } : {}) };
}

// ---------------------------------------------------------------- picking

/** Can this scene play now? */
export function eligible(sc: Scene, s: StorySave, now: StoryNow): boolean {
  if (sc.sport && sc.sport !== s.sport) return false;
  if (!sc.stage.includes(now.stage)) return false;
  const seen = s.story.seen[sc.id];
  if (seen && (sc.again === undefined || s.story.step - seen.at < sc.again)) return false;
  return !leftBehind(sc, s.story) && sc.if.every((c) => holds(c, s, now));
}

/** Belongs to what has just happened: tomorrow it would be too late for it. */
const timely = (c: Cond): boolean => ("any" in c ? c.any.some(timely) : "last" in c || ("fact" in c && c.within !== undefined));

/**
 * One at a time (arcade): after a step at most one of them speaks, and the others wait for the days after. First what belongs to tonight, the
 * main line before the rest; then the main line that can wait. While something is unread only the main line joins it, up to two.
 */
function oneOf(all: Scene[], here: StorySave, now: StoryNow, roll: number): Scene[] {
  const taken = new Set(all.flatMap((x) => (x.insteadOf ? [x.insteadOf] : [])));
  const can = all.filter((x) => !taken.has(x.id) && !(x.insteadOf && here.story.seen[x.insteadOf]) && eligible(x, here, now));
  const rank = (x: Scene) => x.rank ?? 1, soon = (x: Scene) => x.if.some(timely);
  const worth = (x: Scene) => (rank(x) === 3 ? (soon(x) ? 5 : 3) : rank(x) === 2 ? (soon(x) ? 4 : 2) : 1);
  const unread = here.story.queue.length;
  if (unread > 1) return [];
  return can.filter((x) => (unread || here.storyMode === "light" ? rank(x) > (unread ? 2 : 1) : rank(x) > 1 || roll < 0.6)).sort((a, b) => worth(b) - worth(a) || b.if.length - a.if.length);
}

/**
 * After a step: which scenes reach him. Full shows up to three (main line first, then what belongs right now, then one
 * ordinary one about every other step); Light only the main line and rank 2, one at a time; Off none.
 * Returns a new story state with them queued; the caller applies nothing until each is answered.
 * `room`: how many the new story (tale/engine.ts) leaves for these; the main line gets through either way.
 */
export function advance(all: Scene[], s: StorySave, now: StoryNow, one = false, room = 3): StoryState {
  const st: StoryState = { ...s.story, step: s.story.step + 1, seen: { ...s.story.seen }, queue: [...s.story.queue] };
  if (s.storyMode === "off") return st;
  const here: StorySave = { ...s, story: st };
  const rng = makeRng(mixSeed(s.seed, `story${st.step}`));
  const can = one ? [] : all.filter((x) => !x.insteadOf && eligible(x, here, now));
  const by = (r: number) => rng.shuffle(can.filter((x) => (x.rank ?? 1) === r));
  // Conditions make a scene specific: the more it asks for, the more it's about this career and not anybody's.
  const pointed = (xs: Scene[]) => xs.sort((a, b) => b.if.length - a.if.length);
  const order = one ? oneOf(all, here, now, rng.next()) : s.storyMode === "light" ? [...by(3), ...by(2)] : [...by(3), ...pointed(by(2)), ...(rng.next() < 0.6 ? pointed(by(1)).slice(0, 4) : [])];
  const max = one || s.storyMode === "light" ? 1 : 3;
  const threads = new Set<string>();
  let n = 0;
  let plain = 0;
  for (const sc of order) {
    if (n >= max) break;
    if (n >= room && ((sc.rank ?? 1) < 3 || n)) continue;
    // One message per person at a time, and only one ordinary scene.
    if (threads.has(sc.from) || ((sc.rank ?? 1) === 1 && plain)) continue;
    const p = play(sc, here, now);
    if (!p) continue;
    threads.add(sc.from);
    if ((sc.rank ?? 1) === 1) plain++;
    st.queue.push(p);
    st.seen[sc.id] = { at: st.step };
    if (sc.insteadOf) st.seen[sc.insteadOf] = { at: st.step };
    n++;
  }
  return st;
}

export interface Answered {
  story: StoryState;
  /** What the core applies to the player and files. */
  effects: Effect[];
  facts: Fact[];
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** He has read a scene (and picked an answer, if it had one). Relationships and flags are settled here; the rest goes back to the core. */
export function answer(all: Scene[], story: StoryState, id: string, pick?: string): Answered {
  const i = story.queue.findIndex((q) => q.id === id);
  const q = story.queue[i];
  if (!q) return { story, effects: [], facts: [] };
  const sc = all.find((x) => x.id === id);
  const effects = [...(sc?.do ?? []), ...(sc?.choices?.find((c) => c.id === pick)?.do ?? [])];
  const st: StoryState = {
    ...story,
    queue: story.queue.filter((_, j) => j !== i),
    log: [...story.log, { ...q, read: true, ...(pick ? { pick } : {}) }].slice(-160),
    seen: { ...story.seen, [id]: { at: story.seen[id]?.at ?? story.step, ...(pick ? { pick } : {}) } },
    rel: { ...story.rel },
    flags: { ...story.flags },
  };
  const facts: Fact[] = [];
  for (const e of effects) {
    if ("rel" in e) st.rel[e.rel] = clamp((st.rel[e.rel] ?? 0) + e.by, -100, 100);
    else if ("flag" in e) st.flags[e.flag] = e.is;
    else if ("followers" in e) st.followers = Math.max(50, Math.round(st.followers * (1 + e.followers / 100)));
    else if ("fact" in e) facts.push(e.fact);
  }
  return { story: st, effects, facts };
}
