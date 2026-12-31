/**
 * Career · Basketball world — everyone made up: teammates and opponents in high school and college, coaches, agents.
 * A roster is kept as short rows (name, spot, rating, class); the full skills are rebuilt from the row whenever a game
 * needs them, always the same way, so a whole college season costs almost nothing to save.
 */
import { pickName } from "@/lib/names/famous";
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import { genPlayer } from "@/lib/rebuild/nba/gen";
import { toPlayer, type PPlayer } from "@/lib/rebuild/nba/play/sim";
import { clamp, NPOS, type NPos } from "@/lib/rebuild/nba/types";
import { SCHOOLS } from "./schools";

const FIRST = "Aaron Adrian Amari Andre Anthony Antoine Ashton Austin Avery Bennett Blake Brandon Braylen Bryce Byron Caden Caleb Calvin Cameron Carter Cedric Chance Chase Clayton Cole Colin Corey Dalton Damian Dante Darius Darnell Davion Demetrius Derrick Desmond Devin Dominic Donovan Drew Elias Elijah Emmett Ethan Evan Fabian Felix Garrett Gavin Grant Griffin Hakeem Harrison Hudson Ibrahim Isaac Isaiah Jabari Jace Jackson Jalen Jamir Jared Javon Jaxon Jeremiah Jermaine Joel Jonah Jordan Josiah Julian Kareem Keegan Kellan Kendrick Khalil Kian Kobe Kyle Lamar Landon Langston Leon Levi Liam Logan Lucas Malachi Malik Marcus Marques Mason Mateo Maurice Maxwell Micah Miles Mitchell Moses Nasir Nate Nathan Nico Noah Omar Orlando Owen Parker Patrick Perry Pierce Preston Quentin Quincy Rashad Reggie Reid Rhys Roman Ronan Rowan Samir Sean Seth Shane Silas Simon Solomon Spencer Stefan Sterling Tariq Terrance Theo Tobias Travis Trent Trey Tristan Tyrese Tyson Victor Vincent Wesley Weston Xavier Zachary Zaire Zion".split(" ");
const LAST = "Abernathy Addison Alston Ambrose Applewhite Ashford Atwater Bagley Baines Bannister Barlow Beasley Beckford Bellamy Benning Birdsong Blackwell Blakemore Bledsoe Bolden Boykin Bramlett Braswell Brinson Broadnax Brockman Burrell Bynum Caldwell Callahan Cantrell Carmichael Carver Chatman Cheatham Childress Claiborne Clemons Coleman Conley Copeland Cordova Covington Crenshaw Crowder Culpepper Dandridge Darden Daughtry Deveraux Dillard Dixon Donahue Drayton Dukes Dunleavy Eastman Echols Edmonds Ellington Embry Epps Etheridge Fairley Farrow Faulkner Ferris Fontaine Foxworth Gaines Galloway Garnett Gatlin Gentry Gilmore Gladney Goodwin Grantham Grier Grissom Guidry Hairston Halloran Hammonds Hargrove Harkness Hathaway Hawthorne Haywood Hemphill Hendrix Hightower Hollis Holloway Huckaby Ingram Isley Jarrett Jennings Jessup Kendall Kimbrough Kinsey Knowles Lacey Lambert Langford Lattimore Leggett Lockhart Lofton Lovett Mabry Maddox Mallory Manning Marbury Marlowe Mathis Mayfield McAdoo McCray McDaniel McKinnon Meacham Merritt Middleton Millsap Minter Monroe Mosley Nettles Norwood Oakley Odom Okafor Osborne Overton Pettiford Pettway Pickett Pinckney Poindexter Prescott Pritchard Pruitt Purnell Quarles Ragland Rainey Ransom Ratliff Redmond Rhodes Ridley Rollins Rucker Ruffin Rutledge Sadler Satterfield Sanderlin Scruggs Seabrook Shelton Showalter Singletary Slaughter Spearman Stallworth Standifer Stovall Strickland Swann Tatum Teague Thaxton Thigpen Tillery Tolbert Townsend Treadwell Tremaine Underwood Upshaw Vickers Wadsworth Walton Warfield Washburn Weatherspoon Westbrook Wheatley Whitfield Whitlock Wilkerson Winslow Womack Woodard Wooten Yancey Yarbrough Younger".split(" ").filter((x) => !["Tatum", "Westbrook", "Garnett", "Marbury", "McAdoo", "Millsap", "Okafor", "Ingram", "Middleton", "McDaniel", "Teague", "Bledsoe"].includes(x));

/** Combinations that happen to be somebody real. The tests check the lists against every pro the app knows. */
const REAL = new Set(["Brandon Goodwin", "Brandon Jennings", "Darius Ratliff", "Derrick Coleman", "Jalen Pickett", "Jonah Bolden", "Jordan Goodwin", "Julian Washburn", "Lamar Odom", "Langston Galloway", "Malik Beasley", "Malik Hairston", "Marcus Bagley", "Marques Bolden", "Quentin Coleman", "Sean Singletary", "Theo Ratliff", "Vincent Yarbrough", "Trent Gilmore", "Marcus Monroe", "Jared Gaines", "Isaiah Swann", "Jalen Coleman", "Cedric Coleman", "Tyrese Hendrix", "Jaxon Coleman", "Malachi Ross"]);
export const isReal = (n: string) => REAL.has(n);
export function madeName(rng: Rng): string {
  let n = "";
  for (let i = 0; i < 5; i++) {
    n = pickName(rng, FIRST, LAST, isReal);
    if (!REAL.has(n)) break;
  }
  return n;
}
export const NAME_LISTS = { FIRST, LAST };

