/**
 * The MAIN STORY bar (CAREER-LEAGUE.md 6.2): how much of the main story he has been through, and the chapter he is in.
 * It moves at story points only (signing, the college season, the draft, a league season finished, the goodbye, the vote),
 * never by games played. While he stays in school past the season the story needs, it stands still and says so.
 */
import type { CareerSave, SeasonLine } from "./contract";

export interface MainStory {
  pct: number;
  chapter: string;
  /** Said under the bar when the story is waiting for him. */
  waits?: string;
}

/** School is about a tenth of it; the road to the league to a quarter; the league to 80; the end the rest. */
const LEAGUE_AT = 25, LEAGUE_TO = 80, A_SEASON = 5;
const CHAPTER = (seasons: number) => (seasons === 0 ? "Rookie season" : seasons < 4 ? "Becoming somebody" : seasons < 7 ? "The star years" : seasons < 10 ? "The turn" : "The veteran");

export function mainStory(save: CareerSave, history: SeasonLine[], stage: string): MainStory {
  const fact = (k: string) => save.facts.some((f) => f.k === k);
  if (fact("hof")) return { pct: 100, chapter: "The whole story" };
  if (stage === "retired") return { pct: 90, chapter: "The goodbye" };
  if (stage === "pro") {
    const seasons = history.filter((h) => h.stage === "pro").length;
    return { pct: Math.min(LEAGUE_TO, LEAGUE_AT + seasons * A_SEASON), chapter: CHAPTER(seasons) };
  }
  // (No further than the season left it: a basketball player can still pull out and go back.)
  if (stage === "predraft") return { pct: 10, chapter: "The road to the league" };
  if (stage === "college") {
    const done = history.some((h) => h.stage === "college" && h.gp > 0);
    return done ? { pct: 10, chapter: "College", waits: "The story goes on at the draft." } : { pct: 5, chapter: "College" };
  }
  return { pct: fact("commit") ? 4 : 0, chapter: "High school" };
}
