import { isHoops, type SportKey } from "./sports-config";
import { readFootballPlay } from "./football-play";
import type { LivePlay } from "@/components/live/play-row";

type AthleteTable = { team: string; title: string; rows: Array<{ athleteId: string; name: string; detail?: string }> };
export type PlayAthlete = { id: string; name: string; role: string; team: string };
export type FeedChip = { kind: "run" | "shots" | "turnovers"; label: string };

const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Names are matched only inside the relevant team's role-specific box rows. */
export function footballPlayAthletes(sport: SportKey, play: LivePlay, tables: AthleteTable[]): PlayAthlete[] {
  if (sport !== "nfl" && sport !== "ncaaf") return [];
  const text = play.text.replace(/^\([^)]*\)\s*/, "");
  // Only when the penalty IS the play: a declined flag after a catch still shows the catch's players.
  const penalty = readFootballPlay(play).penaltyOnly;
  const candidates = tables.flatMap(table => table.rows.map(row => ({ ...row, team: table.team, category: table.title })));
  const match = (snippet: string, role: string, ownTeam: boolean) => {
    const needle = normalize(snippet);
    const found = candidates.filter(row => row.athleteId && (ownTeam ? row.team === play.team : row.team !== play.team)
      && (role === "passer" ? /pass/i.test(row.category) || row.detail === "QB" : role === "tackler" ? /defens/i.test(row.category) : true)
      && (normalize(row.name) === needle || (() => {
        const words = row.name.trim().split(/\s+/);
        return normalize(`${words[0]?.[0] ?? ""}${words.slice(1).join("")}`) === needle;
      })()));
    const unique = [...new Map(found.map(row => [row.athleteId, row])).values()];
    const row = unique.length === 1 ? unique[0] : undefined;
    return row ? { id: row.athleteId, name: row.name, role, team: row.team } : null;
  };
  const lead: PlayAthlete[] = play.athleteId && play.athleteName ? [{ id: play.athleteId, name: play.athleteName, role: play.athleteRole ?? "", team: play.team }] : [];
  if (penalty) {
    const on = text.match(/penalty on\s+([^,;]+)/i)?.[1]?.trim();
    if (!on) return lead;
    const needle = normalize(on);
    const defensive = /defensive|defense|roughing the passer/i.test(text);
    const offensive = /offensive|offense|false start|intentional grounding/i.test(text);
    if (!defensive && !offensive) return lead;
    const found = candidates.filter(row => {
      const words = row.name.trim().split(/\s+/);
      return row.athleteId && (defensive ? row.team !== play.team : row.team === play.team) && (normalize(row.name) === needle || normalize(`${words[0]?.[0] ?? ""}${words.slice(1).join("")}`) === needle);
    });
    const unique = [...new Map(found.map(row => [row.athleteId, row])).values()];
    const row = unique.length === 1 ? unique[0] : undefined;
    return row ? [{ id: row.athleteId, name: row.name, role: "penalty", team: row.team }] : [];
  }
  const passerText = text.match(/^(.+?)\s+pass\b/i)?.[1] ?? text.match(/\bpass from\s+(.+?)(?:\s*\(|,|$)/i)?.[1];
  const passer = passerText ? match(passerText.trim(), "passer", true) : null;
  if (passer && !lead.some(a => a.id === passer.id)) lead.push(passer);
  const tackle = text.match(/\(([^()]+)\)\.?$/)?.[1]?.split(/[;,]/)[0]?.trim();
  if (tackle && /rush|run|guard|tackle|end|middle|scramble/i.test(play.playType + text) && !/pass|sack/i.test(play.playType + text)) {
    const defender = match(tackle, "tackler", false);
    if (defender && !lead.some(a => a.id === defender.id)) lead.push(defender);
  }
  return lead;
}

export function isFoulRibbon(sport: SportKey, play: LivePlay) {
  return isHoops(sport) && !play.isScoring && !play.isTurnover
    && !/turnover/i.test(`${play.playType} ${play.text}`)
    && /\bfoul\b|timeout|violation|jump ball/i.test(`${play.playType} ${play.text}`);
}

/** Only explicit unresolved review language qualifies, never missing yardage. */
export function unresolvedPlay(play: LivePlay, live: boolean, latest: boolean) {
  if (!live || !latest) return false;
  if (playTextPending(play)) return true;
  const text = `${play.playType} ${play.text}`;
  return /under review|review in progress|play in progress|pending review|being reviewed/i.test(text)
    && !/confirmed|upheld|overturned|stands|review complete|after review/i.test(text);
}

/**
 * The feed often publishes that a play happened before its sentence is
 * written (the core feed runs ahead of the summary). Such a row has a
 * sequence, clock and team but no usable text yet; the card shows its frame
 * and the text fills in on the realtime update to the same row.
 */
export function playTextPending(play: Pick<LivePlay, "text" | "playType">) {
  const text = play.text.replace(/^\([^)]*\)\s*/, "").trim();
  return text.length < 4;
}

/** Event chips from the ordered feed; counts anchor to published team totals. */
export function basketballFeedChips(sport: SportKey, plays: LivePlay[], turnoverTotals: Map<string, number> = new Map()) {
  const chips = new Map<number, FeedChip[]>();
  if (!isHoops(sport)) return chips;
  const ordered = [...new Map(plays.map(p => [p.sequence, p])).values()].sort((a, b) => a.sequence - b.sequence);
  let runTeam = "", run = 0;
  const shots = new Map<string, number>();
  const put = (p: LivePlay, chip: FeedChip) => chips.set(p.sequence, [...(chips.get(p.sequence) ?? []), chip]);
  for (let i = 0; i < ordered.length; i++) {
    const p = ordered[i];
    if (!p) continue;
    const prev = ordered[i - 1];
    if (!p.team || /no play|nullified|overturned/i.test(p.text)) continue;
    if (prev) {
      const h = p.homeScore - prev.homeScore, a = p.awayScore - prev.awayScore;
      if (h < 0 || a < 0 || (h > 0 && a > 0)) { run = 0; runTeam = ""; }
      else if (p.isScoring && h + a > 0 && h + a <= 3) {
        run = runTeam === p.team ? run + h + a : h + a;
        runTeam = p.team;
        if (run >= 6) put(p, { kind: "run", label: `${run}-straight for ${p.team}` });
      }
    }
    if (p.shootingPlay && !/free throw/i.test(p.playType + p.text)) {
      if (p.shotMade === false) shots.set(p.team, 0);
      else if (p.shotMade === true) {
        const count = (shots.get(p.team) ?? 0) + 1;
        shots.set(p.team, count);
        if (count >= 3) put(p, { kind: "shots", label: `${count}-straight made FG` });
      }
    }
  }
  const remaining = new Map(turnoverTotals);
  for (const p of [...ordered].reverse()) {
    if (!p.team || !/turnover/i.test(p.playType + p.text) || /no play|nullified|overturned/i.test(p.text)) continue;
    const count = remaining.get(p.team);
    if (count == null || count <= 0) continue;
    if (count % 5 === 0) put(p, { kind: "turnovers", label: `${count}${count % 100 >= 11 && count % 100 <= 13 ? "th" : count % 10 === 1 ? "st" : count % 10 === 2 ? "nd" : count % 10 === 3 ? "rd" : "th"} team turnover` });
    remaining.set(p.team, count - 1);
  }
  return chips;
}