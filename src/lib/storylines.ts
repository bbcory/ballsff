/**
 * Weekly matchup storylines (pure): what league history says about a game.
 * Rule-based from past results only, so every line is a fact — no guessing.
 */
import { seasonTrophies, seasonsOf, type LoreGame } from "./league-lore";

const r1 = (n: number) => Math.round(n * 10) / 10;

export type StoryKind = "first" | "series" | "streak" | "last" | "blowout" | "playoff";
export interface StoryLine { kind: StoryKind; text: string }

export function matchupStorylines(games: LoreGame[], home: string, away: string, nameOf: (id: string) => string): StoryLine[] {
  const meetings = games
    .filter((g) => (g.homeId === home && g.awayId === away) || (g.homeId === away && g.awayId === home))
    .filter((g) => g.homePts > 0 || g.awayPts > 0)
    .sort((a, b) => b.season - a.season || b.week - a.week);
  const H = nameOf(home), A = nameOf(away);
  if (!meetings.length) return [{ kind: "first", text: `First time ${H} and ${A} have ever met.` }];

  const lines: StoryLine[] = [];
  const pts = (g: LoreGame, team: string) => (g.homeId === team ? g.homePts : g.awayPts);
  const hw = meetings.filter((g) => pts(g, home) > pts(g, away)).length;
  const aw = meetings.filter((g) => pts(g, away) > pts(g, home)).length;
  const ties = meetings.length - hw - aw;
  const n = meetings.length + 1;
  const series = hw === aw
    ? `the series is tied ${hw}–${aw}${ties ? `–${ties}` : ""}`
    : `${hw > aw ? H : A} leads the series ${Math.max(hw, aw)}–${Math.min(hw, aw)}${ties ? `–${ties}` : ""}`;
  lines.push({ kind: "series", text: `Meeting #${n}: ${series}.` });

  // Current streak in the matchup.
  const first = meetings[0]!;
  const lead = pts(first, home) > pts(first, away) ? home : pts(first, away) > pts(first, home) ? away : null;
  if (lead) {
    const other = lead === home ? away : home;
    let streak = 0;
    for (const g of meetings) {
      if (pts(g, lead) > pts(g, other)) streak++;
      else break;
    }
    if (streak >= 3) lines.push({ kind: "streak", text: `${nameOf(lead)} has won the last ${streak} meetings.` });
    lines.push({ kind: "last", text: `Last time (${first.season} week ${first.week}): ${nameOf(lead)} won ${r1(pts(first, lead))}–${r1(pts(first, other))}.` });
  } else {
    lines.push({ kind: "last", text: `Last time (${first.season} week ${first.week}) ended in a tie.` });
  }

  // Biggest blowout in the series.
  const blowout = [...meetings].sort((a, b) => Math.abs(b.homePts - b.awayPts) - Math.abs(a.homePts - a.awayPts))[0]!;
  const margin = Math.abs(blowout.homePts - blowout.awayPts);
  if (meetings.length >= 3 && margin >= 40) {
    const winner = blowout.homePts > blowout.awayPts ? blowout.homeId : blowout.awayId;
    lines.push({ kind: "blowout", text: `Biggest beatdown in the series: ${nameOf(winner)} by ${r1(margin)} in ${blowout.season}.` });
  }

  // Playoff history between them, title games first.
  const champs = new Map(seasonsOf(games).map((s) => [s, seasonTrophies(games, s)]));
  const playoff = meetings.filter((g) => g.playoff);
  const final = playoff.find((g) => {
    const t = champs.get(g.season);
    return t?.champion && t.runnerUp && [home, away].includes(t.champion) && [home, away].includes(t.runnerUp);
  });
  if (final) {
    const t = champs.get(final.season)!;
    lines.push({ kind: "playoff", text: `Rematch of the ${final.season} championship, won by ${nameOf(t.champion!)}.` });
  } else if (playoff.length) {
    const g = playoff[0]!;
    const w = pts(g, home) > pts(g, away) ? home : away;
    lines.push({ kind: "playoff", text: `They met in the ${g.season} playoffs — ${nameOf(w)} advanced.` });
  }
  return lines;
}
