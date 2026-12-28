/**
 * Career · Football, the new story: the doors from a scene into the career (`TalePack.world`). Each takes a save and gives back the changed one.
 * A door that has nothing to do gives the save back as it was, so a late or a repeated answer can't break anything. Pure.
 *
 * arcade           this career was made with the arcade look
 * last             he has said it: this season is his last
 * agent.signed     the story's agent takes the name of the one he signed with
 * begin            the friend and the fast sophomore are on the team (safe to call twice; scene 1 calls it as well)
 * friend.bond n    the teammate the world follows moves with the story's closeness (one point = ten)
 * friend.star      half a star
 * saturday         a big school asks for Saturday · saturday.stay it is done with him · saturday.go he visits it
 * friend.sit n     the friend sits the next high school game: 0 = all of it, 1 = he gets the first series
 * friend.road r    signing day: came, bags (came without a scholarship), away, stopped (answering), left (football)
 * friend.done t    he has stopped playing, with the line for his page
 * friend.note t    a line for his page
 * tull.leaves      the rival goes to a school where he starts
 * tull.award t     an honor of his that year, for his page
 * tull.team        the rival signs with the club that has just let the player go
 */
import type { CareerSave, Fact } from "../../contract";
import { doVisit } from "../world/hs";
import { friendSchool, seatGuys } from "../world/guys";
import { castName } from "../world/run";
import { signMe } from "../world/pro";
import { school, schoolsIn } from "../world/schools";
import type { NflWorld } from "../world/state";
import { clamp, madeUpName, rngFor } from "../world/util";
import { beginTale } from "../world/world";
import { FRIEND, friendIn, rivalIn, type Road } from "./friend";
import { namesFor } from "./names";

const worldOf = (s: CareerSave) => s.world as NflWorld;
/** Old scenes that would tell again what the rookie season tells, or tell it weeks late: marked as already had. */
const HAD = ["nfl.pro.draft-slide", "nfl.pro.the-call", "nfl.pro.playoff-exit", "nfl.pro.draft-day-three", "all.pro.drafted-first", "all.pro.drafted-late", "all.pro.undrafted", "nfl.pro.undrafted", "all.predraft.agent-first", "all.predraft.interview-worst", "all.predraft.night-before", "nfl.predraft.agent-pick", "nfl.predraft.interview-room", "nfl.predraft.interview-odd", "nfl.predraft.workout", "nfl.predraft.combine-bad"];
type Say = string | number | boolean | undefined;

export function door(s: CareerSave, name: string, value?: Say): CareerSave {
  if (name === "begin") return begin(s);
  if (!worldOf(s).tale) return s;
  if (name === "agent.signed") return signedWith(s);
  const w = structuredClone(worldOf(s));
  const facts: Fact[] = [];
  if (!open(w, s, name, value, facts)) return s;
  if (name === "arcade") return { ...s, world: w, story: { ...s.story, seen: { ...s.story.seen, ...Object.fromEntries(HAD.map((id) => [id, { at: 0 }])) } } };
  return { ...s, world: w, ...(facts.length ? { facts: [...s.facts, ...facts.map((f) => ({ ...f, s: w.year, at: s.story.step }))] } : {}) };
}

/** He signed with somebody else than the one in the booth (call.ts): from here on "the agent" is the one he signed with. */
function signedWith(s: CareerSave): CareerSave {
  const id = worldOf(s).pre?.agent, p = s.tale?.people["agent"];
  if (!id || !s.tale || !p) return s;
  return { ...s, tale: { ...s.tale, people: { ...s.tale.people, agent: { ...p, name: castName(worldOf(s).seed, "agent", id) } } } };
}

function begin(s: CareerSave): CareerSave {
  const w = worldOf(s);
  if (w.tale || w.stage !== "hs") return s;
  const names = namesFor(s.seed, s.player.last);
  const world = beginTale(w, s.player, names);
  // The story's own cast calls the two of them by the same names.
  return world.tale ? { ...s, world, story: { ...s.story, cast: { ...s.story.cast, friend: names.name, rival: names.rival.name } } } : s;
}

