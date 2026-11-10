/**
 * Becoming a Baller: the key game (NBA prototype). A key game is a handful of
 * "spots" pulled from a close game against a real team-season. Each spot
 * offers three options whose odds come from your skills against the real
 * defender (or real shooter) on the floor; a timing meter picks where inside
 * that option's range the roll lands. Pure and seeded: the same player,
 * matchup, seed, choices and timings always give the same game.
 */
import { makeRng, mixSeed, type Rng } from "../rng";
import { player, row, rowStat, teamOf, teamSeason, type PackIndex, type PackRow } from "../pack";

/** The ten Build-a-Baller skills, 1–99. */
export type BallerSkills = {
  scoring: number;
  efficiency: number;
  three: number;
  ft: number;
  playmaking: number;
  security: number;
  boards: number;
  steals: number;
  blocks: number;
  motor: number;
};
export type SkillKey = keyof BallerSkills;

export const SKILL_LABEL: Record<SkillKey, string> = {
  scoring: "Scoring",
  efficiency: "Efficiency",
  three: "Three-Point",
  ft: "Free Throw",
  playmaking: "Playmaking",
  security: "Ball Security",
  boards: "Rebounding",
  steals: "Steals",
  blocks: "Blocks",
  motor: "Motor",
};

export type Archetype = "floor" | "sniper" | "scorer" | "twoway" | "glass";

/** Starting points for the prototype; the full mode uses the wheel. */
export const ARCHETYPES: Array<{ key: Archetype; label: string; blurb: string; skills: BallerSkills }> = [
  { key: "floor", label: "Floor General", blurb: "Runs the offense, finds the open man", skills: { scoring: 74, efficiency: 72, three: 76, ft: 84, playmaking: 92, security: 86, boards: 48, steals: 78, blocks: 30, motor: 82 } },
  { key: "sniper", label: "Sharpshooter", blurb: "Deep range, money at the line", skills: { scoring: 80, efficiency: 82, three: 95, ft: 92, playmaking: 64, security: 74, boards: 44, steals: 58, blocks: 34, motor: 78 } },
  { key: "scorer", label: "Three-Level Scorer", blurb: "Gets a bucket from anywhere", skills: { scoring: 94, efficiency: 84, three: 80, ft: 86, playmaking: 70, security: 68, boards: 58, steals: 60, blocks: 46, motor: 86 } },
  { key: "twoway", label: "Two-Way Wing", blurb: "Locks up the best scorer, runs the floor", skills: { scoring: 78, efficiency: 76, three: 74, ft: 76, playmaking: 66, security: 72, boards: 66, steals: 92, blocks: 70, motor: 94 } },
  { key: "glass", label: "Glass Cleaner", blurb: "Owns the paint on both ends", skills: { scoring: 76, efficiency: 90, three: 34, ft: 62, playmaking: 58, security: 74, boards: 95, steals: 54, blocks: 92, motor: 84 } },
];

export function overallOf(s: BallerSkills): number {
  // Weights roughly follow how much each skill tracks real value (builder.skillWeights does this from the data).
  const w: Record<SkillKey, number> = { scoring: 1.5, efficiency: 1.3, three: 1, ft: 0.5, playmaking: 1.2, security: 0.7, boards: 1, steals: 0.8, blocks: 0.8, motor: 1.2 };
  let num = 0;
  let den = 0;
  for (const k of Object.keys(w) as SkillKey[]) {
    num += w[k] * s[k];
    den += w[k];
  }
  // Stretch so a strong all-round build reads 85–95, like the builder's overall.
  return Math.max(40, Math.min(99, Math.round(40 + ((num / den - 40) / 60) * 59)));
}

// ---------------------------------------------------------------- matchup

export interface Matchup {
  season: number;
  /** Your team-season and the opponent's. */
  myTs: number;
  oppTs: number;
  home: boolean;
}

