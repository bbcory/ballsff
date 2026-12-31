/** Football's side of school-life.ts: what he hears on arrival, who showed the game, and who has something to say. */
import { factsLine, lifeOn, MADE_UP, nextSay, schoolFacts, sizeOf, TV_LINE, tvFans, tvOf, type Tv } from "../../school-life";
import { school } from "./schools";
import type { ColState, NflWorld, SchedGame } from "./state";

const coachName = (n: string) => (n.startsWith("Coach ") ? n : `Coach ${n}`);

export function arrive(w: NflWorld, ab: string, col: ColState, notes: string[]) {
  if (!lifeOn(w)) return;
  const s = school(ab);
  notes.push(`${s.name}: ${factsLine(schoolFacts("nfl", w.seed, ab, s.p))}. ${MADE_UP}`);
  const said = nextSay(w, ab, sizeOf("nfl", s.p), 0, coachName(col.coach.name));
  if (said) notes.push(said);
}

const shown = (w: NflWorld, col: ColState, g: SchedGame): Tv =>
  tvOf("nfl", w.seed, `${col.run.year}:${g.id}`, school(col.ab).p, school(g.vs.ab)?.p ?? 50, g.kind !== "reg" && g.kind !== "conf");
/** "National TV", before the game. */
export const tvWord = (w: NflWorld, col: ColState, g: SchedGame): string => (lifeOn(w) ? TV_LINE[shown(w, col, g)] : "");

export function afterGame(w: NflWorld, todo: string, grade: number, played: boolean, notes: string[]) {
  const col = w.col;
  const g = col?.run.games.find((x) => x.id === todo);
  if (!col || !g?.res || !lifeOn(w)) return;
  if (played) {
    const before = w.followers;
    w.followers = tvFans(before, shown(w, col, g), grade);
    if (w.followers - before >= 100) notes.push(`That one was on ${shown(w, col, g) === "national" ? "national TV" : "cable"}: ${(w.followers - before).toLocaleString("en-US")} new followers.`);
  }
  const said = nextSay(w, col.ab, sizeOf("nfl", school(col.ab).p), col.run.games.filter((x) => x.res).length, coachName(col.coach.name));
  if (said) notes.push(said);
}
