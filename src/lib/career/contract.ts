/**
 * Career mode — the names every career chat shares. Read docs/career/CONTRACT.md first.
 *
 * Five chats build Career at once. This file is what lets them: a sport's ENGINE side (the game you
 * play) and its WORLD side (everything around the games) are written against these shapes, and the
 * shared screens are written against them too, so nobody waits for anybody.
 *
 * Owned by the main chat. To change anything here, ask in docs/career/REQUESTS.md.
 * Pure: types and small constants only. No React, no storage, no drawing.
 */
import type { AttrKey, Pos } from "@/lib/rebuild/types";
import type { NPos } from "@/lib/rebuild/nba/types";
import type { Scene, StoryState } from "./story/types";
import type { TaleState } from "./tale/types";

export type CareerSport = "nfl" | "nba";
export const CAREER_SPORTS: CareerSport[] = ["nfl", "nba"];

// ---------------------------------------------------------------- positions

export type FootballPos = Extract<Pos, "QB" | "RB" | "WR" | "TE" | "EDGE" | "LB" | "CB" | "S">;
export type HoopsPos = NPos;
export type CareerPos = FootballPos | HoopsPos;
export const CAREER_POSITIONS: { nfl: FootballPos[]; nba: HoopsPos[] } = {
  nfl: ["QB", "RB", "WR", "TE", "EDGE", "LB", "CB", "S"],
  nba: ["PG", "SG", "SF", "PF", "C"],
};

/**
 * The backgrounds, the same four in both sports: the story's opening scenes are written for these ids. A world may word
 * the notes its own way and gives each its small edge (`WorldKit.origins`).
 */
export const ORIGINS = [
  { id: "bluechip", name: "Blue-chip kid", note: "Everyone already knows your name. More offers early, and less room for a bad night." },
  { id: "smalltown", name: "Small-town unknown", note: "Nobody has heard of you. Fewer eyes at first, and a town that shows up." },
  { id: "latebloomer", name: "Late bloomer", note: "You came from another sport. A great athlete who is still learning this one, so skills start low and grow fast." },
  { id: "coachkid", name: "Coach's kid", note: "You grew up on film. You see the game early and people expect you to." },
] as const;

// ---------------------------------------------------------------- attributes

/** Football uses the keys the engine already reads (src/lib/rebuild/types.ts). */
export type FootballAttr = AttrKey;

/** Basketball's 22. The engine's 14 (NAttr) are worked out from these by the basketball engine chat. */
export type HoopsAttr =
  | "cls" // close shot
  | "lay" // driving lay-up
  | "dnk" // driving dunk
  | "pst" // post control
  | "mid" // mid-range
  | "tp" // three-point
  | "ft" // free throw
  | "hnd" // ball handle
  | "swb" // speed with ball
  | "pac" // pass accuracy
  | "vsn" // vision
  | "idf" // interior defense
  | "pdf" // perimeter defense
  | "stl" // steal
  | "blk" // block
  | "orb" // offensive rebound
  | "drb" // defensive rebound
  | "spd" // speed
  | "acc" // acceleration
  | "vrt" // vertical
  | "str" // strength
  | "sta"; // stamina

export const HOOPS_ATTRS: HoopsAttr[] = ["cls", "lay", "dnk", "pst", "mid", "tp", "ft", "hnd", "swb", "pac", "vsn", "idf", "pdf", "stl", "blk", "orb", "drb", "spd", "acc", "vrt", "str", "sta"];
export const HOOPS_GROUPS: { k: string; name: string; attrs: HoopsAttr[] }[] = [
  { k: "fin", name: "Finishing", attrs: ["cls", "lay", "dnk", "pst"] },
  { k: "sht", name: "Shooting", attrs: ["mid", "tp", "ft"] },
  { k: "ply", name: "Playmaking", attrs: ["hnd", "swb", "pac", "vsn"] },
  { k: "def", name: "Defense", attrs: ["idf", "pdf", "stl", "blk"] },
  { k: "reb", name: "Rebounding", attrs: ["orb", "drb"] },
  { k: "phy", name: "Physical", attrs: ["spd", "acc", "vrt", "str", "sta"] },
];
export const HOOPS_ATTR_NAME: Record<HoopsAttr, string> = {
  cls: "Close shot", lay: "Driving lay-up", dnk: "Driving dunk", pst: "Post control", mid: "Mid-range", tp: "Three-point", ft: "Free throw",
  hnd: "Ball handle", swb: "Speed with ball", pac: "Pass accuracy", vsn: "Vision", idf: "Interior defense", pdf: "Perimeter defense", stl: "Steal", blk: "Block",
  orb: "Offensive rebound", drb: "Defensive rebound", spd: "Speed", acc: "Acceleration", vrt: "Vertical", str: "Strength", sta: "Stamina",
};

