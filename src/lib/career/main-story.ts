/**
 * The MAIN STORY bar (CAREER-LEAGUE.md 6.2): how much of the main story he has been through, and the chapter he is in.
 * It moves at story points only: signing, the college season, the draft, then the league's story told (season.ts), the goodbye, the vote.
 * Never by games played. While he stays in school past the season the story needs, it stands still and says so.
 */
import type { CareerSave, SeasonLine } from "./contract";
import { barAt, barOf, CHAPTERS } from "./tale/season";

export interface MainStory {
  pct: number;
  chapter: string;
  /** Said under the bar when the story is waiting for him. */
  waits?: string;
}

/** The league's part is read off the season director (tale/season.ts), which also names the chapters. School and the road to the draft are the two before it. */
const BEFORE = CHAPTERS[0], CALL = CHAPTERS[1];

export function mainStory(save: CareerSave, history: SeasonLine[], stage: string): MainStory {
  const fact = (k: string) => save.facts.some((f) => f.k === k);
  if (fact("hof")) return { pct: 100, chapter: "The whole story" };
  const league = barOf(save, stage === "retired");
  if (stage === "retired") return { pct: league ? league.pct : 90, chapter: "The Last One" };
  // (In the league before its first season has been opened: the rookie's chapter, at its start.)
  if (stage === "pro") return league ? { pct: league.pct, chapter: league.name } : { pct: barAt("chair", 0).pct, chapter: barAt("chair", 0).name };
  // (No further than the season left it: a basketball player can still pull out and go back.)
  if (stage === "predraft") return { pct: BEFORE.share, chapter: CALL.name };
  if (stage === "college") {
    const done = history.some((h) => h.stage === "college" && h.gp > 0);
    return done
      ? { pct: BEFORE.share, chapter: "College", waits: "The story goes on at the draft." }
      : { pct: BEFORE.share / 2, chapter: "College", waits: "Your first college season moves it." };
  }
  // (School's part is called by where he is. The bar never moves by games, so while it stands it says what it waits for.)
  return fact("commit") ? { pct: 4, chapter: "High school" } : { pct: 0, chapter: "High school", waits: "It moves when you sign with a college." };
}
