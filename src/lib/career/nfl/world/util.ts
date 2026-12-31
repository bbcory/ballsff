/** Career · Football world — small shared helpers. Pure. */
import { pickName } from "@/lib/names/famous";
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";

export { makeRng, mixSeed, type Rng };

export const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
export const round1 = (x: number) => Math.round(x * 10) / 10;
export const rngFor = (seed: number, ...keys: (string | number)[]): Rng => makeRng(keys.reduce<number>((s, k) => mixSeed(s, k), seed >>> 0));

/** First name pool for made-up players and people. Common names only; a famous pairing is moved on (lib/names/famous). */
export const FIRST = `Aaron Adrian Aiden Alex Andre Andrew Anthony Austin Bennett Blake Brady Brandon Brayden Brennan Brooks Bryce Caleb Calvin Camden Carter Chase Christian Cole Colby Connor Cooper Corey Dalton Damon Daniel Darius Davis Deacon Derrick Devin Dominic Drew Dylan Easton Eli Elijah Emmett Ethan Evan Gabe Garrett Grant Grayson Hayden Holden Hunter Isaac Isaiah Jace Jackson Jalen Jamal Jared Jason Javon Jaylen Jeremiah Jordan Josiah Julian Justin Kaden Kai Keegan Keith Kendall Kevin Kobe Lamar Landon Lane Levi Logan Lucas Malcolm Marcus Mason Micah Miles Nate Nolan Omar Owen Parker Preston Quinn Reed Reggie Riley Roman Ryan Sawyer Seth Shane Silas Terrell Theo Trent Tristan Troy Tyler Tyrese Vince Wade Wesley Xavier Zach Zane`.split(" ");

export const LAST = `Abbott Acosta Alston Archer Avery Baird Banks Barlow Barnett Baxter Beasley Bishop Blair Booker Bowen Boyd Bradford Bramlett Briggs Brock Bryant Burke Calloway Cannon Carver Chandler Chapman Coleman Collier Conley Crane Crawford Cross Dawson Deacon Dixon Dorsey Drake Dunbar Easley Ellison Emerson Farley Fenwick Fleming Fowler Frazier Gaines Garner Gibbs Goodwin Graves Hadley Hale Hampton Harlan Hatcher Hawkins Hayes Holloway Hopper Horne Huff Ingram Jarrett Jennings Kemp Kirkland Knox Lambert Langley Lawson Lindell Lowery Maddox Mallory Marsh Mathis McBride McCall Mercer Merritt Monroe Morrow Nash Newsome Norris Oakley Odom Osborne Pace Painter Parrish Payne Pickett Porter Prescott Pruitt Quarles Ramsey Ransom Redd Rhodes Rowland Sampson Sanders Sawyer Sellers Sharpe Shelton Slater Spencer Stafford Steele Strickland Sutton Tate Thornton Tillman Truitt Underwood Vance Vaughn Waller Walton Ware Whitfield Wilder Winslow Womack Yancey York`.split(" ");

export function madeUpName(rng: Rng): string {
  return pickName(rng, FIRST, LAST);
}

/** A person of the story, by role: the same career has the same name. (Here, and the agents, so a screen that only names somebody loads this file and not the whole league.) */
export function castName(seed: number, role: string, salt = ""): string {
  return madeUpName(rngFor(seed, "cast", role, salt));
}

export const AGENTS = [
  { id: "deal", name: "The dealmaker", note: "Gets the most out of every contract." },
  { id: "brand", name: "The marketer", note: "Sponsors and followers come faster." },
  { id: "steady", name: "The straight shooter", note: "Keeps teams honest about you: interviews count a little more." },
];

/** Plain ordinal: 1st, 2nd, 23rd. */
export function ord(n: number): string {
  const s = n % 100;
  if (s >= 11 && s <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`.replace(/(\d)(th|st|nd|rd)$/, (m, d, suf) => (Number(d) > 3 ? `${d}th` : m));
}