/** Ratings by attribute key, 25 to 99, on the same scale as real players in Rebuild. */
export type Ratings = Record<string, number>;

// ---------------------------------------------------------------- the player

export interface Body {
  /** Height in inches. */
  ht: number;
  /** Weight in pounds. */
  wt: number;
  /** Basketball: wingspan in inches. Football: arm length in inches. */
  arm: number;
  hand: "left" | "right";
}

/** What he looks like without clothes on: one record for both sports' models, the menus and the story scenes. Main chat owns the drawing. */
export interface CareerLook {
  /** #rrggbb */
  skin: string;
  /** Head shape preset, then sliders −1…1 around it (brow, eyes, nose, mouth, jaw, cheeks, ears). */
  head: string;
  face: Record<string, number>;
  hair: { style: string; color: string; /** Dyed ends, hairline and fade; missing = the cut's own. */ tips?: string; line?: string; fade?: string };
  beard: { style: string; color: string };
  /** Brows (style number, color, a shaved line), eye color, freckles and such (0…1). Older saves have none of these. */
  brow?: { style: number; color?: string; cut?: string };
  eye?: string;
  marks?: Record<string, number>;
  /** Body type, and more or less of one part of him (−1…1). */
  frame?: string;
  flesh?: Record<string, number>;
  /** Looks only, multipliers around 1 (shoulders, chest, waist, arms, legs, neck). Never read by a game. */
  shape: Record<string, number>;
  /** Design id by place (armL, armR, legL, legR, neck, chest). */
  tattoos: Record<string, string>;
}

/** What he wears: option id (or #rrggbb for a color slot) by gear slot key. Slots come from the sport's `gear` list. */
export type GearPick = Record<string, string>;

export interface Build {
  pos: CareerPos;
  body: Body;
  /** The ceiling of each attribute. */
  ceil: Ratings;
  /** How he cut his pies. Missing on players made before pies existed. */
  pie?: Pie;
  /** The most overall his ceilings may add up to. Left out: what the builder gives (career/math.ts BUILDER_TOP). */
  cap?: number;
  /** Made in the open builder (career/open.ts): only his body limits a rating; his pies set what a point costs. */
  open?: true;
}

/** Percent by slice, 100 in each (career/pie.ts). `lead` settles which of two even skill slices comes first. */
export interface Pie {
  skill: Record<string, number>;
  body: Record<string, number>;
  lead?: string;
  /** The abilities he chose from his archetype's list, by id. Missing = the first of each list. */
  main?: string;
  second?: string;
  /** Cut in the open builder (career/open.ts): it sets prices and badge points, and limits nothing. */
  open?: true;
  /** With `open`: his second takeover. */
  also?: string;
}
export interface SliceAbility {
  id: string;
  name: string;
  /** Its icon, by name (components/career/glyphs.ts). No two in a position share one. */
  icon: string;
  /** What it does, in plain words. */
  note: string;
}
/** One thing an ability changes, as a person reads it: "Contested catches", "+8%". */
export interface AbilityEffect {
  label: string;
  v: string;
}
/** One slice of a pie: the attributes it limits and what cutting it big gives him. */
export interface Slice {
  k: string;
  name: string;
  attrs: string[];
  /** Skill slices: as his biggest, and as his second biggest. A body slice has only `main`: the edge it gives. */
  main: SliceAbility;
  second?: SliceAbility;
  /** Another choice of each, and a main ability only a build that is all about this slice can have. */
  alt?: { main: SliceAbility; second: SliceAbility; pure: SliceAbility };
  /** A body slice: what a body built around it is called. */
  title?: string;
}

export const RARITIES = ["Bronze", "Silver", "Gold", "Elite", "Legend"] as const;
/** 0 = not earned, 1 Bronze … 5 Legend. */
export type Tier = 0 | 1 | 2 | 3 | 4 | 5;

