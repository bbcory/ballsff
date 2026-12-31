/** One scout sentence about the man himself, for his pick card: his size when it stands out, then what he does best. */
import type { NAttr, NPlayer } from "./nba/types";
import type { AttrKey, Player } from "./types";

const FOOTBALL: Record<AttrKey, string> = {
  spd: "real speed", acc: "a quick first step", str: "very strong", agi: "quick feet", awr: "a smart player",
  ths: "accurate on the short ones", thm: "accurate over the middle", thd: "a fine deep ball", thp: "a big arm", tup: "calm under pressure", tor: "throws well on the run",
  vis: "sees the field", elu: "hard to get a hand on", pow: "runs through tackles", bsc: "holds on to the ball",
  cth: "soft hands", rte: "clean routes", rel: "gets off the line", cit: "wins the crowded catch", yac: "dangerous after the catch",
  pbk: "a wall in pass protection", rbk: "moves people in the run game", prp: "bends blockers back", prf: "slippery off the edge", rsh: "sheds blocks",
  tak: "a sure tackler", pur: "never stops chasing", man: "sticks to his man", zon: "reads the quarterback", prs: "jams receivers at the line",
  bsk: "goes and gets the ball", bli: "a threat on the blitz", kpw: "a huge leg", kac: "rarely misses",
};
const HOOPS: Record<NAttr, string> = {
  ins: "finishes at the rim", mid: "a smooth mid-range game", tp: "can really shoot", ft: "automatic at the line", hnd: "keeps the ball on a string", pas: "finds people",
  orb: "goes after his own team's misses", drb: "cleans the glass", idf: "guards the paint", pdf: "stays in front of his man", stl: "quick hands", blk: "swats shots", ath: "jumps out of the gym", iq: "feels the game",
};
const best = <K extends string>(a: Partial<Record<K, number>>, words: Record<K, string>, n: number) =>
  (Object.keys(words) as K[]).filter((k) => a[k] !== undefined).sort((x, y) => a[y]! - a[x]!).slice(0, n).map((k) => words[k]);
const say = (parts: string[]) => {
  const s = parts.join(", ");
  return s ? `${s[0]!.toUpperCase()}${s.slice(1)}.` : "";
};

export function aboutFootball(p: Pick<Player, "p" | "ht" | "wt" | "a">): string {
  const size = (p.p === "WR" || p.p === "TE") && p.ht >= 76 ? "a big target" : p.p === "QB" && p.ht >= 77 ? "tall in the pocket" : (p.p === "OT" || p.p === "IOL" || p.p === "IDL") && p.wt >= 320 ? "a huge man" : p.p === "CB" && p.ht >= 74 ? "long for a corner" : "";
  return say(size ? [size, ...best(p.a, FOOTBALL, 1)] : best(p.a, FOOTBALL, 2));
}
export function aboutHoops(p: Pick<NPlayer, "p" | "ht" | "a">): string {
  const size = p.p === "PG" && p.ht >= 77 ? "a tall guard" : p.p === "C" && p.ht >= 85 ? "a true seven-footer" : "";
  return say(size ? [size, ...best(p.a, HOOPS, 1)] : best(p.a, HOOPS, 2));
}