/** A real NBA player on the floor in this game. */
export interface Court {
  p: number;
  row: number;
  name: string;
  pos: string;
  /** Season numbers used in the odds. */
  ppg: number;
  tpPct: number;
  /** 1–99 ratings inside his season (players with 500+ minutes). */
  perimD: number;
  interiorD: number;
  shooting: number;
}

const minRows = new WeakMap<PackIndex, Map<number, PackRow[]>>();

function seasonPool(index: PackIndex, season: number): PackRow[] {
  let bySeason = minRows.get(index);
  if (!bySeason) {
    bySeason = new Map();
    minRows.set(index, bySeason);
  }
  const hit = bySeason.get(season);
  if (hit) return hit;
  const list: PackRow[] = [];
  for (const ts of index.tsBySeason.get(season) ?? []) {
    for (const r of index.byTeamSeason[ts] ?? []) {
      const pr = row(index, r);
      if (rowStat(pr, "min") >= 500) list.push(pr);
    }
  }
  bySeason.set(season, list);
  return list;
}

function pctRank(values: readonly number[], x: number): number {
  if (values.length < 2) return 50;
  let below = 0;
  for (const v of values) if (v < x) below++;
  return Math.max(1, Math.min(99, Math.round(1 + (98 * below) / (values.length - 1))));
}

const per36 = (r: PackRow, col: string) => (rowStat(r, col) * 36) / Math.max(1, rowStat(r, "min"));
const perimRaw = (r: PackRow) => per36(r, "stl") * 2 - per36(r, "pf") * 0.35 + per36(r, "drb") * 0.1;
const interiorRaw = (r: PackRow) => per36(r, "blk") * 2 + per36(r, "drb") * 0.35;
const shootRaw = (r: PackRow) => {
  const att = rowStat(r, "tpa");
  return att >= 60 ? (rowStat(r, "tpm") / att) * 100 + Math.min(4, per36(r, "tpm")) : 20;
};

export function courtPlayer(index: PackIndex, rowIdx: number): Court {
  const r = row(index, rowIdx);
  const season = teamSeason(index, r.ts).s;
  const pool = seasonPool(index, season);
  const pl = player(index, r.p);
  const tpa = rowStat(r, "tpa");
  return {
    p: r.p,
    row: rowIdx,
    name: pl.n,
    pos: pl.p || "F",
    ppg: rowStat(r, "pts") / Math.max(1, rowStat(r, "gp")),
    tpPct: tpa >= 30 ? rowStat(r, "tpm") / tpa : 0.3,
    perimD: pctRank(pool.map(perimRaw), perimRaw(r)),
    interiorD: pctRank(pool.map(interiorRaw), interiorRaw(r)),
    shooting: pctRank(pool.map(shootRaw), shootRaw(r)),
  };
}

/** The real rotation of a team-season, most minutes first. */
export function rotation(index: PackIndex, tsIdx: number, size = 8): Court[] {
  return [...(index.byTeamSeason[tsIdx] ?? [])]
    .filter((i) => rowStat(row(index, i), "gp") >= 10)
    .sort((a, b) => rowStat(row(index, b), "min") - rowStat(row(index, a), "min"))
    .slice(0, size)
    .map((i) => courtPlayer(index, i));
}

/** A random matchup between two different real teams in one finished season (2003 on: the deep end of the data). */
export function randomMatchup(index: PackIndex, seed: number): Matchup {
  const rng = makeRng(mixSeed(seed, "matchup"));
  const seasons = index.fullSeasons.filter((s) => s >= 2003);
  const season = rng.pick(seasons.length ? seasons : index.fullSeasons);
  const list = rng.shuffle(index.tsBySeason.get(season) ?? []);
  const myTs = list[0] ?? 0;
  const oppTs = list[1] ?? myTs;
  return { season, myTs, oppTs, home: rng.next() < 0.5 };
}

// ---------------------------------------------------------------- spots

export type SpotKind = "iso" | "pnr" | "break" | "defense" | "board" | "clutch";