export interface CareerPlayer {
  id: string;
  /** Made with the arcade look since the mends from two whole readings: what they change is for these careers only. */
  sight?: true;
  /** Made from Dec 28, 2026 on: his high school nights are remembered by grade (prospect.ts). */
  scouts?: true;
  /** Football, made from Dec 31, 2026 on: kicks can be blocked in his games (rebuild/kick-block.ts). */
  blk?: true;
  first: string;
  last: string;
  nick?: string;
  num: string;
  town: string;
  /** Which background he picked at creation (the story's opening and one small edge). */
  origin: string;
  sport: CareerSport;
  pos: CareerPos;
  age: number;
  body: Body;
  ceil: Ratings;
  /** Made in the open builder (career/open.ts). Missing on everybody made before: they keep the rules they were made under. */
  open?: true;
  /** With `open`: what his ceilings were worth the day he was made. At them he is a 95 (open.ts `overallFor`). Missing = taken from his ceilings today. */
  norm?: number;
  /** With `norm`: what he was worth on his first day. That day he is a 60, whatever he is built for. Missing on open players made before Dec 28, 2026. */
  base?: number;
  /** How he cut his pies when he was made. Missing on careers from before pies. */
  pie?: Pie;
  /**
   * What he has earned past the builder's top, one point of overall each (career/math.ts `capOf`). Missing on everybody made
   * before there was a top (Dec 25, 2026): they have none, and lose nothing.
   */
  marks?: string[];
  /** Where each attribute is today. Never above `ceil`. */
  now: Ratings;
  /** Progress toward the next point, by attribute, 0…1. */
  part: Ratings;
  /** How well he has been playing, 0…1 (career/form.ts, arcade). Missing on careers from before it (Dec 27, 2026). */
  form?: number;
  /** Made since school is one season and his overall goes up with how he plays (climb.ts): what he has toward the next point, his overall before his first game, and his first college season. Without it: as it always was. */
  climb?: { f: number; o?: number; y?: number };
  /** Training points not placed yet. */
  points: number;
  /** Ceiling raises earned by feats and not placed yet. */
  breaks: number;
  look: CareerLook;
  /** Saved outfits by name ("home", "away", "cold"). */
  gear: Record<string, GearPick>;
  badges: Record<string, { xp: number; tier: Tier }>;
  /** Badge ids equipped, by saved loadout. */
  loadouts: string[][];
  /** With a pie: the badge points he has put on each badge, by loadout (id → rarity). `loadouts` lists the same ids. */
  spend?: Record<string, Tier>[];
  loadout: number;
  /** Chosen animation set id by slot ("dunk", "juke", "jumper", "td"…). */
  anims: Record<string, string>;
  /** The signature (heat-up) ability he picked, if any. */
  sig?: string;
  /** −100…100 each: team first ↔ me first, quiet ↔ loud, work ↔ brand. */
  persona: { me: number; loud: number; brand: number };
  /** 0…100. Built by hits and workload, brought down by rest. */
  wear: number;
  /** What the site admin set on him (career/admin.ts). Missing on everybody the admin never touched. */
  admin?: import("./admin").AdminKept;
}

// ---------------------------------------------------------------- what the ENGINE side supplies

/** Everything the builder screen needs for one position. Pure functions: the screen calls them on every slider move. */
export interface BuilderTable {
  pos: CareerPos;
  name: string;
  groups: { k: string; name: string; attrs: string[] }[];
  attrName: Record<string, string>;
  /** Plain words for what the attribute does in a game, one line. */
  attrNote: Record<string, string>;
  height: [number, number];
  weight(ht: number): [number, number];
  arm(ht: number): [number, number];
  /** Where every attribute starts before any points are spent. */
  floor(k: string, body: Body): number;
  /** The highest this body can set this attribute. */
  max(k: string, body: Body): number;
  /** Points to raise the ceiling of `k` from `from` to `to`. Rises with the rating. */
  cost(k: string, from: number, to: number, body: Body): number;
  /** Attributes that move together: raising `a` by 1 raises `b`'s floor by `ratio`. */
  links: { a: string; b: string; ratio: number }[];
  /** Points everyone gets to spend. */
  pool: number;
  /** The open builder's numbers (career/open.ts): the pool, and how a role counts what is its own and what isn't. */
  open: {
    pool: number;
    /** How much more a role counts its own skills, and how much less the others. */
    lead: number;
    rest: number;
    /** The same for the side of his body it leans on, and the other sides. */
    side: number;
    offside: number;
    /** Share of the overall spread evenly over every rating, so none counts for nothing. */
    every: number;
    /** The least any rating of his body counts for (0…1 of the overall). */
    body: number;
    /** How a rating's price follows its worth: the power, and the part of the price that is the same for all. */
    price: [number, number];
    /** Ratings that do nothing at this position: not sold and not shown. They follow the rest of their skill, for nothing. */
    idle?: string[];
    /** A rating that only counts together with another one, from there on: a point guard's jumping shows once he can dunk. */
    only?: Record<string, { k: string; at: number }>;
    /** What legs and strength cost next to a skill worth the same. */
    legs: number;
    /** From the average to the overall: times, plus (the league's own stretch). */
    scale: [number, number];
  };
  overall(r: Ratings): number;
  /** The slices of his two pies. Together they hold every attribute once. */
  pies: {
    skill: Slice[];
    body: Slice[];
    /**
     * How much of every limit is open whatever the slice, least and most (0…1), and the overall a build should reach with
     * everything at its limit. A cut the position's overall is hard on (a playmaking center) gets a softer set of
     * weaknesses, up to the most, so an unusual build is worth making (career/math.ts `softOf`).
     */
    soft?: { least: number; most: number; aim: number };
    /** The pies he picks from: percents in the slices' order. */
    sets: { skill: number[][]; body: number[][] };
    /** Badge id → the slice whose badge points pay for it (a skill slice's key, or "body"). */
    badges: Record<string, string>;
    /** Share of the full cost he may spend (default career/math.ts POOL_SHARE). */
    share?: number;
  };
  /** Spends the points for him, for this body and these pies. */
  fill(b: Build): Build;
  /** The archetype's name comes from how he cut his pies (before pies: from where the points went). */
  archetype(b: Build): { name: string; note: string };
  /** Markers beside a slider: what opens at which rating. */
  unlocks(k: string): { at: number; kind: "animation" | "badge" | "ability"; label: string }[];
  /** What an ability is worth at a rarity, in the game's own numbers. */
  effects(id: string, tier: number): AbilityEffect[];
  /** What fills the takeover meter fastest for a main ability from this slice. */
  fills(slice: string): string[];
  /** How long a takeover lasts at a rarity. */
  lasts(tier: number): string;
  /** Up to three real players this build plays like (names only). */
  like(b: Build): string[];
  /** Ready-made builds. `build` has a pie, and its points spent. */
  starters: { name: string; note: string; build: Build }[];
  /** A brand-new player's ratings for this build at this age (a high school senior, or a pro for the test drive). */
  start(b: Build, age: number): Ratings;
}

