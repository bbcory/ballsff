/**
 * "Previously": after a week or more away from a career, one card says where he stands, what happened last time out and what is waiting.
 * Said the way a person would (STORY-VOICE.md), from what the save already holds. A line with nothing true to say is left out. Pure.
 */
import type { CareerSport, Stage } from "./contract";

export const AWAY = 7 * 24 * 60 * 60 * 1000;

export interface Back {
  sport: CareerSport;
  stage: Stage;
  /** Where in the season he is, as the game words it ("Week 6", "Signing day"). */
  when: string;
  team: string | null;
  /** This season's record, "5-3". */
  record: string;
  /** His last game, if he has played one. */
  last?: { won: boolean; score: [number, number]; stats: Record<string, number>; foe?: string | undefined; started?: boolean | undefined; stage?: string | undefined } | undefined;
  /** Somebody with something to say to him. */
  from?: string | undefined;
  /** The next thing to do. */
  next?: { kind: string; title: string } | undefined;
}

const many = (n: number, one: string, more = `${one}s`) => (n === 1 ? `${/^[aeiou]/.test(one) ? "an" : "a"} ${one}` : `${n} ${more}`);
const join = (a: string[]) => (a.length < 2 ? (a[0] ?? "") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);

/** What he did, the two or three things worth saying first. */
function did(sport: CareerSport, s: Record<string, number>): string {
  const v = (k: string) => Math.round(s[k] ?? 0);
  const out: string[] = [];
  if (sport === "nba") {
    if (v("pts")) out.push(`scored ${v("pts")}`);
    if (v("reb") >= 3) out.push(`pulled down ${many(v("reb"), "rebound")}`);
    if (v("ast") >= 3) out.push(`handed out ${many(v("ast"), "assist")}`);
    return join(out);
  }
  if (v("pyd") > 0) out.push(`threw for ${v("pyd")} yards`);
  if (v("ryd") >= 15) out.push(`ran for ${v("ryd")} yards`);
  if (v("rec")) out.push(`caught ${many(v("rec"), "pass", "passes")} for ${v("recyd")} yards`);
  const tds = v("ptd") + v("rtd") + v("rectd") + v("dtd");
  if (tds) out.push(`had ${many(tds, "touchdown")}`);
  if (v("tkl")) out.push(`made ${many(v("tkl"), "tackle")}`);
  if (v("sack")) out.push(`got ${many(v("sack"), "sack")}`);
  if (v("dint")) out.push(`picked off ${many(v("dint"), "pass", "passes")}`);
  return join(out.slice(0, 3));
}

/** A pro season still going on isn't in his history yet: its record is counted off the league's own schedule. */
export function proRecord(world: unknown): string {
  const pro = (world as { pro?: { t?: number; league?: { schedule?: { h: number; a: number; hs?: number | null; as?: number | null; po?: number }[] } } } | null)?.pro;
  const t = pro?.t;
  const done = (pro?.league?.schedule ?? []).filter((g) => (g.h === t || g.a === t) && g.hs != null && g.as != null && !g.po);
  if (!done.length) return "";
  const won = done.filter((g) => (g.h === t ? g.hs! > g.as! : g.as! > g.hs!)).length;
  const tied = done.filter((g) => g.hs === g.as).length;
  return `${won}-${done.length - won - tied}${tied ? `-${tied}` : ""}`;
}

/**
 * The record that card may say: this season's, and only the club he is with now. One he has just been traded to didn't play it
 * with him, so nothing is said.
 */
export function recordFor(history: readonly { season: number; stage: string; team: string; record: string }[], now: { season: number; stage: string; team?: { name: string } | null }, world: unknown): string {
  const line = history.find((l) => l.season === now.season && l.stage === now.stage);
  if (line) return now.team && line.team !== now.team.name ? "" : line.record;
  return now.stage === "pro" ? proRecord(world) : "";
}

export function previously(b: Back): { where: string; last?: string; waiting?: string } {
  const played = b.record && !/^0-0/.test(b.record);
  const team = b.team && (b.stage === "pro" ? `the ${b.team}` : b.team);
  const where = team ? `You're with ${team}${played ? `, ${b.record} so far` : ""}. ${b.when}.` : `${b.when}.`;
  let last: string | undefined;
  const g = b.last;
  if (g) {
    const tie = g.score[0] === g.score[1];
    const foe = g.foe && (g.stage === "pro" ? `the ${g.foe}` : g.foe);
    const score = `${Math.max(...g.score)}-${Math.min(...g.score)}`;
    const how = tie ? `tied${foe ? ` ${foe}` : ""} ${score}` : `${g.won ? "beat" : "lost to"} ${foe ?? (g.won ? "them" : "those guys")} ${score}`;
    const me = did(b.sport, g.stats);
    last = `Last time out you ${how}.${me ? ` You ${g.started === false ? "came off the bench and " : ""}${me}.` : ""}`;
  }
  const n = b.next;
  const waiting = b.from ? `${b.from} has something to tell you.` : n ? (n.kind === "game" ? "You've got a game coming up." : `Waiting on you: ${n.title.replace(/\.$/, "")}.`) : undefined;
  return { where, ...(last ? { last } : {}), ...(waiting ? { waiting } : {}) };
}
