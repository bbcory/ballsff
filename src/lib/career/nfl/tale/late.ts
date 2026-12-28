/**
 * Career · Football: what chapters 6 and 7 share (again.ts, last.ts). The scenes are led by the season (tale/season.ts) through their tags, and are
 * in no career without the arcade look, as the rookie season is. A fact the game doesn't have is never made up: nothing here says how the drafted man
 * played, or gives a score against Tull. Pure.
 */
import type { Moment, TaleChoice, TaleLine, TaleNow, Test } from "../../tale/types";
import type { Tag } from "../../tale/season";
import { leagueMe } from "../world/pro";
import { all, mark, pros, says, W } from "./read";

export const harold = says("harold"), crandall = says("crandall"), sut = says("sut"), mari = says("mari"), parent = says("parent"), vick = says("Vickery"), mulgrew = says("mulgrew");
export const lou = says("lou"), barber = says("barber"), chair = says("chair"), agent = says("Your agent"), coach = says("Your coach"), gm = says("The general manager"), painter = says("The painter"), junie = says("Junie");

/** A man of the league after his first season, in the arcade game. */
export const grown: Test = (n) => W(n).stage === "pro" && !!W(n).tale?.arcade && pros(n) > 0;
export const mine = (n: TaleNow) => (W(n).pro ? leagueMe(W(n).pro!.league, n.save.player) : undefined);
export const unsigned: Test = (n) => (mine(n)?.t ?? -1) < 0;
export const signed: Test = (n) => !unsigned(n);
export const tullPlays: Test = (n) => (W(n).pro?.league.players.find((x) => x.id === "guy-tull")?.t ?? -1) >= 0;
export const friendTalks: Test = (n) => !!n.tale.people["friend"] && !n.tale.people["friend"].silent && n.tale.people["friend"].where !== "gone";
export const friendName = (n: TaleNow) => n.tale.people["friend"]?.name ?? "A text";
export const played: Test = (n) => !!n.last && ["att", "car", "tgt", "tkl", "sack", "pd", "snaps"].some((k) => (n.last!.stats[k] ?? 0) > 0);

export type Job = "qb" | "rb" | "wr" | "db" | "front";
const job = (n: TaleNow): Job => ({ QB: "qb", RB: "rb", WR: "wr", TE: "wr", CB: "db", S: "db" } as Record<string, Job>)[n.save.player.pos] ?? "front";
export const byJob = (who: ReturnType<typeof says>, words: Record<Job, string>): TaleLine => who((n) => words[job(n)]);

export const first = (group: string, ...lines: TaleLine[]) => lines.map((l) => ({ ...l, group }));
export const iff = (t: Test, l: TaleLine): TaleLine => ({ ...l, if: l.if ? all(t, l.if) : t });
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