export interface BadgeDef {
  id: string;
  name: string;
  group: string;
  /** What it does, in plain words, without numbers. */
  note: string;
  /** How it is earned, in plain words ("Win contested catches"). */
  earn: string;
  kind: "skill" | "signature" | "character";
  positions?: CareerPos[];
  /** Index 0 = Bronze … 4 = Legend. */
  tiers: { need: Ratings; body?: Partial<Record<"minHt" | "maxHt" | "minWt" | "maxWt" | "minArm", number>>; text: string; xp: number }[];
  /** Loadout points it costs at each rarity. */
  cost: [number, number, number, number, number];
}

export interface AnimSet {
  id: string;
  /** What it replaces: one set is equipped per slot. */
  slot: string;
  slotName: string;
  name: string;
  need: Ratings;
  body?: BadgeDef["tiers"][number]["body"];
  /** The archetypes that can have it: any of these slices at least this big. A player made before pies only needs the ratings. */
  slice?: { any: string[]; pct: number };
  /** No rating needed (celebrations, entrances). */
  free?: boolean;
}

/** How a game's events turn into growth. The shared core applies it. */
export interface GrowthTable {
  /** Growth group (the `group` on a GrowthEvent) → attribute → share. */
  groups: Record<string, Record<string, number>>;
  /** Multiplier on growth at this age, and points a year the physical attributes lose (0 until decline). */
  age(pos: CareerPos, age: number): { gain: number; fade: number };
  /** Which attributes are "the body" and fade first. */
  physical: string[];
  /**
   * One lesson a game (arcade): all a game teaches goes to one rating he used, this much of it, and not a little to twenty. (Less than all of
   * it: a rating he uses lifts his overall more than the twenty small bits did.) Left out: this sport grows as it always has.
   */
  lesson?: number;
  /**
   * How he plays decides how fast he grows and how far (arcade: career/form.ts). `of`: what a lazy and a good thumb's games are worth at each position
   * (`GameResult.hand`). `pace`: what a lazy and a good game teach, against an ordinary one. `shut`: so many points before every ceiling stay shut to a
   * man in no form (`shutAt`: another number at a position). `weigh`: how much one game moves his form, by stage. `full`: this many plays are a whole game's say. Left out: it doesn't.
   */
  hand?: { of: Partial<Record<CareerPos, readonly [lazy: number, good: number]>>; pace: readonly [number, number]; shut: number; shutAt?: Partial<Record<CareerPos, number>>; weigh: Partial<Record<Stage, number>>; full: number };
}

export interface EngineKit {
  sport: CareerSport;
  tables: Partial<Record<CareerPos, BuilderTable>>;
  badges: BadgeDef[];
  anims: AnimSet[];
  growth: GrowthTable;
  /** A real player's badges, worked out from his ratings (id → tier). */
  badgesOf(pos: CareerPos, r: Ratings, body?: Partial<Body>): Record<string, Tier>;
}

