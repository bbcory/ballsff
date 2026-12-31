/**
 * A football game against the computer that was cut off (app closed, reload, dead battery): kept on the phone so it can be carried on. Only the
 * seed, the two teams and the calls made are written; the game is built from those again, so it goes on from the same snap with the same score,
 * and a down that was in the air stays the coordinators' (live.ts). One game, three days; anything old or broken is dropped without a word.
 */
import { exhibitionSave } from "./exhibition";
import { startCall } from "./live";
import { REBUILD_PACK_VERSION, type RebuildPack } from "./pack";
import type { RebuildSave } from "./season";

export const KEPT_KEY = "bb-kept-exhibition";
export const KEPT_MS = 3 * 24 * 60 * 60 * 1000;

interface Kept {
  v: 1;
  at: number;
  pack: number;
  seed: number;
  team: number;
  opp: number;
  call: NonNullable<RebuildSave["call"]>;
}

export interface CarryOn {
  seed: number;
  team: number;
  opp: number;
  save: RebuildSave;
  score: [mine: number, theirs: number];
  q: number;
  clock: number;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const phone = (): Store | null => (typeof localStorage === "undefined" ? null : localStorage);

export function dropKept(store: Store | null = phone()): void {
  try {
    store?.removeItem(KEPT_KEY);
  } catch {
    /* private mode */
  }
}

/** After every change to the game: written down while it runs, gone once it has ended. */
export function keepGame(save: RebuildSave, seed: number, team: number, opp: number, store: Store | null = phone(), now = Date.now()): void {
  const call = save.call;
  // (The end clears the calls before this is read: no call means the game is over.)
  if (!call) return dropKept(store);
  const g = call && save.schedule.find((x) => x.id === call.g);
  if (!g) return;
  if (g.hs != null) return dropKept(store);
  try {
    store?.setItem(KEPT_KEY, JSON.stringify({ v: 1, at: now, pack: REBUILD_PACK_VERSION, seed, team, opp, call } satisfies Kept));
  } catch {
    /* full or private: the game plays on, it just isn't kept */
  }
}

export function carryOn(pack: RebuildPack, store: Store | null = phone(), now = Date.now()): CarryOn | null {
  try {
    const raw = store?.getItem(KEPT_KEY);
    if (!raw) return null;
    const k = JSON.parse(raw) as Kept;
    if (k.v !== 1 || k.pack !== REBUILD_PACK_VERSION || !(now - k.at < KEPT_MS) || !Array.isArray(k.call?.answers)) throw new Error("stale");
    const save = exhibitionSave(pack, k.team, k.opp, k.seed);
    save.call = k.call;
    // (On a copy: working out where it stands must not change what is carried on.)
    const at = startCall(structuredClone(save), k.call.mode ?? "moments");
    if (!at || at.g.id !== k.call.g || at.game.over) throw new Error("over");
    return { seed: k.seed, team: k.team, opp: k.opp, save, score: [at.game.score[at.side] ?? 0, at.game.score[at.side === 0 ? 1 : 0] ?? 0], q: at.game.q, clock: at.game.clock };
  } catch {
    dropKept(store);
    return null;
  }
}
