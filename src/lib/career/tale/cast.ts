/**
 * Career story · who in tonight's game is somebody the story knows. The world says it with the game it hands out (`faces`: a player's id on the
 * roster to an id of faces.ts), and the arcade game draws him with the face, build and number he has in the scenes, and lets him play his own way.
 * With the arcade look off nobody asks. Pure.
 */
import type { PPlayer } from "@/lib/rebuild/nba/play/sim";
import type { HeroLook } from "@/components/rebuild/athlete/hero-look";
import type { GameAsk } from "../contract";
import { heroLook } from "../hero-look";
import { lookOf } from "../nba/engine/player";
import { faceOf, type TaleFace } from "./faces";

type Faced = GameAsk & { faces?: Record<string, string> };

/** Said by the world: these men of the two rosters are these people. One who isn't there tonight is left out; nobody there: the same game back. */
export function cast(ask: GameAsk, who: readonly (readonly [id: string | undefined, face: string])[]): GameAsk {
  const there = new Set([...(ask.us.roster as { id: string }[]), ...(ask.them.roster as { id: string }[])].map((p) => p.id));
  const faces = Object.fromEntries(who.filter(([id]) => id && there.has(id)).map(([id, f]) => [id!, f]));
  return Object.keys(faces).length ? ({ ...ask, faces: { ...(ask as Faced).faces, ...faces } } as Faced) : ask;
}
const seen = (ask: GameAsk): [string, TaleFace][] => Object.entries((ask as Faced).faces ?? {}).flatMap(([id, f]) => { const x = faceOf(f); return x ? [[id, x] as [string, TaleFace]] : []; });

/** Basketball: the same game with those men looking like themselves, their own number on when nobody else on that team wears it. */
export function asThemselves(ask: GameAsk): GameAsk {
  const by = new Map(seen(ask));
  if (!by.size) return ask;
  const side = <T extends GameAsk["us"]>(s: T, mine = ""): T => {
    const roster = s.roster as PPlayer[];
    return { ...s, roster: roster.map((p) => {
      const f = by.get(p.id);
      if (!f) return p;
      const free = !!f.num && f.num !== mine && !roster.some((o) => o !== p && o.j === f.num);
      return { ...p, look: lookOf(f.look, "right"), ...(free ? { j: f.num } : {}) };
    }) };
  };
  return { ...ask, us: side(ask.us, ask.player.num), them: side(ask.them) };
}
/** How each of them plays, as nobody else does: the rival never stops running, the friend goes up for everything. The arcade game only, as the looks. */
const WAYS: Record<string, string> = { "nba:bell": "runs", "nfl:manny": "up" };
export function theirWay(ask: GameAsk): GameAsk {
  const by = new Map(seen(ask).flatMap(([id, f]) => { const w = WAYS[`${ask.sport}:${f.id}`]; return w ? [[id, w] as const] : []; }));
  if (!by.size) return ask;
  const side = <T extends GameAsk["us"]>(s: T): T => ({ ...s, roster: (s.roster as { id: string }[]).map((p) => (by.has(p.id) ? { ...p, way: by.get(p.id)! } : p)) });
  return { ...ask, us: side(ask.us), them: side(ask.them) };
}
/** Football: what the field draws of each of them (stage3d.ts `HeadLook`). */
export const looksOf = (ask: GameAsk): Record<string, { skin: string; hair: { style: string; color: string }; hero: HeroLook }> =>
  Object.fromEntries(seen(ask).map(([id, f]) => [id, { skin: f.look.skin, hair: f.look.hair, hero: heroLook(f.look) }]));