// ---------------------------------------------------------------- a game

export type Level = "hs" | "college" | "pro";
export type GameMode = "full" | "moments" | "sim";

/** One team in a game. `roster` is in the engine's own player type (football: Player[], basketball: PPlayer[]). */
export interface Side {
  name: string;
  ab: string;
  c: string;
  c2: string;
  ovr: number;
  roster: unknown[];
}

/** What the world hands the engine to start a game. */
export interface GameAsk {
  /** His career was made with more injuries (lib/injuries-more.ts). */
  bumps?: true;
  /** Career: a night that isn't with his own club says which ("with the Oklahoma City Blue", "in Summer League"). */
  where?: string;
  /** A small line the story wants said in the game ("Sunny is in the corner"): once, early, never over the play. */
  note?: string;
  /** What that line asks of him: so many of a stat of his, or so many baskets / catches by one man from his passes. */
  aim?: GameAim;
  sport: CareerSport;
  mode: GameMode;
  level: Level;
  seed: number;
  /** A school game in the new look: the school rules (basketball: five fouls, a four-minute overtime in high school). */
  five?: true;
  player: CareerPlayer;
  us: Side;
  them: Side;
  home: boolean;
  /** His role today: starter or not, and the share of his side's snaps or minutes he gets (0…1). */
  role: {
    starter: boolean;
    share: number;
    /** When minutes are earned: about how many he can expect tonight, of how many, how many a hot night could make it, the share his rating alone gets him, and the man at his spot he is measured against. */
    mins?: number;
    of?: number;
    more?: number;
    base?: number;
    rival?: { name: string; ovr: number; mine: number; ahead: boolean };
  };
  /** 0…100. More trust = more of the game plan, audibles, the ball. */
  trust: number;
  /** How much teammates look for him, 0…100. */
  chem: number;
  /** One line for the screen before kick-off ("Rivalry week", "Scouts from 9 teams here"). */
  stakes?: string;
  /** It means more than most: a rival, a knock-out game, the play-offs, a title. */
  big?: boolean;
  /** He has said it is his last season, and this is his last game at home: after it he walks off alone, everybody on their feet (new look; only a picture). The story sets it. */
  lastHome?: true;
  /** Per-game targets the story or the coach set ("Throw for 250"). Stat key → number. */
  goals?: { k: string; v: number; t: string }[];
}

/** Something he did that grows a skill group. `amount` 1 = one ordinary good play. */
export interface GrowthEvent {
  group: string;
  amount: number;
}

/** One player's line in a box score, by the sport's stat keys (CONTRACT.md; kickers add `fgm`, `fga`, `xpm`, `xpa`). */
export interface BoxLine {
  id: string;
  name: string;
  pos: string;
  num?: string;
  me?: boolean;
  stats: Record<string, number>;
}
/** A game's box score: everyone on each side who did something. Whichever way the game was played, the lines add up. */
export interface BoxScore {
  us: BoxLine[];
  them: BoxLine[];
}
/** A teammate's season so far (or a finished one). */
export interface MateLine extends BoxLine {
  gp: number;
  /** Class year in school ("JR"), seasons in the league as a pro. */
  year?: string;
  ovr?: number;
}
/** One finished season's team, for looking back. */
export interface Squad {
  season: number;
  stage: Stage;
  team: string;
  ab: string;
  record: string;
  mates: MateLine[];
}

/**
 * One of "his guys": a teammate he plays well with (picked by the world, or starred by him), or his rival. The world
 * follows each one for the whole career: where he signs, what he does there, whether he is drafted and by whom.
 */
export interface Guy {
  id: string;
  name: string;
  pos: string;
  kind: "mate" | "rival";
  /** 0…100: how close the two of them are (a rival: how much the two of them have been through). */
  bond: number;
  /** He starred him himself (the world picked the others). */
  mine?: boolean;
  /** Recruiting stars while he is in high school. */
  stars?: number;
  ovr?: number;
  /** Where he is now, and whether that is his own team. */
  at: { stage: Stage; team: string; ab: string; with: boolean };
  /** His latest season in a line ("58 catches, 791 yards, 6 TD"). */
  line?: string;
  /** What has happened to him, oldest first. */
  log: { season: number; t: string }[];
  draft?: { year: number; round: number | null; pick: number | null; team: string };
  /** Out of football. */
  done?: boolean;
}
export interface GuysView {
  guys: Guy[];
  /** Teammates he could star right now, the ones he has done the most with first. */
  add: { id: string; name: string; pos: string; note: string }[];
  /** How many more he can star. */
  room: number;
}