export interface SpotOption {
  key: string;
  label: string;
  /** Short line under the label: what decides it. */
  detail: string;
  /** Odds range, 0–1. The timing meter picks the point inside it. */
  lo: number;
  hi: number;
  /** Points your team scores on a make (defense/board: points saved, 0). */
  value: number;
}

export interface Spot {
  id: number;
  kind: SpotKind;
  quarter: number;
  clock: string;
  /** Score before the spot (yours, theirs). */
  me: number;
  opp: number;
  title: string;
  /** The real opponent on you (offense) or the one you're guarding (defense). */
  rival: Court;
  /** A real teammate in the play, when there is one. */
  mate: Court | null;
  options: SpotOption[];
}

export interface SpotResult {
  option: string;
  timing: number;
  chance: number;
  made: boolean;
  /** Your team's points from this spot (and points the opponent scored on a failed stop). */
  pts: number;
  oppPts: number;
  /** What you put in the box score. */
  stat: Partial<Record<"pts" | "ast" | "reb" | "stl" | "blk" | "tov" | "tpm" | "tpa" | "fgm" | "fga" | "ftm" | "fta", number>>;
  line: string;
}

export interface KeyGameConfig {
  skills: BallerSkills;
  name: string;
  number: string;
  matchup: Matchup;
  seed: number;
}

export interface KeyGame {
  config: KeyGameConfig;
  spots: Spot[];
  /** Score the game would reach before the final spot, before any spot result. */
  baseMe: number;
  baseOpp: number;
}

const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** Odds from a skill against a rating: 50 vs 50 sits at `base`, every 10 points of gap moves it ~5. */
function odds(base: number, skill: number, against: number, swing = 0.5): { lo: number; hi: number } {
  const mid = clamp(base + ((skill - against) / 100) * swing, 0.06, 0.9);
  const spread = 0.07 + 0.04 * (1 - Math.abs(mid - 0.5) * 2);
  return { lo: clamp(mid - spread, 0.03, 0.95), hi: clamp(mid + spread, 0.05, 0.97) };
}

function teamPpg(index: PackIndex, ts: number): { pf: number; pa: number } {
  const t = teamSeason(index, ts);
  const g = Math.max(1, t.g || t.w + t.l);
  return { pf: t.pf / g, pa: t.pa / g };
}

const SPOT_PLAN: Array<{ kind: SpotKind; quarter: number; clock: string; share: number }> = [
  { kind: "iso", quarter: 1, clock: "5:42", share: 0.16 },
  { kind: "defense", quarter: 2, clock: "3:10", share: 0.42 },
  { kind: "pnr", quarter: 3, clock: "7:55", share: 0.58 },
  { kind: "board", quarter: 3, clock: "0:48", share: 0.74 },
  { kind: "break", quarter: 4, clock: "4:21", share: 0.88 },
  { kind: "clutch", quarter: 4, clock: "0:11", share: 0.995 },
];

function guardFor(opp: Court[], kind: SpotKind, rng: Rng): Court {
  const fallback = opp[0] as Court;
  if (kind === "board" || kind === "pnr") {
    const bigs = opp.filter((c) => c.pos === "C" || c.pos === "PF");
    return bigs.length ? rng.pick(bigs.slice(0, 2)) : fallback;
  }
  if (kind === "defense") {
    // You guard their go-to scorer.
    return [...opp].sort((a, b) => b.ppg - a.ppg)[0] ?? fallback;
  }
  const wings = opp.filter((c) => c.pos !== "C");
  const pool = (wings.length ? wings : opp).slice(0, 4);
  // Late, the best perimeter defender takes you.
  if (kind === "clutch") return [...pool].sort((a, b) => b.perimD - a.perimD)[0] ?? fallback;
  return rng.pick(pool);
}

function shooterOn(mine: Court[]): Court | null {
  const shooters = mine.filter((c) => c.tpPct > 0.3).sort((a, b) => b.shooting - a.shooting);
  return shooters[0] ?? mine[0] ?? null;
}

