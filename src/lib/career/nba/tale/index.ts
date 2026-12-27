/** Career story · Basketball: what this part hands to the engine. The rival is `bell`, the friend `tay`, whatever they are called in this career. */
import type { TalePack, TaleState } from "../../tale/types";
import { FIVE } from "./five";
import { FRIEND } from "./friend";
import { RIVAL } from "./rival";
import { game, world, worldOf } from "./world";
import { AMOS, JUNIE, LOU, TAY } from "./read";

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
/** Today's scenes about the two of them that would be about somebody else now. */
const QUIET = [
  "all.hs.rival-intro", "all.hs.rival-commits", "nba.hs.rival-roommate", "nba.hs.rival-card",
  "all.college.rival-sits", "all.college.rival-towel", "all.college.rival-hurt-you", "nba.college.rival-bad-night", "nba.college.rival-same-night",
  "nba.predraft.hotel-ironing", "nba.predraft.mock-up", "nba.pro.rival-first-meeting", "all.pro.allstar-rival", "all.pro.rival-ends", "all.retired.hof-out",
  "all.hs.friend-plan", "nba.hs.friend-books", "nba.hs.last-game", "all.college.friend-small", "all.college.friend-quits", "all.college.friend-visits", "nba.college.half-net-string", "nba.college.first-dunk-poster", "nba.college.rivalry-loss",
  "nba.pro.draft-pick-mid", "nba.pro.draft-pick-late", "all.pro.friend-chem", "all.pro.friend-coach", "all.retired.first-monday",
];
export const PACK: TalePack = {
  // (Asked before the story has moved in, too: his name is the one he is going to have.)
  people: (save) => [
    { id: "bell", name: (worldOf(save).tale ?? worldOf(world(save, "begin")).tale)?.bell.name ?? "", close: 0, respect: 0, where: "other", memory: [] },
    { id: TAY, name: (save.story.cast.friend ?? "Tay").split(" ")[0]!, close: 2, respect: 0, where: "team", memory: [] },
    { id: AMOS, name: "Coach Amos", close: 0, respect: 0, where: "home", memory: [] },
    { id: JUNIE, name: "Junie", close: 0, respect: 0, where: "home", memory: [] },
    { id: LOU, name: "Lou", close: 0, respect: 0, where: "home", memory: [] },
  ],
  moments: [...FIVE, ...RIVAL, ...FRIEND],
  quiet: QUIET,
  world,
  game,
  feeling: (t: TaleState) => {
    const b = t.people["bell"], f = t.people[TAY];
    return {
      ...(b ? { rival: b.silent ? -60 : clamp(b.close * 10 + b.respect * 5 - (t.marks["piled-on"] && !t.marks["said-sorry"] ? 25 : 0), -100, 100) } : {}),
      ...(f ? { friend: clamp(20 + f.close * 10, -100, 100) } : {}),
    };
  },
};
