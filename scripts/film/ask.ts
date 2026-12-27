/** A made-up career game for the films of the screens. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { blankBuild } from "../../src/lib/career/math";
import type { BuilderTable, GameAsk } from "../../src/lib/career/contract";
import { tables } from "../../src/lib/career/nfl/engine/tables";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
export function footAsk(pack: any, pos: string, seed: number, mode: "full" | "moments" = "moments", big = false): GameAsk {
  const t = (tables() as any)[pos] as BuilderTable, body = blankBuild(t).body, now = t.start(t.starters[0]!.build, 26), save = (newSave as any)(pack, 6, 0, 3);
  const team = (x: number) => ({ name: save.teams[x]!.nick, ab: save.teams[x]!.ab, c: save.teams[x]!.c, c2: save.teams[x]!.c2, ovr: 80, roster: rosterOf(save, x) });
  const player = { id: "me-1", first: "Marcus", last: "Bell", num: "1", town: "", origin: "", sport: "nfl", pos, age: 26, body, ceil: now, now, part: {}, points: 0, breaks: 0, look: { skin: "#7a4f35", hair: { style: "twists", color: "#17120f" }, beard: { style: "goatee", color: "#17120f" }, face: {}, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 0 };
  return { sport: "nfl", mode, level: "pro", seed, player, us: team(seed % 32), them: team((seed * 7 + 9) % 32), home: true, role: { starter: true, share: 1 }, trust: 60, chem: 60, ...(big ? { big: true } : {}) } as any;
}
