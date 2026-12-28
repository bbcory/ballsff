/**
 * Career · never a pile of scenes. In a season at most two new ones between two games; where there is no game in between (draft weeks, the summer), at most three
 * before he has something to do. What is over waits for the next gap: the big things first, the rest in the order they came. Only a scene about one game can fall
 * away, when another has been played since (or one that has waited far too long). Only careers with the later chapters. Pure.
 */
import type { CareerSave } from "../contract";
import { isLed } from "./season";
import type { TalePack } from "./types";

export const IN_SEASON = 2, NO_GAMES = 3, TOO_LONG = 20;
/** Draft night, a trade, an injury and the farewell go first. */
const BIG = /call\.night|draft|trade|injur|hurt|knee|lastone|farewell|retire/;

export const spreads = (packs: readonly TalePack[] | undefined, s: CareerSave): boolean => !!packs?.some((p) => p.chapter) && isLed(s.tale);

/** The save as the story reads it: what waits for its gap counts as waiting for him, so nothing follows on from it too early. */
export function gathered(s: CareerSave): CareerSave {
  const { held, gap: _, ...story } = s.story;
  return { ...s, story: { ...story, queue: [...story.queue, ...(held ?? [])] } };
}

/**
 * `before`: the save as he had it; `after`: what the story made of `gathered(before)`. `games`: how many were played in between. `inSeason`: there is a game
 * to come; without one every step is a new gap.
 */
export function spread(packs: readonly TalePack[], before: CareerSave, after: CareerSave, o: { games: number; inSeason: boolean }): CareerSave {
  const shown = new Set(before.story.queue.map((q) => q.id)), waited = new Set((before.story.held ?? []).map((q) => q.id));
  const oneGame = (id: string) => packs.some((p) => p.moments.some((m) => m.id === id && (m.when === "before-game" || m.when === "after-game")));
  const come = after.story.queue.filter((q) => !shown.has(q.id))
    .filter((q) => !waited.has(q.id) || BIG.test(q.id) || (!(o.games > 0 && oneGame(q.id)) && after.story.step - q.at <= TOO_LONG));
  const used = o.games > 0 || (!o.inSeason && after.story.step !== before.story.step) ? 0 : (before.story.gap ?? 0);
  const room = Math.max(0, (o.inSeason ? IN_SEASON : NO_GAMES) - used);
  // (After the last game there is no next gap: everything that is left comes, in its own order.)
  if ((after.world as { stage?: string } | undefined)?.stage === "retired") {
    const { held: _h, gap: _g, ...rest } = after.story;
    return { ...after, story: rest };
  }
  const now = [...come.filter((q) => BIG.test(q.id)), ...come.filter((q) => !BIG.test(q.id))].slice(0, room);
  const held = come.filter((q) => !now.includes(q));
  const { held: _, gap: __, ...story } = after.story;
  return { ...after, story: { ...story, queue: [...story.queue.filter((q) => shown.has(q.id)), ...now], gap: used + now.length, ...(held.length ? { held } : {}) } };
}