/** What comes back from a game, however it was played. */
export interface GameResult {
  /** Career: the game's `where`, kept for a night played without its screen. */
  where?: string;
  /** Career: who it was against, kept the same way (the season's page names its best night). */
  foe?: string;
  mode: GameMode;
  won: boolean;
  score: [number, number];
  /** His own stat line, by the sport's stat keys (docs/career/CONTRACT.md lists them). */
  stats: Record<string, number>;
  /** 0…100, on his own job. */
  grade: number;
  /** Plays or possessions he was in. */
  plays: number;
  growth: GrowthEvent[];
  /** Badge id → progress earned this game. */
  badgeXp: Record<string, number>;
  /** Badge id → times it fired, for the list after the game. */
  fired: Record<string, number>;
  /**
   * Arcade, a game he played himself: how he answered what was asked of him, 0…1 on average, and over how many plays. Not what came of it, which is
   * his ratings and luck too. Growing follows it (math.ts `growFrom`).
   */
  hand?: { v: number; n: number };
  /** Football, a defender's own downs: what he did in them, by the league's stat keys. The league's vote reads these by its own men's scale (rebuild/awards.ts OWN). */
  own?: { pd: number; dint: number; tfl: number; sks: number; tk: number };
  /** Wear added, 0…10. */
  wear: number;
  injury?: { what: string; weeks: number };
  /** Things worth a headline or a scene, biggest first ("game-winning touchdown with 0:04 left"). `k` is a fact key. */
  moments: { k: string; text: string }[];
  /** The role he went into the game with, when minutes are earned (the shared core fills it in). */
  role?: GameAsk["role"];
  /** Did he meet each of `ask.goals`, in order. */
  goals?: boolean[];
  /** Both teams' box score. The world keeps it for the season and adds his teammates' lines to their totals. */
  box?: BoxScore;
  /** Basketball, arcade: what was seen on the floor, for the story (nba/engine/told.ts). Absent = not known. */
  story?: GameStory;
}

/** A stat of his (`stat`), or a teammate (`to`) who scores or catches from his passes: at least `min` of it. */
export interface GameAim {
  stat?: string;
  to?: string;
  min: number;
}

/** What a played game can tell the story about him. */
export interface GameStory {
  /** Teammates he passed to (and the story's own men, passed to or not): passes, baskets that came straight from them, their points, the man's minutes. Most passes first. */
  to?: { id: string; name: string; passes: number; scored: number; missed: number; pts: number; min: number }[];
  /** His team's shot in the last 24 seconds, the last of them. */
  last?: { id: string; name: string; mine: boolean; open: boolean; made: boolean; fromMe: boolean };
  /** Drives to the basket by the side he came down. */
  drives?: { left: number; right: number };
  /** His first shot of the night. */
  first?: { open: boolean; made: boolean };
  /** Football, a quarterback: whom he threw to on the snaps he played, and what became of it. Most passes first. */
  threw?: { id: string; name: string; passes: number; caught: number; yds: number; td: number }[];
  /** Was the small line's target done (`GameAsk.aim`)? Absent: there was none, or it was not seen. */
  aim?: boolean;
}

// ---------------------------------------------------------------- what the WORLD side supplies

export type Stage = "hs" | "college" | "predraft" | "pro" | "retired";

/** Something that happened, for the story engine, the reputation labels and the Legacy screens. Keys are listed in CONTRACT.md. */
export interface Fact {
  k: string;
  v?: number | string;
  /** Plain words, ready to show ("Named first-team all-conference"). */
  t?: string;
}

/** A fact with the season and the story step it happened in. The core adds these when it files one. */
export type FiledFact = Fact & { s: number; at: number };

/** One thing waiting for the person. The Home screen shows the first as the next thing to do. */
export interface Todo {
  /** Its answers are numbers: square tiles, several in a row, under the first one. */
  squares?: boolean;
  id: string;
  kind: "game" | "drill" | "choice" | "decision" | "combine" | "draft" | "contract" | "advance";
  title: string;
  note?: string;
  /** What that line asks of him: so many of a stat of his, or so many baskets / catches by one man from his passes. */
  aim?: GameAim;
  /** For choice/decision/contract: what he can pick. */
  options?: { id: string; label: string; note?: string; locked?: string; /** A school or team's color, when the option is one. */ c?: string; /** A few numbers to set side by side with the other options', the best of each marked. */ tiles?: { t: string; v: string; best?: boolean }[] }[];
  /** This many of the options are picked on one page, in order, with one button under them; each is then done as if picked alone. (`also`: an option that is done at once, alone.) */
  many?: { n: number; /** What the button says once he has picked. */ go: string; also?: string };
}

