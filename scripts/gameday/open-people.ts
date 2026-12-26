/**
 * Ten players who couldn't be more different, for living in the open builder (open-live.ts). `want` is moved first, by slider, in this order;
 * then the rest of his points go to the kind of player `role` names (two sides of his game). `two`: the sides his takeovers are picked from.
 */
export interface Person { sport: "nba" | "nfl"; pos: string; first: string; last: string; num: string; town: string; hand: "left" | "right"; ht: number; wt: number; want: Record<string, number>; role: string[]; two: string[]; /** Points stay unspent. */ leave?: true }
export const PEOPLE: Person[] = [
  { sport: "nba", pos: "PG", first: "Tiny", last: "Rocket", num: "0", town: "Akron", hand: "left", ht: 70, wt: 168, want: { vrt: 95, dnk: 90, spd: 90, acc: 88, lay: 84, hnd: 80 }, role: ["fin", "ply"], two: ["fin", "ply"] },
  { sport: "nba", pos: "C", first: "Bo", last: "Longball", num: "50", town: "Macon", hand: "right", ht: 85, wt: 255, want: { tp: 92, mid: 88, ft: 90, drb: 78, str: 75, idf: 70 }, role: ["sht", "reb"], two: ["sht", "reb"] },
  { sport: "nba", pos: "SG", first: "Dee", last: "Dimes", num: "07", town: "Gary", hand: "right", ht: 76, wt: 195, want: { pac: 93, vsn: 92, hnd: 90, swb: 86, spd: 80 }, role: ["ply"], two: ["ply", "sht"] },
  { sport: "nba", pos: "SF", first: "Lock", last: "Down", num: "99", town: "Tulsa", hand: "right", ht: 80, wt: 225, want: { pdf: 92, stl: 89, blk: 82, idf: 84, acc: 82, spd: 82, str: 78 }, role: ["def"], two: ["def", "reb"] },
  { sport: "nba", pos: "PF", first: "Half", last: "Finished-Fellow", num: "4", town: "Mobile", hand: "left", ht: 81, wt: 240, want: { cls: 70, orb: 66 }, role: [], two: [], leave: true },
  { sport: "nfl", pos: "QB", first: "Scram", last: "Bler", num: "1", town: "Akron", hand: "left", ht: 72, wt: 208, want: { spd: 92, acc: 90, elu: 86, tor: 88, ths: 78, agi: 86 }, role: ["run", "acc"], two: ["run", "acc"] },
  { sport: "nfl", pos: "RB", first: "Big", last: "Hammer", num: "44", town: "Macon", hand: "right", ht: 73, wt: 233, want: { pow: 94, str: 90, bsc: 90, vis: 82, spd: 78 }, role: ["power", "eyes"], two: ["power", "eyes"] },
  { sport: "nfl", pos: "WR", first: "Little", last: "Hands", num: "80", town: "Gary", hand: "right", ht: 69, wt: 183, want: { cth: 94, rte: 92, rel: 86, agi: 90, awr: 80 }, role: ["hands", "route"], two: ["hands", "route"] },
  { sport: "nfl", pos: "CB", first: "No", last: "Fly-Zone", num: "24", town: "Tulsa", hand: "right", ht: 73, wt: 195, want: { man: 94, prs: 88, spd: 90, zon: 80, bsk: 84 }, role: ["man", "press"], two: ["man", "ball"] },
  { sport: "nfl", pos: "TE", first: "Un", last: "Decided", num: "88", town: "Mobile", hand: "left", ht: 77, wt: 250, want: { rbk: 68, cth: 66 }, role: [], two: [], leave: true },
];