/** Changes `w`; false = nothing to do. */
function open(w: NflWorld, s: CareerSave, name: string, value: Say, facts: Fact[]): boolean {
  const t = w.tale!, f = friendIn(w), r = rivalIn(w), hs = w.stage === "hs" ? w.hs : undefined;
  const say = (g: NonNullable<typeof f>, x: string) => void g.log.push({ season: w.year, t: x });
  switch (name) {
    case "arcade":
      t.arcade = true;
      t.mended = true;
      return true;
    case "last":
      // (Said once, for good. Between two seasons it is the one to come.)
      if (t.bye || w.stage !== "pro" || !w.pro) return false;
      t.bye = { y: w.pro.league.season + (w.pro.phase === "decide" ? 1 : 0) };
      return true;
    case "friend.bond":
      if (!f) return false;
      f.bond = clamp(f.bond + Number(value ?? 0) * 10, 0, 100);
      return true;
    case "friend.star":
      if (!f || f.at.stage !== "hs") return false;
      f.stars = Math.min(5, (f.stars ?? 2) + 0.5);
      return true;
    case "saturday": {
      if (!hs || t.sat) return false;
      const ab = saturdaySchool(w);
      if (!ab) return false;
      t.sat = ab;
      return true;
    }
    case "saturday.stay": {
      if (!hs || !t.sat || hs.signed || hs.visits.includes(t.sat)) return false;
      const ab = t.sat;
      (t.done ??= []).push(ab);
      hs.interest[ab] = 0;
      hs.offers = hs.offers.filter((x) => x !== ab);
      if (hs.top3) hs.top3 = hs.top3.filter((x) => x !== ab);
      delete hs.promise[ab];
      return true;
    }
    case "saturday.go":
      if (!hs || !t.sat || hs.signed || hs.visits.includes(t.sat)) return false;
      doVisit(w, hs, s.player, t.sat, facts);
      return true;
    case "friend.sit": {
      const g = hs?.run.games.find((x) => !x.res);
      // (Only the fourth game: an answer that comes later than that comes too late.)
      if (!g || hs!.run.games.indexOf(g) !== (w.short ? 1 : 3)) return false;
      t.sit = { g: g.id, series: Number(value ?? 0) };
      return true;
    }
    case "friend.road": {
      if (!f || t.road) return false;
      const road = value as Road;
      t.road = road;
      const mine = hs?.signed ?? w.col?.ab ?? "";
      f.asked = true;
      if (road === "left") {
        f.done = true;
        f.at = { ...f.at, with: false };
        say(f, "Stopped playing after high school");
      } else if (road === "came" || road === "bags") {
        say(f, road === "came" ? `Committed to ${school(mine).name} to keep playing with you` : `Came to ${school(mine).name} with you, without a scholarship`);
        f.bound = mine;
        // (Answered after he had already gone somewhere else: he turns up all the same.)
        if (w.col && f.at.stage === "college" && f.at.ab !== mine) {
          f.at = { stage: "college", team: school(mine).name, ab: mine, with: true };
          seatGuys(w, s.player, w.col);
        }
      } else f.bound = friendSchool(w, f, mine);
      return true;
    }
    case "friend.done":
      if (!f || (f.done && !value)) return false;
      if (!f.done && f.at.with && w.col) {
        w.col.roster = w.col.roster.filter((x) => x.id !== FRIEND);
        w.col.depth = w.col.depth.filter((id) => id !== FRIEND);
      }
      f.done = true;
      f.at = { ...f.at, with: false };
      if (value) say(f, String(value));
      return true;
    case "friend.note":
      if (!f) return false;
      say(f, String(value));
      return true;
    case "tull.leaves": {
      const col = w.col;
      if (!r || !col || t.rivalGone || w.stage !== "college" || !r.at.with) return false;
      const ab = rivalSchool(w);
      const man = col.roster.find((x) => x.id === r.src);
      // Somebody else is at the player's spot now, under his own name.
      if (man) man.n = madeUpName(rngFor(w.seed, "tale-next-man", col.run.year));
      r.src = r.id;
      r.at = { stage: "college", team: school(ab).name, ab, with: false };
      say(r, `Transferred to ${school(ab).name}`);
      t.rivalGone = true;
      return true;
    }
    case "tull.award":
      if (!r) return false;
      say(r, String(value));
      return true;
    case "tull.team": {
      const league = w.pro?.league;
      const him = league?.players.find((x) => x.id === r?.id);
      const to = league?.teams.findIndex((x) => x.ab === t.club) ?? -1;
      if (!league || !r || !him || to < 0 || him.t === to) return false;
      signMe(league, him, to, 2, 1200);
      r.at = { stage: "pro", team: league.teams[to]!.n, ab: league.teams[to]!.ab, with: false };
      say(r, `Signed with the ${league.teams[to]!.n} the week you left`);
      return true;
    }
    default:
      return false;
  }
}

/** The school that wants him on Saturday: the best one that has offered, or the keenest one if nobody has. */
export function saturdaySchool(w: NflWorld): string | undefined {
  const hs = w.hs;
  if (!hs) return undefined;
  if (w.tale?.sat) return w.tale.sat;
  return hs.offers.find((ab) => !hs.visits.includes(ab)) ?? Object.entries(hs.interest).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
}
/** Where the rival goes to start: a program a step below the one they shared. */
export function rivalSchool(w: NflWorld): string {
  const mine = w.col?.ab ?? "";
  const lvl = school(mine).p - 8;
  return [...schoolsIn(w.year + 1)].filter((x) => x.ab !== mine).sort((a, b) => Math.abs(a.p - lvl) - Math.abs(b.p - lvl) || a.ab.localeCompare(b.ab))[Math.floor(rngFor(w.seed, "tale-rival-school").next() * 4)]?.ab ?? mine;
}
