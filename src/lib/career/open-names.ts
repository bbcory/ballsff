/**
 * Career mode — what an open build is called. Pure.
 *
 * Dec 28, 2026 (Cory: "make them more accurate and make there be way more and have some rare cool unique ones"). A name only says what is
 * true of the grown player, by the number itself and not by how he compares with his position:
 *   - the noun is the best rating on the side of his game he put the most into, and it has three grades (a 78 shooter is a "Shooter", an 88
 *     a "Sharpshooter", a 94 a "Sniper"). Under 78 he is no kind of player yet, and the name says that;
 *   - a describing word needs an 86, or a 90 for speed and the rest of his legs (two grades again). Until now a 76 was enough, which called a slow man "Explosive";
 *   - his size gets a word when it is at the end of what his position comes in, and nothing about his legs already has one;
 *   - a rare name replaces all of it when he meets a hard set of numbers. Those are checked first, hardest first.
 */
import type { Build, BuilderTable } from "./contract";
import { isIdle, BOTTOM, priceOf, skillsOf, usual } from "./open";

type Three = [string, string, string];
type Two = [string, string];
/** The noun, by how good he is at it: 78 and up, 88 and up, 94 and up. */
const HOOPS_NOUN: Record<string, Three> = {
  cls: ["Inside Scorer", "Paint Finisher", "Paint Surgeon"],
  lay: ["Driver", "Slasher", "Acrobat"],
  dnk: ["Dunker", "Rim Attacker", "Poster Machine"],
  pst: ["Post Player", "Post Scorer", "Post Technician"],
  mid: ["Mid-Range Shooter", "Shot Maker", "Mid-Range Maestro"],
  tp: ["Shooter", "Sharpshooter", "Sniper"],
  ft: ["Scorer", "Scorer", "Scorer"],
  hnd: ["Ball Handler", "Shot Creator", "Dribble Wizard"],
  swb: ["Ball Handler", "Transition Threat", "One-Man Fast Break"],
  pac: ["Passer", "Distributor", "Dime Dropper"],
  vsn: ["Playmaker", "Floor General", "Maestro"],
  idf: ["Interior Defender", "Paint Anchor", "Paint Wall"],
  pdf: ["Defender", "Stopper", "Lockdown Defender"],
  stl: ["Pest", "Ball Thief", "Master Thief"],
  blk: ["Rim Protector", "Shot Blocker", "Shot Eraser"],
  orb: ["Hustler", "Glass Crasher", "Putback Machine"],
  drb: ["Rebounder", "Glass Cleaner", "Board Vacuum"],
};
/** The describing word: 86 and up, 93 and up. */
const HOOPS_WORD: Record<string, Two> = {
  cls: ["Crafty", "Silky"], lay: ["Slashing", "Acrobatic"], dnk: ["Above-the-Rim", "High-Flying"], pst: ["Post-Up", "Back-to-the-Basket"], mid: ["Smooth", "Automatic"], tp: ["Sharpshooting", "Deep-Range"],
  hnd: ["Shifty", "Ankle-Breaking"], swb: ["Fast-Break", "Coast-to-Coast"], pac: ["Pass-First", "Pinpoint"], vsn: ["Heady", "Visionary"], idf: ["Rim-Guarding", "Immovable"], pdf: ["Two-Way", "Lockdown"],
  stl: ["Quick-Handed", "Thieving"], blk: ["Shot-Blocking", "Swatting"], orb: ["Hustling", "Relentless"], drb: ["Rebounding", "Board-Crashing"],
  spd: ["Fast", "Lightning"], acc: ["Explosive", "Jet-Quick"], vrt: ["Bouncy", "Sky-High"], str: ["Strong", "Powerhouse"], sta: ["Tireless", "Iron-Lunged"],
};
const BALL_NOUN: Record<string, Three> = {
  tup: ["Pocket Passer", "Pocket General", "Ice-Cold Passer"],
  ths: ["Quick Passer", "Rhythm Passer", "Short-Game Surgeon"],
  thm: ["Precision Passer", "Precision Passer", "Dart Thrower"],
  thd: ["Deep Passer", "Deep-Ball Thrower", "Bomb Thrower"],
  thp: ["Strong Arm", "Gunslinger", "Rocket Launcher"],
  tor: ["Improviser", "Playmaker", "Escape Artist"],
  vis: ["Cutback Runner", "One-Cut Runner", "Lane Finder"],
  pow: ["Power Runner", "Bruiser", "Battering Ram"],
  bsc: ["Workhorse", "Workhorse", "Workhorse"],
  cth: ["Pass Catcher", "Sure Hands", "Glue Hands"],
  rte: ["Route Runner", "Route Technician", "Route Master"],
  yac: ["Catch-and-Run Threat", "Run-After-Catch Threat", "Open-Field Terror"],
  pbk: ["Pass Protector", "Pass Protector", "Bodyguard"],
  rel: ["Press Beater", "Press Beater", "Line-of-Scrimmage Winner"],
  cit: ["Jump-Ball Winner", "Contested-Catch Specialist", "High-Point Specialist"],
  rbk: ["Run Blocker", "Mauler", "Road Grader"],
  pur: ["Chaser", "Pursuit Player", "Heat Seeker"],
  prp: ["Power Rusher", "Bull Rusher", "Pocket Crusher"],
  prf: ["Pass Rusher", "Speed Rusher", "Edge Bender"],
  rsh: ["Run Stuffer", "Run Stopper", "Brick Wall"],
  tak: ["Tackler", "Sure Tackler", "Tackling Machine"],
  zon: ["Zone Defender", "Zone Reader", "Zone Eraser"],
  bsk: ["Ball Hawk", "Ball Hawk", "Ball Magnet"],
  man: ["Cover Man", "Shadow", "Shutdown Defender"],
  bli: ["Blitzer", "Blitzer", "Blitz Specialist"],
  prs: ["Press Defender", "Jam Specialist", "Bully at the Line"],
  elu: ["Open-Field Runner", "Juker", "Ankle Taker"],
  awr: ["Field Reader", "Field Reader", "Film Junkie"],
  spd: ["Speedster", "Speedster", "Track Star"],
  acc: ["Speedster", "Speedster", "Track Star"],
  agi: ["Mover", "Mover", "Mover"],
  str: ["Bruiser", "Bruiser", "Bruiser"],
};
/** The same skill, said the way his position says it (one name for all three grades, or the three). */
const BY_POS: Record<string, Record<string, string | Three>> = {
  PG: { idf: "Stopper" },
  SG: { idf: "Stopper" },
  SF: { vsn: ["Playmaker", "Point Forward", "Point Forward"], pac: ["Passer", "Point Forward", "Point Forward"] },
  PF: { tp: ["Stretch Four", "Stretch Four", "Stretch Sniper"], vsn: ["Passing Big", "Point Forward", "Point Forward"], pac: ["Passing Big", "Point Forward", "Point Forward"] },
  C: { tp: ["Stretch Five", "Stretch Five", "Stretch Sniper"], vsn: ["Passing Big", "Point Center", "Point Center"], pac: ["Passing Big", "Point Center", "Point Center"], mid: ["Pick-and-Pop Big", "Pick-and-Pop Big", "Pick-and-Pop Big"] },
  QB: { elu: "Scrambler", bsc: "Runner", awr: ["Game Manager", "Field General", "Field General"], acc: "Runner", spd: "Runner", agi: "Runner" },
  WR: { awr: "Smart Receiver", elu: "Catch-and-Run Threat", bsc: "Catch-and-Run Threat" },
  TE: { awr: "Smart Receiver", elu: "Catch-and-Run Threat", bsc: "Catch-and-Run Threat" },
  RB: { elu: ["Juker", "Juker", "Ankle Taker"], cth: "Receiving Back", awr: "Smart Back" },
  EDGE: { awr: "Disruptor", bsk: "Ball Disruptor", zon: "Drop Defender" },
  LB: { awr: ["Field Reader", "Defensive Captain", "Defensive Captain"] },
  CB: { prs: "Press Corner", man: ["Cover Corner", "Cover Corner", "Shutdown Corner"], zon: "Zone Corner", awr: "Smart Corner", bli: "Blitzing Corner", bsk: "Ball-Hawking Corner", tak: "Tackling Corner", pur: "Tackling Corner" },
  S: { awr: "Field General", prs: "Enforcer", bli: "Blitzing Safety", man: "Cover Safety", tak: ["Tackler", "Big Hitter", "Big Hitter"], zon: ["Deep Safety", "Rangy Safety", "Deep-Middle Eraser"], rsh: "Box Safety" },
};
const BALL_WORD: Record<string, Two> = {
  spd: ["Speedy", "Blazing"], acc: ["Explosive", "Sudden"], agi: ["Shifty", "Twitchy"], str: ["Powerful", "Hulking"], awr: ["Smart", "Brilliant"], tup: ["Poised", "Ice-Cold"], ths: ["Quick-Release", "Rapid-Fire"],
  thm: ["Accurate", "Pinpoint"], thd: ["Deep-Ball", "Long-Range"], thp: ["Strong-Arm", "Rocket-Arm"], tor: ["Off-Script", "Backyard"], elu: ["Elusive", "Untouchable"], bsc: ["Dependable", "Never-Fumbling"],
  vis: ["Patient", "Instinctive"], pow: ["Bruising", "Punishing"], cth: ["Sure-Handed", "Glue-Handed"], rte: ["Polished", "Crisp"], yac: ["Slippery", "Tackle-Breaking"], pbk: ["Hard-Nosed", "Hard-Nosed"],
  rel: ["Quick-Footed", "Press-Proof"], cit: ["High-Pointing", "Sky-High"], rbk: ["Blocking", "Mauling"], pur: ["Relentless", "Tireless"], prp: ["Overpowering", "Crushing"], prf: ["Slick", "Bendy"],
  rsh: ["Run-Stopping", "Immovable"], tak: ["Sure-Tackling", "Hard-Hitting"], zon: ["Rangy", "Instinctive"], bsk: ["Ball-Hawking", "Pick-Happy"], man: ["Sticky", "Smothering"], bli: ["Blitzing", "Heat-Bringing"],
  prs: ["Physical", "Bullying"],
};
/** A word and a noun that say the same thing. */
const SAME: [RegExp, RegExp][] = [
  [/Ball-Hawking|Pick-Happy/, /Ball Hawk|Ball Magnet|Ball-Hawking/],
  [/Shot-Blocking|Swatting/, /Shot Blocker|Shot Eraser|Rim Protector/],
  [/Blocking|Mauling/, /Blocker|Mauler|Road Grader/],
  [/Blitzing|Heat-Bringing/, /Blitz/],
  [/Run-Stopping|Immovable/, /Run Stuffer|Run Stopper|Brick Wall/],
  [/Tackling|Hard-Hitting/, /Tackl|Big Hitter/],
  [/Rebounding|Board-Crashing/, /Rebounder|Glass|Board/],
  [/Sharpshooting|Deep-Range/, /Shooter|Sharpshooter|Sniper|Stretch/],
  [/Pass-First|Pinpoint/, /Passer|Distributor|Dime|Passing/],
  [/Post-Up|Back-to-the-Basket/, /Post/],
  [/Speedy|Blazing|Explosive|Sudden/, /Speedster|Track Star/],
  [/Powerful|Hulking|Bruising|Punishing/, /Bruiser|Battering Ram|Power Runner/],
  [/Smart|Brilliant/, /Smart|Field Reader|Field General|Captain|Film Junkie/],
  [/Physical|Bullying/, /Press|Jam|Bully|Enforcer/],
  [/Sticky|Smothering/, /Cover|Shadow|Shutdown/],
  [/Rangy|Instinctive/, /Zone|Center Fielder|Deep Safety/],
  [/Strong-Arm|Rocket-Arm/, /Strong Arm|Gunslinger|Cannon/],
  [/Deep-Ball|Long-Range/, /Deep|Bomb/],
  [/Poised|Ice-Cold/, /Pocket|Ice-Cold/],
  [/Accurate|Pinpoint/, /Precision|Surgeon/],
  [/Shifty|Ankle-Breaking/, /Ball Handler|Shot Creator|Dribble/],
  [/Elusive|Untouchable/, /Juker|Ankle Taker|Scrambler|Open-Field/],
  [/Slashing|Acrobatic/, /Driver|Slasher|Acrobat/],
  [/Above-the-Rim|High-Flying/, /Dunker|Rim Attacker|Poster/],
  [/Quick-Handed|Thieving/, /Pest|Thief|Pickpocket/],
  [/Two-Way|Lockdown/, /Defender|Stopper/],
  [/Heady|Visionary/, /Playmaker|Floor General|Maestro|Point/],
  [/Smooth|Automatic/, /Mid-Range|Shot Maker/],
  [/Polished|Crisp/, /Route/],
  [/Sure-Handed|Glue-Handed/, /Catcher|Sure Hands|Vacuum|Receiving/],
  [/Slippery|Tackle-Breaking/, /Catch-and-Run|Run-After-Catch|Open-Field/],
  [/High-Pointing|Sky-High/, /Jump-Ball|Contested/],
  [/Overpowering|Crushing/, /Power Rusher|Bull Rusher|Pocket Crusher/],
  [/Slick|Bendy/, /Pass Rusher|Speed Rusher|Edge Bender/],
  [/Relentless|Tireless/, /Chaser|Pursuit|Heat Seeker/],
  [/Hustling|Relentless/, /Hustler|Glass Crasher|Putback/],
  [/Crafty|Silky/, /Inside Scorer|Paint Finisher|Paint Surgeon/],
];
const same = (word: string, noun: string) => noun.includes(word) || SAME.some(([w, n]) => w.test(word) && n.test(noun));