function bigOn(mine: Court[]): Court | null {
  return mine.find((c) => c.pos === "C") ?? mine.find((c) => c.pos === "PF") ?? null;
}

function optionsFor(kind: SpotKind, s: BallerSkills, rival: Court, mate: Court | null): SpotOption[] {
  const mateShoot = mate ? mate.shooting : 50;
  switch (kind) {
    case "iso":
      return [
        { key: "pull3", label: "Pull-up three", detail: `Your Three-Point ${s.three} vs his D ${rival.perimD}`, ...odds(0.36, s.three, rival.perimD, 0.42), value: 3 },
        { key: "drive", label: "Attack the rim", detail: `Your Scoring ${s.scoring} vs his D ${rival.perimD}`, ...odds(0.5, (s.scoring + s.efficiency) / 2, rival.perimD, 0.5), value: 2 },
        { key: "mid", label: "Step-back middy", detail: `Your Efficiency ${s.efficiency} vs his D ${rival.perimD}`, ...odds(0.44, s.efficiency, rival.perimD, 0.45), value: 2 },
      ];
    case "pnr":
      return [
        { key: "lob", label: mate ? `Lob to ${short(mate.name)}` : "Lob to the roller", detail: `Your Playmaking ${s.playmaking} vs ${short(rival.name)}'s rim D ${rival.interiorD}`, ...odds(0.56, s.playmaking, rival.interiorD, 0.5), value: 2 },
        { key: "float", label: "Floater over the big", detail: `Your Scoring ${s.scoring} vs rim D ${rival.interiorD}`, ...odds(0.44, s.scoring, rival.interiorD, 0.45), value: 2 },
        { key: "reject", label: "Reject the screen, pull up", detail: `Your Three-Point ${s.three}`, ...odds(0.35, s.three, 55, 0.42), value: 3 },
      ];
    case "break":
      return [
        { key: "finish", label: "Finish it yourself", detail: `Your Efficiency ${s.efficiency} and Motor ${s.motor}`, ...odds(0.64, (s.efficiency + s.motor) / 2, rival.interiorD, 0.4), value: 2 },
        { key: "trail", label: "Pull up in transition", detail: `Your Three-Point ${s.three}`, ...odds(0.38, s.three, 45, 0.42), value: 3 },
        { key: "dish", label: mate ? `Drop it to ${short(mate.name)}` : "Drop it off", detail: `Your Playmaking ${s.playmaking}`, ...odds(0.6, s.playmaking, rival.perimD, 0.4), value: 2 },
      ];
    case "defense":
      return [
        { key: "lock", label: "Stay in front", detail: `Your Motor ${s.motor} vs his scoring`, ...odds(0.52, s.motor, rival.shooting, 0.5), value: 0 },
        { key: "jump", label: "Jump the passing lane", detail: `Your Steals ${s.steals}`, ...odds(0.34, s.steals, 55, 0.55), value: 2 },
        { key: "wall", label: "Funnel him to the rim", detail: `Your Blocks ${s.blocks}`, ...odds(0.42, s.blocks, rival.shooting, 0.5), value: 0 },
      ];
    case "board":
      return [
        { key: "box", label: "Box out", detail: `Your Rebounding ${s.boards} vs ${short(rival.name)}`, ...odds(0.6, s.boards, rival.interiorD, 0.5), value: 0 },
        { key: "crash", label: "Crash for the tip-in", detail: `Your Rebounding ${s.boards} and Motor ${s.motor}`, ...odds(0.3, (s.boards + s.motor) / 2, rival.interiorD, 0.5), value: 2 },
        { key: "leak", label: "Leak out early", detail: `Your Motor ${s.motor}`, ...odds(0.4, s.motor, 50, 0.4), value: 2 },
      ];
    case "clutch":
      return [
        { key: "pull3", label: "Pull-up three", detail: `Your Three-Point ${s.three} vs his D ${rival.perimD}`, ...odds(0.34, s.three, rival.perimD, 0.45), value: 3 },
        { key: "drive", label: "Drive and draw contact", detail: `Your Scoring ${s.scoring}, then Free Throw ${s.ft}`, ...odds(0.48, s.scoring, rival.perimD, 0.5), value: 2 },
        { key: "kick", label: mate ? `Find ${short(mate.name)} in the corner` : "Kick to the corner", detail: `Your Playmaking ${s.playmaking}, his shot ${mateShoot}`, ...odds(0.38, (s.playmaking + mateShoot) / 2, rival.perimD, 0.4), value: 3 },
      ];
  }
}