/** One man on a made-up roster. `yr`: 1 freshman to 4 senior (high school: 3 junior, 4 senior). */
export interface Mate {
  id: string;
  n: string;
  p: NPos;
  ovr: number;
  yr: number;
  ht: number;
  j: string;
}
export const YEAR = ["", "Fr.", "So.", "Jr.", "Sr."];
const HT: Record<NPos, [number, number]> = { PG: [73.6, 1.6], SG: [76, 1.4], SF: [78.2, 1.3], PF: [80, 1.3], C: [82.4, 1.4] };
const NUMS = ["0", "1", "2", "3", "4", "5", "10", "11", "12", "13", "14", "15", "20", "21", "22", "23", "24", "25", "30", "31", "32", "33", "34", "35", "40", "42", "44", "50"];

export function makeMate(rng: Rng, id: string, p: NPos, ovr: number, yr: number, taken: Set<string>, short = 0): Mate {
  const [m, s] = HT[p];
  let j = rng.pick(NUMS);
  for (let i = 0; i < 12 && taken.has(j); i++) j = rng.pick(NUMS);
  taken.add(j);
  return { id, n: madeName(rng), p, ovr: clamp(Math.round(ovr), 36, 84), yr, ht: Math.round(m - short + rng.normal() * s), j };
}

/** The full player behind a row. */
export function fullMate(seed: number, m: Mate): PPlayer {
  const g = genPlayer({ first: [], last: [], full: new Set(), cols: [] }, seed, { id: m.id, pos: m.p, ovr: m.ovr, pot: m.ovr, age: 17 + m.yr, season: 2027, name: m.n, ht: m.ht });
  return toPlayer({ ...g, j: m.j });
}

/** How far each man on a college roster sits below its best. */
const STEP = [0, -1.8, -3.2, -4.4, -5.6, -7.4, -9, -10.8, -12.8, -14.6, -16.5, -18.5];
/** The best player on a team of this standing. */
export const bestAt = (pr: number) => 54.5 + pr * 0.19;

/** A school's roster for a season, made up fresh but always the same for the same seed. */
export function schoolRoster(seed: number, school: number, season: number, pr = SCHOOLS[school]!.pr): Mate[] {
  const rng = makeRng(mixSeed(seed, `ros:${school}:${season}`));
  const top = bestAt(pr) + rng.normal() * 1.6;
  const spots = rng.shuffle([...NPOS, ...NPOS, rng.pick(NPOS), rng.pick(NPOS)]);
  // One starter at each spot before anyone doubles up.
  const first = rng.shuffle([...NPOS]);
  const order = [...first, ...spots.filter((_, i) => i < 7)];
  const taken = new Set<string>();
  return order.map((p, i) => {
    const ovr = top + STEP[i]! + rng.normal() * 1.4;
    const yr = i < 5 ? 1 + rng.int(4) : 1 + Math.min(3, Math.floor(rng.next() * rng.next() * 4.6));
    return makeMate(rng, `s${school}-${season}-${i}`, p, ovr, yr, taken);
  });
}

/** What a school is missing at a spot next season, 0 (stacked) to 1 (wide open): who's coming back there and how good he is. */
export function needAt(roster: Mate[], p: NPos): number {
  const i = NPOS.indexOf(p);
  const back = roster.filter((m) => m.yr < 4).map((m) => m.ovr - Math.abs(NPOS.indexOf(m.p) - i) * 4.5).sort((a, b) => b - a);
  const best = Math.max(...roster.map((m) => m.ovr));
  return clamp((best - (back[0] ?? 40)) / 16 + (best - (back[1] ?? 40)) / 40, 0, 1);
}

export interface Coach {
  n: string;
  /** How his teams play, and how hard he is to win over (0 patient … 1 hard). */
  style: "defense" | "tempo" | "motion" | "inside";
  hard: number;
  /** Seasons here, and seasons in a row below what the school expects. */
  yrs: number;
  bad: number;
}
export const STYLE_TEXT: Record<Coach["style"], string> = { defense: "He plays the men who guard.", tempo: "He wants to run.", motion: "Everybody moves, everybody passes.", inside: "The ball goes inside first." };
/** His head coach in the pros. The league's clubs are run by real men; the one who talks to him is made up, the same one for as long as that man has the job. */
export const proCoach = (seed: number, team: number, coach: { n: string; real?: 1 }) => (coach.real || /undefined/.test(coach.n) ? madeName(makeRng(mixSeed(seed, `cast:coach:${team}:${coach.n}`))) : coach.n);
export function makeCoach(rng: Rng): Coach {
  return { n: madeName(rng), style: rng.pick(["defense", "tempo", "motion", "inside"] as const), hard: rng.next(), yrs: rng.int(9), bad: rng.int(2) };
}