/** A rare name: one hard set of numbers. `r` is a rating when he's grown, `ht` his height in inches. The first that fits wins, so the hardest come first. */
interface Rare {
  name: string;
  /** Only these positions (all of the sport when missing). */
  pos?: string[];
  when: (r: (k: string) => number, ht: number, count: (min: number) => number) => boolean;
  note: string;
}
const HOOPS_RARE: Rare[] = [
  { name: "Unicorn", pos: ["PF", "C"], when: (r, ht) => ht >= 84 && r("tp") >= 90 && r("blk") >= 90 && r("hnd") >= 78, note: "Seven feet, shoots threes, blocks shots and can put it on the floor." },
  { name: "Magician", when: (r) => r("pac") >= 97 && r("vsn") >= 97 && r("hnd") >= 93, note: "Sees passes nobody else does and gets them there." },
  { name: "Human Highlight", when: (r) => r("dnk") >= 95 && r("vrt") >= 93, note: "Everything he does at the rim ends up on a poster." },
  { name: "Flamethrower", when: (r) => r("tp") >= 98 && r("mid") >= 94 && r("ft") >= 90, note: "Can't be left open anywhere past the paint." },
  { name: "The Glove", when: (r) => r("pdf") >= 98 && r("stl") >= 95, note: "Takes the other team's best guard out of the game." },
  { name: "Eraser", when: (r) => r("blk") >= 98 && r("idf") >= 96, note: "Nothing gets finished at his rim." },
  { name: "Board Man", when: (r) => r("orb") >= 97 && r("drb") >= 97, note: "Every rebound on both ends is his." },
  { name: "Blur", when: (r) => r("spd") >= 96 && r("acc") >= 96 && r("swb") >= 90, note: "End to end before the defense turns around." },
  { name: "Ankle Breaker", when: (r) => r("hnd") >= 96 && r("swb") >= 88, note: "Nobody stays in front of his handle." },
  { name: "Mid-Range Assassin", when: (r) => r("mid") >= 96 && r("tp") <= 80, note: "Lives at fifteen feet and never misses there." },
  { name: "Paint Beast", when: (r) => r("str") >= 92 && r("pst") >= 92 && r("orb") >= 88, note: "Moves people out of the way and scores over them." },
  { name: "Rim Wrecker", when: (r) => r("dnk") >= 94 && r("str") >= 88, note: "Dunks through contact, on anybody." },
  { name: "3-and-D Ace", when: (r) => r("tp") >= 95 && r("pdf") >= 95, note: "Hits the open three and guards the best wing." },
  { name: "Pickpocket", when: (r) => r("stl") >= 96, note: "Takes the ball from anyone who shows it to him." },
  { name: "Old-School Big", pos: ["PF", "C"], when: (r) => r("pst") >= 96 && r("drb") >= 93 && r("tp") <= 55, note: "Back to the basket, no threes, all the rebounds." },
  { name: "Skyscraper", pos: ["C"], when: (r, ht) => ht >= 88 && r("blk") >= 96, note: "Taller than everybody and blocks what they throw up." },
  { name: "Small-Ball Five", pos: ["C"], when: (r, ht) => ht <= 80 && r("spd") >= 84 && r("pdf") >= 88 && r("blk") >= 80, note: "A center who can switch onto guards and run with them." },
  { name: "Pocket Rocket", pos: ["PG"], when: (r, ht) => ht <= 70 && r("spd") >= 94 && r("lay") >= 88, note: "The smallest man on the floor and the fastest." },
  { name: "Jumbo Playmaker", pos: ["PG", "SG"], when: (r, ht) => ht >= 78 && r("vsn") >= 94 && r("pac") >= 94, note: "A guard's passing in a forward's body." },
  { name: "Iron Man", when: (r) => r("sta") >= 96 && r("str") >= 80, note: "Plays every minute and never slows down." },
  { name: "Swiss Army Knife", when: (_r, _ht, count) => count(78) >= 15 && count(90) <= 1, note: "Good at nearly everything, great at almost nothing." },
];
const BALL_RARE: Rare[] = [
  { name: "Cheat Code", pos: ["QB"], when: (r) => r("spd") >= 92 && r("elu") >= 88 && r("thp") >= 90, note: "Runs like a back and throws it through a wall." },
  { name: "Cannon", pos: ["QB"], when: (r) => r("thp") >= 99 && r("thd") >= 99, note: "No throw on the field is too far." },
  { name: "Surgeon", pos: ["QB"], when: (r) => r("ths") >= 99 && r("thm") >= 99 && r("thd") >= 90, note: "Puts every short and medium throw exactly where he wants it." },
  { name: "Ice Man", pos: ["QB"], when: (r) => r("tup") >= 99 && r("awr") >= 99 && r("thm") >= 92, note: "The rush never speeds him up." },
  { name: "Houdini", pos: ["QB"], when: (r) => r("tor") >= 95 && r("elu") >= 97 && r("agi") >= 93, note: "The play is never over when the pocket breaks." },
  { name: "Pocket Cannon", pos: ["QB"], when: (r) => r("thp") >= 98 && r("spd") <= 55, note: "Can't run a step and doesn't need to." },
  { name: "Bulldozer", pos: ["RB"], when: (r) => r("pow") >= 95 && r("str") >= 92, note: "Goes through tacklers, not around them." },
  { name: "Human Joystick", pos: ["RB", "WR"], when: (r) => r("elu") >= 96 && r("agi") >= 94, note: "Changes direction faster than anybody can react." },
  { name: "Home-Run Hitter", pos: ["RB"], when: (r) => r("spd") >= 96 && r("acc") >= 94, note: "One crease and he's gone." },
  { name: "Bell Cow", pos: ["RB"], when: (r) => r("bsc") >= 94 && r("pow") >= 93 && r("vis") >= 93 && r("str") >= 86, note: "Thirty carries a game and never puts it on the ground." },
  { name: "Third-Down Weapon", pos: ["RB"], when: (r) => r("cth") >= 93 && r("rte") >= 92 && r("pbk") >= 86, note: "Catches, runs routes and picks up the blitz." },
  { name: "Burner", pos: ["WR"], when: (r) => r("spd") >= 96 && r("acc") >= 94, note: "Nobody runs with him downfield." },
  { name: "Route Artist", pos: ["WR"], when: (r) => r("rte") >= 98 && r("rel") >= 95, note: "Open on every snap by the way he runs it." },
  { name: "Jump-Ball King", pos: ["WR", "TE"], when: (r, ht) => r("cit") >= 98 && ht >= 77 && r("cth") >= 90, note: "Throw it up. He comes down with it." },
  { name: "YAC Monster", pos: ["WR", "TE"], when: (r) => r("yac") >= 97 && r("elu") >= 96 && r("spd") >= 93, note: "A five-yard catch turns into fifty." },
  { name: "Vacuum", pos: ["WR", "TE"], when: (r) => r("cth") >= 97 && r("cit") >= 94, note: "If he can touch it, he catches it." },
  { name: "Matchup Nightmare", pos: ["TE"], when: (r) => r("spd") >= 93 && r("cth") >= 93 && r("cit") >= 91, note: "Too fast for a linebacker, too big for a safety." },
  { name: "Sixth Lineman", pos: ["TE"], when: (r) => r("rbk") >= 96 && r("str") >= 96, note: "Blocks like a tackle with a tight end's number." },
  { name: "Game Wrecker", pos: ["EDGE"], when: (r) => r("prf") >= 97 && r("prp") >= 97, note: "Wins with speed and with power, so there's no right way to block him." },
  { name: "Bull", pos: ["EDGE"], when: (r) => r("prp") >= 98 && r("str") >= 95, note: "Walks the tackle back into the quarterback." },
  { name: "Speed Demon", pos: ["EDGE"], when: (r) => r("prf") >= 98 && r("acc") >= 96, note: "Around the edge before the tackle is out of his stance." },
  { name: "Edge Setter", pos: ["EDGE"], when: (r) => r("rsh") >= 95 && r("tak") >= 95 && r("str") >= 93 && r("pur") >= 90, note: "Nothing gets outside him." },
  { name: "Thumper", pos: ["LB"], when: (r) => r("tak") >= 95 && r("rsh") >= 95 && r("str") >= 90, note: "Meets the runner in the hole and ends it there." },
  { name: "Sideline to Sideline", pos: ["LB"], when: (r) => r("spd") >= 96 && r("pur") >= 95, note: "Runs down every play, wherever it goes." },
  { name: "Green Dot", pos: ["LB", "S"], when: (r) => r("awr") >= 99 && r("pur") >= 93 && r("zon") >= 90 && r("tak") >= 90, note: "Calls the defense and is never fooled." },
  { name: "Heat-Seeking Missile", pos: ["LB", "S"], when: (r) => r("spd") >= 95 && r("tak") >= 95 && r("pur") >= 90, note: "Arrives fast and arrives hard." },
  { name: "Island", pos: ["CB"], when: (r) => r("man") >= 97 && r("spd") >= 96, note: "Takes one receiver away with no help." },
  { name: "Ball Magnet", pos: ["CB", "S"], when: (r) => r("bsk") >= 98 && r("zon") >= 92 && r("man") >= 88, note: "Throw near him and it's his." },
  { name: "Jam Artist", pos: ["CB"], when: (r) => r("prs") >= 95 && r("str") >= 84, note: "Receivers don't get off the line against him." },
  { name: "Center Fielder", pos: ["S"], when: (r) => r("zon") >= 98 && r("bsk") >= 98, note: "Covers the whole deep middle by himself." },
  { name: "Enforcer", pos: ["S"], when: (r) => r("tak") >= 95 && r("str") >= 86, note: "Receivers hear his footsteps." },
];
const SMALL: Record<string, string> = { PG: "Undersized", SG: "Undersized", SF: "Undersized", PF: "Undersized", C: "Undersized", QB: "Short", RB: "Compact", WR: "Small", TE: "Lean", EDGE: "Undersized", LB: "Undersized", CB: "Small", S: "Small" };
const TALL: Record<string, string> = { PG: "Oversized", SG: "Oversized", SF: "Long", PF: "Towering", C: "Towering", QB: "Tall", RB: "Big", WR: "Big", TE: "Towering", EDGE: "Long", LB: "Big", CB: "Long", S: "Long" };
const KIND: Record<string, string> = { PG: "Guard", SG: "Guard", SF: "Wing", PF: "Big", C: "Big", QB: "Quarterback", RB: "Back", WR: "Receiver", TE: "Tight End", EDGE: "Rusher", LB: "Linebacker", CB: "Corner", S: "Safety" };