export function short(name: string): string {
  const parts = name.split(" ").filter(Boolean);
  return parts.length > 1 ? parts.slice(1).join(" ") : name;
}

function spotTitle(kind: SpotKind, rival: Court, deficit: number): string {
  const r = short(rival.name);
  switch (kind) {
    case "iso":
      return `${r} picks you up on the wing. Clear-out.`;
    case "pnr":
      return `High screen, and ${r} drops back to protect the rim.`;
    case "break":
      return "Long rebound, you've got the ball on the run.";
    case "defense":
      return `${r} calls for it. You're on him.`;
    case "board":
      return `Shot goes up. ${r} is battling you on the glass.`;
    case "clutch":
      return deficit > 0 ? `Down ${deficit}. Last possession. ${r} is on you.` : deficit === 0 ? `Tied. Last shot. ${r} is on you.` : `Up ${-deficit}. They need a stop; you need a bucket.`;
  }
}

/** Builds the whole key game up front: the score script and every spot. */
export function buildKeyGame(index: PackIndex, config: KeyGameConfig): KeyGame {
  const rng = makeRng(mixSeed(config.seed, "key-game"));
  const { myTs, oppTs } = config.matchup;
  const mine = rotation(index, myTs);
  const opp = rotation(index, oppTs);
  const me = teamPpg(index, myTs);
  const them = teamPpg(index, oppTs);
  const ovr = overallOf(config.skills);
  // Expected opponent score: their offense against your defense, a little lower the better you are.
  const expOpp = (them.pf + me.pa) / 2 - (ovr - 75) * 0.04;
  // A key game is the close one of the stretch: the script ends inside a possession.
  const baseOpp = Math.round(expOpp + rng.normal() * 4);
  const baseMe = baseOpp + rng.pick([-3, -3, -2, -2, -1, -1, 0, 1]);
  const spots: Spot[] = SPOT_PLAN.map((plan, id) => {
    const rival = guardFor(opp, plan.kind, rng);
    const mate = plan.kind === "pnr" ? bigOn(mine) : plan.kind === "clutch" || plan.kind === "break" ? shooterOn(mine) : null;
    const meNow = Math.round(baseMe * plan.share + (plan.kind === "clutch" ? 0 : rng.normal() * 2));
    const oppNow = Math.round(baseOpp * plan.share + (plan.kind === "clutch" ? 0 : rng.normal() * 2));
    return {
      id,
      kind: plan.kind,
      quarter: plan.quarter,
      clock: plan.clock,
      me: meNow,
      opp: oppNow,
      title: spotTitle(plan.kind, rival, oppNow - meNow),
      rival,
      mate,
      options: optionsFor(plan.kind, config.skills, rival, mate),
    };
  });
  return { config, spots, baseMe, baseOpp };
}

/** 0 (worst timing) – 1 (perfect) from where the needle stopped (0–1, perfect at 0.5). */
export function timingQuality(needle: number): number {
  return clamp(1 - Math.abs(clamp(needle, 0, 1) - 0.5) * 2, 0, 1);
}

export function chanceFor(option: SpotOption, timing: number): number {
  return option.lo + (option.hi - option.lo) * clamp(timing, 0, 1);
}

