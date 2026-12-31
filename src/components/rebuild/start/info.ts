/** What the scene before a game says about it: who, how they stand, what is at stake (start/scene.tsx). */
import type { GameAsk, Side } from "@/lib/career/contract";
import { userGameNow } from "@/lib/rebuild/live";
import { recordOf } from "@/lib/rebuild/nba/league";
import { userGameToday } from "@/lib/rebuild/nba/season";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import { ROUND_NAME, standings, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import { footballTips, hoopTips } from "../gameday/loading-tip";
import type { StartInfo } from "./scene";

/** The franchise's football game this week. The visitors on the left, as on the scoreboard. */
export function nflStart(save: RebuildSave): StartInfo | null {
  const g = userGameNow(save), rows = g && standings(save);
  if (!g || !rows) return null;
  const side = (i: number) => {
    const t = save.teams[i]!, r = rows.find((x) => x.t === i);
    return { ab: t.ab, c: t.c, c2: t.c2, name: t.nick ?? t.n, line: r ? `${r.w}-${r.l}${r.ties ? `-${r.ties}` : ""}` : undefined };
  };
  return { sport: "nfl", a: side(g.a), b: side(g.h), head: g.po ? (ROUND_NAME[g.po] ?? weekLabel(g.week)) : weekLabel(g.week), line: g.po ? "Lose and the season is over" : undefined, tips: footballTips({ job: null, two: false }) };
}
/** The franchise's basketball game today. */
export function nbaStart(save: NbaSave): StartInfo | null {
  const g = userGameToday(save);
  if (!g) return null;
  const side = (i: number) => {
    const t = save.teams[i]!;
    return { ab: t.ab, c: t.c, c2: t.c2, name: t.n, line: recordOf(save, i) };
  };
  return { sport: "nba", a: side(g.a), b: side(g.h), head: "Franchise game", tips: hoopTips({ men: 5, park: false, swipes: false }) };
}
/** A career game. Schools have no helmet of their own here: their letters. */
export function careerStart(ask: GameAsk): StartInfo {
  const side = (s: Side, his: boolean) => ({ ab: s.ab, c: s.c, c2: s.c2, name: s.name, plain: ask.level !== "pro", line: his ? `You, #${ask.player.num}` : undefined });
  const [us, them] = [side(ask.us, true), side(ask.them, false)];
  return { sport: ask.sport, a: ask.home ? them : us, b: ask.home ? us : them, head: ask.level === "hs" ? "High school" : ask.level === "college" ? "College" : "Your game", line: ask.stakes, tips: ask.sport === "nfl" ? ["footballCareer"] : ["hoopsCareer"] };
}
