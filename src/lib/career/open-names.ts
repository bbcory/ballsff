/**
 * Career mode — what an open build is called. The noun is what stands out on the side of his game he put the most into, the word before it is what
 * stands out besides. Standing out = being good at it, and better than his position usually is: everybody is quick, so quick says little. Pure.
 */
import type { Build, BuilderTable } from "./contract";
import { isIdle, BOTTOM, priceOf, skillsOf, usual } from "./open";

const HOOPS_NOUN: Record<string, string> = {
  cls: "Finisher", lay: "Slasher", dnk: "Dunker", pst: "Post Scorer", mid: "Shot Maker", tp: "Sharpshooter", ft: "Scorer", hnd: "Ball Handler", swb: "Ball Handler", pac: "Passer", vsn: "Playmaker",
  idf: "Paint Anchor", pdf: "Stopper", stl: "Ball Thief", blk: "Shot Blocker", orb: "Glass Crasher", drb: "Rebounder",
};
const HOOPS_WORD: Record<string, string> = {
  cls: "Crafty", lay: "Acrobatic", dnk: "High-Flying", pst: "Post-Up", mid: "Smooth", tp: "Deep-Range", ft: "Steady", hnd: "Shifty", swb: "Slippery", pac: "Pass-First", vsn: "Sharp-Eyed",
  idf: "Rim-Guarding", pdf: "Two-Way", stl: "Quick-Handed", blk: "Shot-Blocking", orb: "Hustling", drb: "Rebounding", spd: "Speedy", acc: "Explosive", vrt: "Bouncy", str: "Powerful", sta: "Tireless",
};
const BALL_NOUN: Record<string, string> = {
  tup: "Pocket Passer", ths: "Quick Passer", thm: "Precision Passer", thd: "Deep Passer", thp: "Gunslinger", tor: "Improviser", vis: "Cutback Runner", pow: "Power Runner", bsc: "Workhorse", cth: "Pass Catcher", rte: "Route Runner",
  yac: "Catch-and-Run Threat", pbk: "Pass Protector", rel: "Press Beater", cit: "Jump-Ball Winner", rbk: "Run Blocker", pur: "Chaser", prp: "Bull Rusher", prf: "Pass Rusher", rsh: "Run Stuffer", tak: "Tackler", zon: "Zone Defender",
  bsk: "Ball Hawk", man: "Cover Man", bli: "Blitzer", prs: "Press Defender", elu: "Open-Field Runner", awr: "Field Reader", spd: "Speedster", acc: "Speedster", agi: "Mover", str: "Bruiser",
};
/** The same skill, said the way his position says it. */
const BY_POS: Record<string, Record<string, string>> = {
  PG: { idf: "Stopper" },
  SG: { idf: "Stopper" },
  QB: { elu: "Scrambler", bsc: "Runner", awr: "Field General", acc: "Runner", spd: "Runner", agi: "Runner" },
  WR: { awr: "Smart Receiver", elu: "Catch-and-Run Threat", bsc: "Catch-and-Run Threat" },
  TE: { awr: "Smart Receiver", elu: "Catch-and-Run Threat", bsc: "Catch-and-Run Threat" },
  RB: { elu: "Juker", cth: "Receiving Back", awr: "Smart Back" },
  EDGE: { awr: "Disruptor", bsk: "Ball Disruptor", zon: "Drop Defender" },
  LB: { awr: "Defensive Captain" },
  CB: { prs: "Press Corner", man: "Cover Corner", zon: "Zone Corner", awr: "Smart Corner", bli: "Blitzing Corner", bsk: "Ball-Hawking Corner", tak: "Tackling Corner", pur: "Tackling Corner" },
  S: { awr: "Field General", prs: "Enforcer", bli: "Blitzing Safety", man: "Cover Safety", tak: "Big Hitter" },
};
const BALL_WORD: Record<string, string> = {
  spd: "Speedy", acc: "Explosive", agi: "Shifty", str: "Powerful", awr: "Smart", tup: "Poised", ths: "Quick-Release", thm: "Accurate", thd: "Deep-Ball", thp: "Strong-Arm", tor: "Off-Script", elu: "Elusive", bsc: "Dependable", vis: "Patient",
  pow: "Bruising", cth: "Sure-Handed", rte: "Polished", yac: "Slippery", pbk: "Hard-Nosed", rel: "Quick-Footed", cit: "High-Pointing", rbk: "Blocking", pur: "Relentless", prp: "Overpowering", prf: "Slick", rsh: "Run-Stopping", tak: "Sure-Tackling",
  zon: "Rangy", bsk: "Ball-Hawking", man: "Sticky", bli: "Blitzing", prs: "Physical",
};
/** Names that would say the same thing twice. */
const TWICE = new Set(["Ball-Hawking Ball Hawk", "Shot-Blocking Shot Blocker", "Blocking Run Blocker", "Blitzing Blitzer", "Run-Stopping Run Stuffer", "Sure-Tackling Tackler", "Rebounding Rebounder"]);

const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export function openName(t: BuilderTable, b: Pick<Build, "body" | "ceil" | "pie">): { name: string; note: string } {
  const hoops = "hnd" in b.ceil;
  const [noun, word] = hoops ? [{ ...HOOPS_NOUN, ...(BY_POS[t.pos] ?? {}) }, HOOPS_WORD] : [{ ...BALL_NOUN, ...(BY_POS[t.pos] ?? {}) }, BALL_WORD];
  const r = (k: string) => b.ceil[k] ?? BOTTOM;
  const norm = usual(t);
  const stands = (k: string) => (r(k) < 76 ? r(k) - 200 : r(k) - norm[k]! + (r(k) - 76) * 0.5);
  // (Between two the same, the one that costs more to have.)
  const order = (list: string[]) => [...list].sort((x, y) => stands(y) - stands(x) || priceOf(t, y, 90) - priceOf(t, x, 90));
  const all = t.groups.flatMap((g) => g.attrs).filter((k) => !isIdle(t, k));
  if (all.every((k) => r(k) <= BOTTOM + 3)) return { name: "Blank slate", note: "No points spent yet." };
  const skills = skillsOf(t, b.ceil, b.pie);
  const main = skills[0]!.slice;
  // (Awareness is cheap and nearly everybody has it: it names a man only where it is his job.)
  const job = main.attrs.filter((k) => !isIdle(t, k)).filter((k) => k !== "awr" || ["QB", "LB", "S"].includes(t.pos));
  const does = order(job.length ? job : main.attrs)[0]!;
  const legs = new Set(t.pies.body.flatMap((x) => x.attrs));
  const others = order(all.filter((k) => !main.attrs.includes(k)));
  const even = skills[0]!.score - skills.at(-1)!.score <= 11;
  const n = noun[does] ?? main.name;
  /** The word for the first of these that stands out, if it says something the noun doesn't. */
  const say1 = (list: string[]) => list.map((k) => ({ k, w: word[k] })).find((x) => x.w && r(x.k) >= 76 && !TWICE.has(`${x.w} ${n}`) && !n.startsWith(x.w))?.w;
  // What his body gives him, then what else he does, then what he is: "Bouncy Two-Way Sharpshooter".
  const name = [say1(others.filter((k) => legs.has(k))), even ? "All-Around" : say1(others.filter((k) => !legs.has(k))), n].filter(Boolean).join(" ");
  const say = (k: string) => low(t.attrName[k] ?? k);
  return { name, note: `Best at ${say(does)}${others[0] && r(others[0]) >= 76 ? `, then ${say(others[0])}` : ""}.` };
}