export interface Now {
  stage: Stage;
  /** The season's year, and a label for where in it he is ("Week 6", "Signing day", "Combine week"). */
  season: number;
  when: string;
  team: { name: string; ab: string; c: string; c2: string } | null;
  todos: Todo[];
}

export interface SeasonLine {
  season: number;
  stage: Stage;
  team: string;
  ab: string;
  /** Games played and started, then his stat totals by stat key. */
  gp: number;
  gs: number;
  stats: Record<string, number>;
  record: string;
  finish: string;
  awards: string[];
  ovr: number;
}

export interface Person {
  /** Role key the story uses: parent, hsCoach, coach, posCoach, rival, friend, agent, writer, voice, mentor, gm, owner. */
  role: string;
  name: string;
  /** 0…100 where it applies. */
  trust?: number;
  note?: string;
  /** What that line asks of him: so many of a stat of his, or so many baskets / catches by one man from his passes. */
  aim?: GameAim;
}

export interface DraftView {
  /** 0…100. */
  grade: number;
  /** Where the draft world has him today: overall pick range, or null for undrafted. */
  proj: [number, number] | null;
  /** The weekly graph: projected pick by week. */
  line: { when: string; pick: number | null }[];
  /** What is helping and hurting, in plain words. */
  up: string[];
  down: string[];
  /** Teams showing interest, most first. */
  teams: { name: string; ab: string; c: string; why: string }[];
}

export interface DraftPick {
  round: number;
  pick: number;
  team: string;
  ab: string;
  c: string;
  name: string;
  pos: string;
  from: string;
  /** This pick is him. */
  me?: boolean;
  /** One line from the broadcast. */
  say?: string;
  traded?: string;
}

export interface GearSlot {
  k: string;
  name: string;
  group: string;
  kind: "pick" | "color";
  options?: { id: string; name: string; locked?: string }[];
}

/**
 * Everything around the games for one sport. The world is the sport's own JSON (kept inside the career
 * save untouched); the shared screens only ever go through these functions. All pure and seeded: the
 * same world and the same action always give the same next world.
 */
export interface WorldKit<W = unknown> {
  sport: CareerSport;
  /** Backgrounds to pick at creation. */
  origins: { id: string; name: string; note: string }[];
  /** `year` = the fall his senior year of high school starts (`startYear`). The real league's year is never shifted or relabeled to fit him. */
  create(input: { player: CareerPlayer; seed: number; year: number }): W;
  now(w: W, p: CareerPlayer): Now;
  /** Do a todo that is not a game (a choice with its option, a drill with its score 0…100, "advance"). */
  act(w: W, p: CareerPlayer, todo: string, input?: { option?: string; score?: number; /** The week's answers do what they say, in what he is shown (week.ts). */ show?: boolean }): Step<W>;
  /** The game a "game" todo stands for. */
  ask(w: W, p: CareerPlayer, todo: string, mode: GameMode, o?: { earn?: boolean }): GameAsk;
  /** A game's result from ratings alone (mode "sim"). */
  sim(ask: GameAsk): GameResult;
  /** Take a finished game into the world. */
  played(w: W, p: CareerPlayer, todo: string, result: GameResult): Step<W>;
  season(w: W, p: CareerPlayer): SeasonView;
  history(w: W): SeasonLine[];
  people(w: W): Person[];
  /** His teams in finished seasons, oldest first: who he played with and what they did. */
  squads?(w: W): Squad[];
  /** A contract to talk over (lib/career/talks.ts). His taps are kept with `act(w, p, "p:talk", { option: JSON.stringify(acts) })`, signing is `"p:talk-sign"`. */
  talks?(w: W, p: CareerPlayer): { facts: import("./talks").Facts; rules: import("./talks").Rules; acts: import("./talks").Act[] } | null;
  /** His guys (teammates and rivals the world follows). Star one with `act(w, p, "guy:star", { option: id })`, let one go with `"guy:drop"`. */
  guys?(w: W, p: CareerPlayer): GuysView;
  draft(w: W, p: CareerPlayer): DraftView | null;
  /** Draft night, pick by pick, once it has happened. */
  draftNight(w: W): DraftPick[] | null;
  gear: GearSlot[];
  /** The sport's own scenes (docs/career/STORY.md). Load them lazily if they're large. */
  scenes?: Scene[];
  /** How good his staff is with each growth group (the keys of `GrowthTable.groups`): 1 = ordinary, about 0.8 to 1.3. */
  coaching?(w: W): Record<string, number>;
  /** How far he is to his next training point, 0…1 (a sport that gives them in parts). */
  toward?(w: W): number;
  /** That much of a training point on top (0…1), and the whole ones it made. */
  give?(w: W, part: number): { world: W; points: number };
  /** The story changed how a coach feels about him (−100…100 step, usually 3 to 8). Move that coach's trust by about a third of it. */
  nudge?(w: W, who: "coach" | "posCoach", by: number): W;
  /** A save just read from the phone, before anybody sees it: what is mended in every career (numbers.ts). Changes `w` itself; a second time changes nothing. */
  mend?(w: W, p: CareerPlayer): void;
  /** What goes on the shelf card for this career. */
  card(w: W, p: CareerPlayer): { team: string; ab: string; c: string; c2: string; when: string; line: string };
}

