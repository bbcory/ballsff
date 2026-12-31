/** What the scene before a game says about it: who, how they stand, what is at stake (start/scene.tsx). */
import type { GameAsk, Side } from "@/lib/career/contract";
import { userGameNow } from "@/lib/rebuild/live";
import { confOrder, recordOf } from "@/lib/rebuild/nba/league";
import { userGameToday } from "@/lib/rebuild/nba/season";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import { ROUND_NAME, standings, weekLabel, type RebuildSave } from "@/lib/rebuild/season";
import { footballTips, hoopTips } from "../gameday/loading-tip";
import type { StartInfo } from "./scene";

/** What a win is worth today, where it can be said and is true whatever the others do; else nothing. The first weeks say nothing yet. */
function nflStake(save: RebuildSave, rows: ReturnType<typeof standings>): string | undefined {
  const me = save.teams[save.team]!, mine = rows.find((r) => r.t === save.team);
  if (!mine || mine.w + mine.l + mine.ties < 4) return undefined;
  const pct = (w: number, l: number, t: number) => (w + t / 2) / Math.max(1, w + l + t), them = rows.filter((r) => r.t !== save.team && save.teams[r.t]!.conf === me.conf && save.teams[r.t]!.div === me.div);
  const best = Math.max(...them.map((r) => pct(r.w, r.l, r.ties))), now = pct(mine.w, mine.l, mine.ties);
  if (now > best) return "First in your division. Keep it that way";
  // (With a win he is past where the best of them stands now.)
  return pct(mine.w + 1, mine.l, mine.ties) > best ? "A win can put you first in your division" : undefined;
}
const nth = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
function nbaStake(save: NbaSave): string | undefined {
  const conf = save.teams[save.team]!.conf, order = confOrder(save, conf), at = order.findIndex((r) => r.t === save.team), mine = order[at];
  return mine && mine.w + mine.l >= 10 ? `You're ${nth(at + 1)} in the ${conf ? "West" : "East"}` : undefined;
}

/** The franchise's football game this week. The visitors on the left, as on the scoreboard. */
export function nflStart(save: RebuildSave): StartInfo | null {
  const g = userGameNow(save), rows = g && standings(save);
  if (!g || !rows) return null;
  const side = (i: number) => {
    const t = save.teams[i]!, r = rows.find((x) => x.t === i);
    return { ab: t.ab, c: t.c, c2: t.c2, name: t.nick ?? t.n, line: r ? `${r.w}-${r.l}${r.ties ? `-${r.ties}` : ""}` : undefined };
  };
  return { sport: "nfl", a: side(g.a), b: side(g.h), head: g.po ? (ROUND_NAME[g.po] ?? weekLabel(g.week)) : weekLabel(g.week), line: g.po ? "Lose and the season is over" : nflStake(save, rows), tips: footballTips({ job: null, two: false }) };
}
/** The franchise's basketball game today. */
export function nbaStart(save: NbaSave): StartInfo | null {
  const g = userGameToday(save);
  if (!g) return null;
  const side = (i: number) => {
    const t = save.teams[i]!;
    return { ab: t.ab, c: t.c, c2: t.c2, name: t.n, line: recordOf(save, i) };
  };
  return { sport: "nba", a: side(g.a), b: side(g.h), head: g.rd ? "Playoffs" : undefined, line: nbaStake(save), tips: hoopTips({ men: 5, park: false, swipes: false }) };
}
/** A career game. Schools have no helmet of their own here: their letters. */
export function careerStart(ask: GameAsk): StartInfo {
  const side = (s: Side, his: boolean) => ({ ab: s.ab, c: s.c, c2: s.c2, name: s.name, plain: ask.level !== "pro", line: his ? `You, #${ask.player.num}` : undefined });
  const [us, them] = [side(ask.us, true), side(ask.them, false)];
  return { sport: ask.sport, a: ask.home ? them : us, b: ask.home ? us : them, head: ask.level === "hs" ? "High school" : ask.level === "college" ? "College" : undefined, line: ask.stakes, tips: ask.sport === "nfl" ? ["footballCareer"] : ["hoopsCareer"] };
}