/** Resolves one spot. The roll is seeded by the game seed and the spot, so a replay gives the same result. */
export function resolveSpot(game: KeyGame, spotId: number, optionKey: string, timing: number): SpotResult {
  const spot = game.spots[spotId];
  if (!spot) throw new Error("No such spot.");
  const option = spot.options.find((o) => o.key === optionKey);
  if (!option) throw new Error("No such option.");
  const rng = makeRng(mixSeed(mixSeed(game.config.seed, `spot-${spotId}`), optionKey));
  const chance = chanceFor(option, timing);
  const made = rng.next() < chance;
  const r = short(spot.rival.name);
  const mate = spot.mate ? short(spot.mate.name) : "your teammate";
  const s = game.config.skills;
  const res: SpotResult = { option: optionKey, timing, chance, made, pts: 0, oppPts: 0, stat: {}, line: "" };
  const shot = (three: boolean, pts: number, text: string, miss: string) => {
    res.stat.fga = 1;
    if (three) res.stat.tpa = 1;
    if (made) {
      res.pts = pts;
      res.stat.pts = pts;
      res.stat.fgm = 1;
      if (three) res.stat.tpm = 1;
      res.line = text;
    } else res.line = miss;
  };
  switch (`${spot.kind}:${optionKey}`) {
    case "iso:pull3":
    case "clutch:pull3":
      shot(true, 3, `Splash. Pull-up three right over ${r}.`, `Off the back iron. ${r} stayed with you.`);
      break;
    case "iso:drive":
      shot(false, 2, `Blew by ${r} and finished at the rim.`, `${r} cut you off and you lost the angle.`);
      break;
    case "iso:mid":
    case "pnr:reject":
    case "break:trail":
      shot(optionKey !== "mid", optionKey === "mid" ? 2 : 3, optionKey === "mid" ? `Step-back middy, all net.` : `Pulled up and buried it.`, `Rimmed out.`);
      break;
    case "pnr:float":
      shot(false, 2, `Floater kisses off the glass over ${r}.`, `${r} got a hand on it.`);
      if (!made && rng.next() < 0.4) res.line = `Rejected. ${r} swatted it.`;
      break;
    case "pnr:lob":
    case "break:dish":
      if (made) {
        res.pts = 2;
        res.stat.ast = 1;
        res.line = optionKey === "lob" ? `Perfect lob. ${mate} throws it down.` : `Dropped it to ${mate} for the easy two.`;
      } else {
        res.stat.tov = rng.next() < 0.6 ? 1 : 0;
        res.line = res.stat.tov ? `${r} read it and picked it off.` : `${mate} couldn't finish.`;
      }
      break;
    case "break:finish":
      shot(false, 2, `Up and under. Easy two on the break.`, `Blew the layup in traffic.`);
      if (made && rng.next() < s.ft / 260) {
        res.pts = 3;
        res.stat.pts = 3;
        res.stat.fta = 1;
        res.stat.ftm = 1;
        res.line = "And one. Finished through contact and hit the free throw.";
      }
      break;
    case "clutch:drive": {
      res.stat.fga = 1;
      if (made) {
        // Drew the foul: two free throws, each at your FT skill.
        const p = clamp(0.5 + s.ft / 220, 0.55, 0.95);
        const a = rng.next() < p;
        const b = rng.next() < p;
        res.stat.fga = 0;
        res.stat.fta = 2;
        res.stat.ftm = Number(a) + Number(b);
        res.pts = res.stat.ftm;
        res.stat.pts = res.pts;
        res.line = res.pts === 2 ? "Drew the foul. Two free throws, both down." : res.pts === 1 ? "Drew the foul. Split the pair." : "Drew the foul and missed them both.";
      } else res.line = `${r} stayed vertical. Tough miss.`;
      break;
    }
    case "clutch:kick":
      if (made) {
        res.pts = 3;
        res.stat.ast = 1;
        res.line = `Drew two and found ${mate} in the corner. Bang.`;
      } else res.line = `${mate} got a clean look and missed it.`;
      break;
    case "defense:lock":
    case "defense:wall":
      if (made) {
        if (optionKey === "wall" && rng.next() < s.blocks / 180) {
          res.stat.blk = 1;
          res.line = `Sent ${r}'s shot into the third row.`;
        } else res.line = `Stayed in front. ${r} forced a bad shot.`;
      } else {
        res.oppPts = rng.next() < 0.35 ? 3 : 2;
        res.line = `${r} got loose and scored ${res.oppPts}.`;
      }
      break;
    case "defense:jump":
      if (made) {
        res.stat.stl = 1;
        res.pts = 2;
        res.stat.pts = 2;
        res.stat.fgm = 1;
        res.stat.fga = 1;
        res.line = "Jumped the lane, picked it, and took it the other way.";
      } else {
        res.oppPts = rng.next() < 0.5 ? 3 : 2;
        res.line = `Gambled and lost. ${r} scored ${res.oppPts}.`;
      }
      break;
    case "board:box":
      if (made) {
        res.stat.reb = 1;
        res.line = `Sealed ${r} off and grabbed the board.`;
      } else {
        res.oppPts = 2;
        res.line = `${r} out-muscled you for the putback.`;
      }
      break;
    case "board:crash":
      if (made) {
        res.stat.reb = 1;
        res.pts = 2;
        res.stat.pts = 2;
        res.stat.fgm = 1;
        res.stat.fga = 1;
        res.line = "Flew in for the tip-in.";
      } else {
        res.oppPts = rng.next() < 0.5 ? 2 : 0;
        res.line = res.oppPts ? "Got caught in the crowd. They ran it out for two." : "Couldn't get a hand on it.";
      }
      break;
    case "board:leak":
      if (made) {
        res.pts = 2;
        res.stat.pts = 2;
        res.stat.fgm = 1;
        res.stat.fga = 1;
        res.line = "Leaked out early. Outlet pass, easy dunk.";
      } else {
        res.oppPts = 2;
        res.line = `Left too soon. ${r} cleaned it up and scored.`;
      }
      break;
    default:
      res.line = made ? "Got it done." : "Came up empty.";
  }
  return res;
}

