/**
 * Career · Football: what chapters 6 and 7 share (again.ts, last.ts). The scenes are led by the season (tale/season.ts) through their tags, and are
 * in no career without the arcade look, as the rookie season is. A fact the game doesn't have is never made up: nothing here says how the drafted man
 * played, or gives a score against Tull. Pure.
 */
import type { Moment, TaleChoice, TaleLine, TaleNow, Test } from "../../tale/types";
import type { Tag } from "../../tale/season";
import { seasonOf } from "../../tale/season";
import { byJob, cut as unsigned, friendOk, job, type Job } from "./later";
import { all, mark, pros, says, W } from "./read";

export { crandall, harold, sut, mari, parent, mulgrew, lou, barber, agent, agentName, bad, boothOne, vickeryCould, vickeryStarts as behind, sits, told, oneMore, over, lastHome, sameClub, summers, week, painter, junie, gm, two as chair, vickery as vick, vickeryHere, fit, played, mine, cut as unsigned, tullOn as tullPlays, friendOk, firstOf as first, iff } from "./later";
export const coach = says("Your coach");

/** A man of the league after his first season, in the arcade game. */
export const grown: Test = (n) => W(n).stage === "pro" && !!W(n).tale?.arcade && pros(n) > 0;
/** Which chapter of the league story this season is in. */
export const inChapter = (...c: string[]): Test => (n) => c.includes(seasonOf(n.tale)?.ch ?? "");
export const signed: Test = (n) => !unsigned(n);
export const friendTalks: Test = (n) => !!n.tale.people["friend"] && friendOk(n) && n.tale.people["friend"].where !== "gone";
export const friendName = (n: TaleNow) => n.tale.people["friend"]?.name ?? "A text";

export { byJob, job, type Job };

/** An answer; with a mark when a later scene asks what he said. */
export const a = (id: string, t: string, lines: TaleLine[], m?: string, o: Partial<TaleChoice> = {}): TaleChoice => ({ id, t, lines, ...(m ? { do: [mark(m)] } : {}), ...o });

export type Scene = Omit<Moment, "id" | "thread" | "stage" | "if" | "kind" | "when" | "tag" | "end"> & { tag?: Tag; if?: Test; kind?: Moment["kind"]; when?: Moment["when"] };
/** One scene, a story of its own: the season places it by its tag, and it is told once. */
export const chapter = (ch: "again" | "last") => (name: string, s: Scene): Moment => {
  const { tag, if: cond, ...rest } = s;
  return {
    kind: "talk", when: "between", ...rest, id: `nfl.${name}.a`, thread: `nfl.${name}`, end: "done", stage: ["pro"],
    ...(tag ? { tag: { ...tag, chapter: ch } } : {}), if: cond ? all(grown, cond) : grown,
  };
};
