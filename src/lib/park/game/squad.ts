/**
 * Park · who the person is, and the two who play with him.
 *
 * He can be one of his own basketball career players, as he is in the game underneath: his ratings, his build, his badges,
 * his moves and takeover, his face and number. Or a stand-in, if he has none. The two teammates are the computer's and are
 * fitted to him: the two kinds of player he isn't, and about as good as he is, so a squad is never carried and never dragged.
 *
 * READING ONLY. Nothing here writes to a career save, and nothing that happens in the park goes back into one.
 */
import type { CareerPlayer, CareerSport } from "@/lib/career/contract";
import { toGame } from "@/lib/career/nba/engine/player";
import { listCareers, loadCareer } from "@/lib/career/store";
import { overallOf } from "@/lib/rebuild/nba/ratings";
import type { NAttrs } from "@/lib/rebuild/nba/types";
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import { man, type Kind } from "./teams";
import { standIn } from "@/lib/park/stand-in";

/** One line of the list the Park page offers: a career player on this phone. */
export interface ParkPick {
  slot: number;
  name: string;
  num: string;
  pos: string;
  /** What he is rated today in his career (the park plays him as below). */
  ovr: number;
  team: string;
}

/**
 * How a career player comes to the park. "grown" (the default): at what he is built to become, his ceiling, so the build is
 * felt from the first day and a rookie isn't a spectator. "today": exactly as he is in his career right now.
 */
export type ParkAs = "grown" | "today";

/**
 * What the stand-in is rated, on the franchise's scale. The computer teams' men are about 85 there, so the squad is a little
 * less than the teams it plays: measured, that is where a good player wins about as often as he should (docs/park-game.md).
 * It is the squad's own number and nothing else: equal rules, no help for anybody.
 */
export const PARK_PAR = 81;
/** What a career's builds grow into, in the middle (86 to 91 for the starter builds), and how much of the distance from there is kept. */
export const GROWN = { mid: 88, keep: 0.4, most: 4 } as const;

/** A park player of one kind, with every rating moved by the same amount until he is rated `ovr`. */
function rated(id: string, n: string, j: number, kind: Kind, ovr: number): PPlayer {
  let p = man(id, n, j, kind);
  for (let by = 0, k = 0; k < 70 && parkOverall(p) !== ovr; k++) {
    by += parkOverall(p) < ovr ? 1 : -1;
    const base = man(id, n, j, kind);
    p = { ...base, a: Object.fromEntries(Object.entries(base.a).map(([a, v]) => [a, Math.max(30, Math.min(99, v + by))])) as NAttrs };
  }
  return p;
}

const kindOf = (p: PPlayer): Kind => (p.p === "PG" || p.p === "SG" ? "guard" : p.p === "SF" ? "wing" : "big");

/** A career player as he plays in the park. A copy: the career's own object is not touched. */
export function parkYou(p: CareerPlayer, as: ParkAs = "grown"): PPlayer {
  // (His career's own gear stays in his career: the clothes in the park are the park's, put on from the side by his id.)
  const make = (by: number) => {
    const from = as === "grown" ? p.ceil : p.now;
    const now = Object.fromEntries(Object.entries(from).map(([k, v]) => [k, typeof v === "number" ? Math.max(25, Math.min(99, v + by)) : v])) as typeof p.now;
    return toGame({ ...p, gear: {}, now });
  };
  const full = make(0);
  if (as === "today") return full;
  // Grown up, and then brought to the park's level with the shape of his build kept: every rating moves by the same amount, so a
  // shooter is still the shooter of the three and a big man still the big man. What a great build has over an ordinary one is
  // small here, and it is still there.
  const want = Math.round(PARK_PAR + Math.max(-GROWN.most, Math.min(GROWN.most, (parkOverall(full) - GROWN.mid) * GROWN.keep)));
  let best = full;
  for (let by = 0, k = 0; k < 60 && parkOverall(best) !== want; k++) {
    by += parkOverall(best) < want ? 1 : -1;
    best = make(by);
  }
  return best;
}

/** How good he is on the scale the teams are built on (the franchise's overall for his position). */
export function parkOverall(p: PPlayer): number {
  return overallOf(p.a, p.p);
}

/**
 * The squad: him and two computer teammates. They are the two kinds he isn't (a guard gets a wing and a big man), and their
 * ratings follow his by half the distance from an ordinary park player (`PARK_PAR`), so a 93 has good teammates and not great ones,
 * and a 57 has teammates who don't play the game for him.
 */
export function parkSquad(you?: PPlayer | null): PPlayer[] {
  const me = you ?? rated("you", "You", Number(standIn.num) || 0, "guard", PARK_PAR);
  const want = Math.round(PARK_PAR + (parkOverall(me) - PARK_PAR) * 0.5);
  const others = (["guard", "wing", "big"] as const).filter((k) => k !== kindOf(me));
  const NAMES: Record<Kind, [string, number]> = { guard: ["Dash", 5], wing: ["Tee", 7], big: ["Moose", 44] };
  return [me, ...others.map((k, i) => rated(`mate${i + 1}`, NAMES[k][0], NAMES[k][1], k, want))];
}

/** The career players on this phone (basketball's, or football's for the Lot), for the page's pick. (Reads the cards only.) */
export async function parkPicks(sport: CareerSport = "nba"): Promise<ParkPick[]> {
  const cards = await listCareers(sport);
  return cards.flatMap((c) => (c ? [{ slot: c.slot, name: c.name, num: c.num, pos: c.pos, ovr: c.ovr, team: c.team }] : []));
}