/** What comes back from anything that moves the world on. The core applies `player` changes and files the facts. */
export interface Step<W> {
  world: W;
  facts: Fact[];
  /** Changes to the player the world decides (age at a new season, wear from rest, training points, a ceiling raise). */
  player?: { age?: number; wear?: number; points?: number; breaks?: number; num?: string; /** What kind of prospect his play has made him, and how many times more people follow him for it (prospect.ts). */ origin?: string; fans?: number };
  /** Small lines to show right away ("Coach moved you up to second on the depth chart"). */
  notes?: string[];
  /** Games of his that were simmed inside this step (skipping ahead), in order. The core grows him and his badges from each; their wear is ignored because `player.wear` is already final. */
  results?: GameResult[];
}

export interface SeasonView {
  schedule: { when: string; vs: string; ab: string; home: boolean; result?: string; won?: boolean; next?: boolean; /** The box score of a finished game he was in. */ box?: BoxScore }[];
  /** Everyone on his team with a stat this season, him included. */
  team?: MateLine[];
  /** His totals this season by stat key. */
  stats: Record<string, number>;
  /** Where the team stands, in a line, and a short table if there is one. */
  standing: string;
  table?: { name: string; ab: string; rec: string; me?: boolean }[];
  /** High school's colleges, those with an offer first (new offers rule): shown as a board in place of the plain table. */
  board?: { name: string; c: string; offer: boolean; word: string; sub?: string; me?: boolean }[];
  /** What that table is, when it isn't the standings. */
  tableName?: string;
  /** The depth chart at his position, first to last. He is always on it; `at` is his place when it isn't the next one down. */
  depth: { name: string; ovr: number; year: string; me?: boolean; at?: number }[];
  /** What his place means, in a line ("You start.", "You're on the practice squad."). */
  spot?: string;
  trust: { who: string; v: number }[];
  awards: { name: string; odds: string }[];
}

// ---------------------------------------------------------------- when it all happens

/**
 * A career happens today. The earliest he can be drafted is the next real draft (made in December 2026: 2027), so his
 * first pro season is with the real players on the real rosters. High school and college are counted back from there.
 * Football leaves school after three college seasons, basketball after one.
 */
export function nextDraft(sport: CareerSport, today: Date): number {
  // The draft is in late April (football) and late June (basketball); after it, "next" is a year on.
  return today.getFullYear() + (today.getMonth() >= (sport === "nfl" ? 4 : 6) ? 1 : 0);
}
/** The fall his senior year of high school starts, for a draft in `draft`: what the core passes to `WorldKit.create` as `year`. */
export const startYear = (sport: CareerSport, draft: number): number => draft - (sport === "nfl" ? 4 : 2);

// ---------------------------------------------------------------- the save

export interface CareerSave<W = unknown> {
  /** Draft night happened and he hasn't seen it through: it opens again with the career. */
  nightDue?: boolean;
  /** A new career's opening is still to come (components/career/arrival.tsx). */
  arrive?: boolean;
  v: 1;
  sport: CareerSport;
  slot: number;
  seed: number;
  created: number;
  updated: number;
  player: CareerPlayer;
  world: W;
  /** Every fact so far, in order, with the season it happened in. The story, the labels and Legacy all read this. */
  facts: FiledFact[];
  /** The story engine's own state (scenes seen, flags, relationships). Main chat owns it. */
  story: StoryState;
  /** Gear he has earned and been told about (gear-open.ts). Missing in older careers: they are told once. */
  gearTold?: string[];
  /** Full, Light or Off. */
  storyMode: "full" | "light" | "off";
  /** The new story (career/tale). Missing in every career made before it: those play exactly as before. */
  tale?: TaleState;
  /** Made under the harder rule for a hung number (tunnel.ts). */
  strictNumber?: true;
  /** The man retired before this one was started, and what of him has been heard (before.ts). */
  before?: import("./before").Before & { heard?: string[] };
}