/**
 * How earlier spots moved the game: each spot counts against what an average
 * outcome would have been (offense ~1.2 points, a stop ~1.1 allowed), so the game
 * stays close but every make and miss shows on the scoreboard.
 */
export function liveScore(game: KeyGame, results: readonly SpotResult[]): { dMe: number; dOpp: number } {
  let dMe = 0;
  let dOpp = 0;
  results.forEach((r, i) => {
    const kind = game.spots[i]?.kind;
    if (kind === "defense" || kind === "board") {
      dOpp += r.oppPts - 1.1;
      dMe += r.pts;
    } else {
      dMe += r.pts - 1.2;
      dOpp += r.oppPts;
    }
  });
  return { dMe: Math.round(dMe), dOpp: Math.round(dOpp) };
}

/** Scoreboard before a spot, after the spots already played. */
export function scoreBefore(game: KeyGame, spotId: number, results: readonly SpotResult[]): { me: number; opp: number } {
  const spot = game.spots[spotId];
  if (!spot) return { me: game.baseMe, opp: game.baseOpp };
  const d = liveScore(game, results.slice(0, spotId));
  if (spot.kind === "clutch") return { me: game.baseMe + d.dMe, opp: game.baseOpp + d.dOpp };
  return { me: Math.max(0, spot.me + d.dMe), opp: Math.max(0, spot.opp + d.dOpp) };
}

/** The situation line for a spot at the live score (the last spot's wording depends on it). */
export function spotLine(spot: Spot, me: number, opp: number): string {
  return spot.kind === "clutch" ? spotTitle("clutch", spot.rival, opp - me) : spot.title;
}

export interface FinalLine {
  pts: number;
  reb: number;
  ast: number;
  stl: number;
  blk: number;
  tov: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  ftm: number;
  fta: number;
  min: number;
}

export interface KeyGameResult {
  me: number;
  opp: number;
  won: boolean;
  overtime: boolean;
  line: FinalLine;
  /** 0–10. */
  grade: number;
  headline: string;
}