/** The squad for one pick: `slot` a career player on this phone, or null for the stand-in. Never writes anything. */
export async function parkSquadFor(slot: number | null, as: ParkAs = "grown"): Promise<PPlayer[]> {
  const save = slot === null ? null : await loadCareer("nba", slot);
  return parkSquad(save ? parkYou(save.player, as) : null);
}

/** The Old Gym's other five: how far their ratings are moved (`lift`), and how much that differs from game to game (`vary` a step, five steps). */
export const GYM = { lift: 5, vary: 1 } as const;

/** The gym's own men who get put on his team, two at a time. (Names only: they play as the park's stand-in teammates do.) */
const GYM_MEN: readonly (readonly [string, string])[] = [["Tee", "Moose"], ["Dez", "Big Lou"], ["Smitty", "Sal"], ["Kip", "Truck"]];

/**
 * Winner stays. `wins` is how many in a row his five have won (shown on the page), `side` which team he has been put on and
 * `game` which five come up next. Kept by the page between games; a new visit starts with `gymRun(seed)`.
 */
export interface GymRun {
  wins: number;
  side: number;
  game: number;
}
export const gymRun = (seed: number): GymRun => ({ wins: 0, side: seed, game: seed });
/** After the last basket: win and his five stay on while the next five come up; lose and he sits, and is put on another team. */
export const gymAfter = (run: GymRun, won: boolean): GymRun => (won ? { wins: run.wins + 1, side: run.side, game: run.game + 1 } : { wins: 0, side: run.side + 1, game: run.game + 1 });
/** The two sides of the next game of a run. */
export const gymGame = (you: PPlayer | null | undefined, beaten: readonly string[], run: GymRun, teams: readonly { id: string; players: PPlayer[] }[], fresh = false) => gymSides(you, beaten, run.game, teams, run.side, fresh);

/**
 * The Old Gym: pickup, five on five. He is put on a team: himself, two men he knows (one from each of the first two park
 * teams he has beaten; before he has beaten anybody, from the first two teams), and two of the gym's own. The other five
 * are men from the park teams he hasn't had on his side, a different five by the seed. Everybody lines up small to big, so
 * each guards a man his own size.
 */
const DREW = ["sunday", "rattlers", "deep", "hands", "light", "screen", "watch", "regulars"];
export function gymSides(you: PPlayer | null | undefined, beatenIn: readonly string[], seed: number, teamsIn: readonly { id: string; players: PPlayer[] }[], side = seed, fresh = false): { squad: PPlayer[]; them: PPlayer[] } {
  // (Who plays with whom is drawn from the teams in the order they always had here, whatever their order on the page: a run cut off goes on with the same men.)
  const place = (id: string) => DREW.indexOf(id) + 1 || 99;
  const teams = [...teamsIn].sort((a, b) => place(a.id) - place(b.id)), beaten = [...beatenIn].sort((a, b) => place(a) - place(b));
  const me = you ?? rated("you", "You", 1, "guard", PARK_PAR);
  // (`side` says which team he has been put on: the same number, the same four with him. `seed` says which five come up.
  // The more park teams he has beaten, the more men there are to be put with: two of them, a different two by `side`.)
  const won = beaten.filter((id, k, all) => teams.some((t) => t.id === id) && all.indexOf(id) === k);
  const turned = won.map((_, k) => won[(k + Math.abs(side)) % won.length]!);
  const known = [...turned, ...teams.map((t) => t.id)].filter((id, k, all) => all.indexOf(id) === k).slice(0, 2);
  const pick = (id: string, k: number) => teams.find((t) => t.id === id)!.players[k % 3]!;
  const kinds = (["guard", "wing", "big"] as const).filter((k) => k !== kindOf(me));
  const own = GYM_MEN[Math.abs(side) % GYM_MEN.length]!;
  const mates = [pick(known[0]!, side), pick(known[1]!, side + 1), rated("mate1", own[0], 7, kinds[0]!, PARK_PAR), rated("mate2", own[1], 44, kinds[1]!, PARK_PAR)];
  const rest = teams.filter((t) => !known.includes(t.id));
  // `fresh` (the new look, one phone): five at a time down one list of everybody else, so nobody who has just played is in the next five and every
  // man comes as often as any other. Without it, the draw as it was (some came up ten times as often, and two of five stayed on).
  const at = (j: number) => rest[j % rest.length]!.players[(j + Math.floor(j / rest.length)) % 3]!;
  const them = Array.from({ length: 5 }, (_, k) => (fresh ? at((Math.abs(seed) * 5 + k) % (rest.length * 3)) : rest[(seed + k * 2) % rest.length]!.players[(seed + k) % 3]!)).filter((p, k, all) => all.findIndex((q) => q.id === p.id) === k);
  for (let k = 0; them.length < 5 && k < 30; k++) {
    const p = rest[k % rest.length]!.players[Math.floor(k / rest.length) % 3]!;
    if (!them.some((q) => q.id === p.id)) them.push(p);
  }
  const bySize = (a: PPlayer, b: PPlayer) => a.ht - b.ht;
  // How good the other five are today: every rating of all five moved by the same amount, a different amount by the seed, so
  // one day's five are a handful and the next day's are not. Fixed before the game, never changed by the score.
  const by = GYM.lift + ((((seed % 5) + 5) % 5) - 2) * GYM.vary;
  const lifted = (q: PPlayer): PPlayer => ({ ...q, a: Object.fromEntries(Object.entries(q.a).map(([a, v]) => [a, Math.max(30, Math.min(99, v + by))])) as NAttrs });
  return { squad: [me, ...mates].sort(bySize), them: them.map(lifted).sort(bySize) };
}
