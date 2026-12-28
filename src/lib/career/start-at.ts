/**
 * Career — where a new career begins (CAREER-LEAGUE.md 3.1): from high school, from college, or straight to the draft. What is skipped is not made up: the same
 * career is played through by the game itself, games simmed, so his record, his overall, the people and the story's marks all stand as they would.
 */
import { act, beforeGame, reply, simGame, type Kit } from "./core";
import type { CareerSave } from "./contract";

export type StartWhere = "hs" | "college" | "draft";
export const START_WHERE: readonly { id: StartWhere; label: string; note: string }[] = [
  { id: "hs", label: "High school", note: "From the first day: two big nights, then you sign." },
  { id: "college", label: "College", note: "High school is done for you. You start on campus." },
  { id: "draft", label: "The draft", note: "School is done for you. You start on the road to the league." },
];

/** A practice or a drill that is skipped over: done all right, no better. */
const SCORE = 70;

/** Everything waiting on his phone, answered with the first thing that comes to mind. */
function clear(k: Kit, s: CareerSave): CareerSave {
  for (let i = 0; i < 80 && s.story.queue.length; i++) {
    const q = s.story.queue[0]!;
    s = reply(k, s, q.id, "choices" in q ? (q as { choices?: { id: string }[] }).choices?.[0]?.id : undefined);
  }
  return s;
}

export function startAt(k: Kit, save: CareerSave, where: StartWhere): CareerSave {
  if (where === "hs") return save;
  const there = where === "college" ? "college" : "predraft";
  let s = save;
  for (let i = 0; i < 600; i++) {
    const now = k.world.now(s.world, s.player);
    if (now.stage === there || now.stage === "pro") return s;
    s = clear(k, s);
    const td = k.world.now(s.world, s.player).todos[0];
    if (!td) break;
    if (td.kind === "game") {
      s = simGame(k, clear(k, beforeGame(k, s, td.id)), td.id, { show: true }).save;
    } else {
      const open = ((td as { options?: { id: string; locked?: unknown }[] }).options ?? []).filter((x) => !x.locked);
      const go = open.find((x) => x.id === "declare") ?? open[0];
      s = act(k, s, td.id, { ...(go ? { option: go.id } : {}), score: SCORE }, { show: true }).save;
    }
    s = clear(k, s);
  }
  throw new Error("Couldn't set that up. Start him from high school.");
}
