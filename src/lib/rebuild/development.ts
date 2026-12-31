/**
 * Rebuild — development during the season. Pure.
 *
 * Two hooks: after every game (playing builds knowledge of a player's trait
 * and field time toward his abilities) and after every week (practice, and
 * the checkpoint weeks where ratings can move a point). What they unlock goes
 * into the news feed: everything for your team, only confirmed Cornerstones
 * for everyone else.
 */
import { arcadeOn } from "./arcade";
import type { Lineup } from "./depth";
import { addNews } from "./news";
import { ABILITY, abilityOf } from "./play/stars";
import { developWeek } from "./progress";
import type { RebuildSave } from "./season";
import type { GameResult } from "./sim";
import { creditGame, TRAIT_LABEL, type DevEvent } from "./traits";
import type { Player } from "./types";

const startersIn = (l: Lineup): Player[] => [l.QB, ...l.RB, ...l.WR, ...l.TE, ...l.OT, ...l.IOL, ...l.EDGE, ...l.IDL, ...l.LB, ...l.CB, ...l.S, l.K, l.P].filter((p): p is Player => !!p);

/** After a game is written into the save. */
export function developGame(save: RebuildSave, res: GameResult, home: Lineup, away: Lineup) {
  const starters = new Map<string, Player>();
  for (const p of [...startersIn(home), ...startersIn(away)]) starters.set(p.id, p);
  const others: Player[] = [];
  const extra = Object.keys(res.players).filter((id) => !starters.has(id));
  if (extra.length) {
    const want = new Set(extra);
    for (const p of save.players) if (want.has(p.id)) others.push(p);
  }
  const ev: DevEvent[] = [];
  creditGame(starters.values(), others, ev);
  devNews(save, ev);
}

/** After a week's games (once per week). */
export function developAfterWeek(save: RebuildSave, week: number) {
  devNews(save, developWeek(save, week));
}

const SPOT_LINE = "When the game is on the line he plays above his rating.";

/** Turn development events into headlines. */
export function devNews(save: RebuildSave, ev: DevEvent[]) {
  if (!save.news || !ev.length) return;
  const byId = new Map(save.players.map((p) => [p.id, p]));
  const ups: string[] = [];
  const downs: string[] = [];
  const upIds: string[] = [];
  const downIds: string[] = [];
  for (const e of ev) {
    const p = byId.get(e.id);
    if (!p) continue;
    const mine = p.t === save.team;
    const trait = TRAIT_LABEL[e.trait];
    if (e.kind === "reveal") {
      // New look: finding out a man is Standard isn't news (it was one line in five about your team).
      if (mine && (e.trait > 0 || !arcadeOn())) addNews(save, { k: "dev", t: [p.t], p: [p.id], big: e.trait >= 2 ? 1 : undefined, txt: `Your coaches have seen enough of ${p.n}: his development trait is ${trait}.` });
      else if (e.trait === 3 && p.t >= 0) addNews(save, { k: "dev", t: [p.t], p: [p.id], txt: `The ${save.teams[p.t]?.nick ?? "league"} have a Cornerstone: ${p.n}'s development trait is confirmed.` });
    } else if (e.kind === "signature") {
      const ab = abilityOf(p);
      const name = ab ? ABILITY[ab].name : "a signature ability";
      if (mine) addNews(save, { k: "dev", t: [p.t], p: [p.id], big: 1, txt: `${p.n} has earned his signature ability: ${name}. He is a confirmed ${trait}.` });
      else if (e.trait === 3 && p.t >= 0) addNews(save, { k: "dev", t: [p.t], p: [p.id], txt: `${p.n} of the ${save.teams[p.t]?.nick ?? "league"} has earned his signature ability (${name}) and is a confirmed Cornerstone.` });
    } else if (e.kind === "spotlight") {
      if (mine) addNews(save, { k: "dev", t: [p.t], p: [p.id], big: 1, txt: `${p.n} has earned Spotlight. ${SPOT_LINE}` });
    } else if (mine && e.kind === "rise") {
      ups.push(`${p.n} (${e.from} to ${e.to})`);
      upIds.push(p.id);
    } else if (mine && e.kind === "dip") {
      downs.push(`${p.n} (${e.from} to ${e.to})`);
      downIds.push(p.id);
    }
  }
  if (ups.length) addNews(save, { k: "dev", t: [save.team], p: upIds, txt: `Development report: ${ups.join(", ")} ${ups.length === 1 ? "is" : "are"} ahead of schedule.` });
  if (downs.length) addNews(save, { k: "dev", t: [save.team], p: downIds, txt: `Development report: ${downs.join(", ")} ${downs.length === 1 ? "has" : "have"} lost a step.` });
}