const low = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const grade = <T>(of: readonly T[], v: number, marks: number[]): T => of[Math.max(0, marks.filter((m) => v >= m).length - 1)]!;

export function openName(t: BuilderTable, b: Pick<Build, "body" | "ceil" | "pie">): { name: string; note: string; rare?: true } {
  const hoops = "hnd" in b.ceil;
  const [noun, word] = hoops ? [HOOPS_NOUN, HOOPS_WORD] : [BALL_NOUN, BALL_WORD];
  const r = (k: string) => b.ceil[k] ?? BOTTOM;
  const norm = usual(t);
  const all = t.groups.flatMap((g) => g.attrs).filter((k) => !isIdle(t, k));
  if (all.every((k) => r(k) <= BOTTOM + 3)) return { name: "Blank slate", note: "No points spent yet." };
  const say = (k: string) => low(t.attrName[k] ?? k);
  /** Where he is weakest among the things his position does: the price of the build, said out loud. */
  const weak = [...all].filter((k) => norm[k]! >= 70 && r(k) <= 65).sort((x, y) => r(x) - r(y))[0];
  const cost = weak ? ` Weak spot: ${say(weak)} (${r(weak)}).` : "";

  const rare = (hoops ? HOOPS_RARE : BALL_RARE).find((x) => (!x.pos || x.pos.includes(t.pos)) && x.when(r, b.body.ht, (min) => all.filter((k) => r(k) >= min).length));
  if (rare) return { name: rare.name, note: `${rare.note}${cost}`, rare: true };

  // Good at it by the number (78 for the noun, 86 for a word); between two of those, the one his position has less of, then the dearer one.
  const stands = (k: string, min: number) => (r(k) < min ? r(k) - 200 : r(k) - norm[k]! + (r(k) - min) * 0.5);
  const order = (list: string[], min: number) => [...list].sort((x, y) => stands(y, min) - stands(x, min) || priceOf(t, y, 90) - priceOf(t, x, 90));
  const skills = skillsOf(t, b.ceil, b.pie);
  const legs0 = new Set(t.pies.body.flatMap((x) => x.attrs));
  const main = skills[0]!.slice;
  // (Awareness is cheap and nearly everybody has it: it names a man only where it is his job.)
  const job = main.attrs.filter((k) => !isIdle(t, k)).filter((k) => k !== "awr" || ["QB", "LB", "S"].includes(t.pos));
  // (Free throws and a back's pass blocking are part of a side of his game, never what he is.)
  const named = job.filter((k) => k !== "ft" && !(k === "pbk" && t.pos === "RB"));
  const best = [...all].sort((x, y) => r(y) - r(x));
  // (He cut his pie one way and spent another: under 78 on that side, he is named for the best thing he really has.)
  const first = order(named.length ? named : job.length ? job : main.attrs, 78)[0]!;
  const does = r(first) >= 78 ? first : (best.find((k) => r(k) >= 78 && (BY_POS[t.pos]?.[k] ?? noun[k]) && !legs0.has(k) && k !== "ft") ?? first);
  const legs = legs0;
  const others = order(all.filter((k) => !main.attrs.includes(k) && k !== does), 86);
  if (r(does) < 78) {
    // Not yet any kind of player on the side he is building: say what is there so far.
    const top = best[0]!;
    return { name: r(top) >= 78 ? `${grade(word[top] ?? ["Raw", "Raw"], r(top), [86, 93])} ${KIND[t.pos] ?? "Player"}`.replace(/^Raw /, "Unpolished ") : `Unpolished ${KIND[t.pos] ?? "Player"}`, note: `Still being built. Best so far: ${say(top)} (${r(top)}).` };
  }
  const by = BY_POS[t.pos]?.[does];
  const n = typeof by === "string" ? by : grade(by ?? noun[does] ?? [main.name, main.name, main.name], r(does), [78, 88, 94]);
  /** The word for the first of these at 86 or better that says something the noun doesn't. */
  // (For his legs the bar is 90 and 96: at 86 nearly every back and receiver in the league would be "Speedy".)
  const say1 = (list: string[]) => list.filter((k) => r(k) >= (legs.has(k) ? 90 : 86) && word[k]).map((k) => grade(word[k]!, r(k), legs.has(k) ? [90, 96] : [86, 93])).find((w) => !same(w, n));
  const [lo, hi] = t.height;
  const size = b.body.ht <= lo + 1 ? SMALL[t.pos] : b.body.ht >= hi - 1 ? TALL[t.pos] : undefined;
  // Broad for real: his skills level with each other, and most of what he has is good.
  const even = skills[0]!.score - skills.at(-1)!.score <= 11 && all.filter((k) => r(k) >= 75).length >= all.length * 0.6;
  // What his body gives him (or its size), then what else he does, then what he is: "Bouncy Two-Way Sharpshooter".
  const name = [say1(others.filter((k) => legs.has(k))) ?? size, even ? "All-Around" : say1(others.filter((k) => !legs.has(k))), n].filter(Boolean).join(" ");
  const second = best.find((k) => k !== does && r(k) >= 80);
  // (The higher number is said first: the man is named for `does`, which needn't be his highest.)
  const [top, next] = second && r(second) > r(does) ? [second, does] : [does, second];
  return { name, note: `Best at ${say(top)} (${r(top)})${next ? `, then ${say(next)} (${r(next)})` : ""}.${cost}` };
}