/** The rest of your night outside the spots, from your skills (seeded). */
function restOfNight(s: BallerSkills, rng: Rng): FinalLine {
  const n = (base: number, skill: number, scale: number) => Math.max(0, Math.round(base + (skill / 100) ** 1.4 * scale + rng.normal() * scale * 0.18));
  const min = Math.round(30 + (s.motor / 100) * 8 + rng.normal() * 2);
  const tpa = n(0, s.three, 8);
  const tpm = Math.round(tpa * clamp(0.22 + s.three / 400, 0.2, 0.46));
  const fga = Math.max(tpa + 4, n(6, s.scoring, 12));
  const fgm = Math.max(tpm, Math.round((fga - tpa) * clamp(0.38 + s.efficiency / 600, 0.38, 0.58)) + tpm);
  const fta = n(1, s.scoring, 6);
  const ftm = Math.round(fta * clamp(0.5 + s.ft / 220, 0.55, 0.93));
  return {
    pts: (fgm - tpm) * 2 + tpm * 3 + ftm,
    reb: n(2, s.boards, 9),
    ast: n(1, s.playmaking, 8),
    stl: n(0, s.steals, 2),
    blk: n(0, s.blocks, 2.4),
    tov: Math.max(0, Math.round(1 + (1 - s.security / 100) * 3 + rng.normal() * 0.6)),
    fgm,
    fga,
    tpm,
    tpa,
    ftm,
    fta,
    min,
  };
}

/** Finishes the game from the spot results (in spot order). */
export function finishKeyGame(game: KeyGame, results: readonly SpotResult[]): KeyGameResult {
  const rng = makeRng(mixSeed(game.config.seed, "finish"));
  const line = restOfNight(game.config.skills, rng);
  for (const r of results) {
    for (const [k, v] of Object.entries(r.stat)) {
      if (typeof v === "number") (line as Record<string, number>)[k] = ((line as Record<string, number>)[k] ?? 0) + v;
    }
  }
  const before = liveScore(game, results.slice(0, -1));
  let me = game.baseMe + before.dMe;
  let opp = game.baseOpp + before.dOpp;
  const last = results[results.length - 1];
  if (last) me += last.pts;
  let overtime = false;
  if (me === opp) {
    overtime = true;
    const ovr = overallOf(game.config.skills);
    if (rng.next() < 0.5 + (ovr - 75) / 200) me += 3 + rng.int(6);
    else opp += 3 + rng.int(6);
    if (me === opp) me += 1;
  }
  const won = me > opp;
  const madeWeight = results.reduce((n, r, i) => n + (r.made ? (i === results.length - 1 ? 2.5 : 1) : 0), 0);
  const maxWeight = Math.max(1, results.length - 1 + 2.5);
  const timing = results.length ? results.reduce((n, r) => n + r.timing, 0) / results.length : 0;
  const grade = clamp(Math.round((2 + (madeWeight / maxWeight) * 5.5 + timing * 1 + (won ? 1.5 : 0)) * 10) / 10, 0, 10);
  const clutch = last?.made ?? false;
  const headline = won
    ? clutch
      ? overtime
        ? "Forced overtime with the big one, then closed it out."
        : "Came through when it mattered. Game over."
      : overtime
        ? "Survived in overtime."
        : "Took care of business down the stretch."
    : clutch
      ? "Delivered late, but it wasn't enough."
      : "Had the ball with the game on the line and came up short.";
  return { me, opp, won, overtime, line, grade, headline };
}

/** Team label for a team-season: "2005 Suns". */
export function teamLabel(index: PackIndex, ts: number): { name: string; abbr: string; color: string; color2: string; record: string; season: number } {
  const t = teamSeason(index, ts);
  const team = teamOf(index, ts);
  const nick = t.n.split(" ").slice(-1)[0] ?? t.n;
  return { name: nick, abbr: t.a, color: team.c, color2: team.c2, record: `${t.w}-${t.l}`, season: t.s };
}
