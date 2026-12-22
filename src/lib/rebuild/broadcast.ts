/**
 * Rebuild — what a broadcast would put on screen, worked out from a game's play log. Pure.
 * The Watch and play-calling screens show these; they never re-simulate anything. The numbers
 * here are for the telecast look (stats so far, banners, the scoring summary); the official
 * box score is still the one the engine writes when the game is filed.
 */
import { scoresAlong } from "./live";
import type { PlayLog } from "./sim";

export interface SideStats {
  /** Offensive plays (runs, passes, sacks). */
  plays: number;
  yards: number;
  pass: number;
  rush: number;
  /** Interceptions thrown plus fumbles lost. */
  turnovers: number;
  sacked: number;
  /** Third downs converted / tried. */
  third: [number, number];
  /** Plays of 20+ yards. */
  big: number;
}

const blank = (): SideStats => ({ plays: 0, yards: 0, pass: 0, rush: 0, turnovers: 0, sacked: 0, third: [0, 0], big: 0 });

/** Both teams' offense through play `upto` (inclusive): [home, away]. */
export function statsSoFar(plays: PlayLog[], upto = plays.length - 1): [SideStats, SideStats] {
  const out: [SideStats, SideStats] = [blank(), blank()];
  for (let i = 0; i <= upto && i < plays.length; i++) {
    const p = plays[i] as PlayLog;
    const s = out[p.o];
    if (p.k === "run" || p.k === "scr" || p.k === "kneel") {
      s.plays++;
      s.rush += p.y;
      s.yards += p.y;
    } else if (p.k === "pass") {
      s.plays++;
      s.pass += p.y;
      s.yards += p.y;
    } else if (p.k === "inc") s.plays++;
    else if (p.k === "sack") {
      s.plays++;
      s.sacked++;
      s.pass += p.y;
      s.yards += p.y;
    } else if (p.k === "int" || p.k === "fum") {
      s.plays++;
      s.turnovers++;
    } else continue;
    if (p.y >= 20 && (p.k === "run" || p.k === "pass" || p.k === "scr")) s.big++;
    if (p.dn === 3) {
      s.third[1]++;
      if (p.td || p.y >= p.tg) s.third[0]++;
    }
  }
  return out;
}

export interface Banner {
  /** The big word: "Touchdown", "Interception", "34 yards". */
  word: string;
  /** Which side it's good for: 0 home, 1 away. */
  side: 0 | 1;
  tone: "score" | "turnover" | "big" | "stop";
}

/** The banner a play earns, if it earns one. Most plays get none: that's what keeps banners worth reading. */
export function bannerFor(p: PlayLog | undefined): Banner | null {
  if (!p) return null;
  const other = (p.o === 0 ? 1 : 0) as 0 | 1;
  if (p.td && (p.k === "int" || p.k === "fum")) return { word: p.k === "int" ? "Pick six" : "Scoop and score", side: other, tone: "score" };
  if (p.td) return { word: "Touchdown", side: p.o, tone: "score" };
  if (p.k === "fg") return { word: "Field goal", side: p.o, tone: "score" };
  if (p.k === "safety") return { word: "Safety", side: other, tone: "score" };
  if (p.k === "int") return { word: "Interception", side: other, tone: "turnover" };
  if (p.k === "fum") return { word: "Fumble", side: other, tone: "turnover" };
  if (p.k === "turnover") return { word: "Turnover on downs", side: other, tone: "stop" };
  if (p.k === "fgx") return { word: "No good", side: other, tone: "stop" };
  if ((p.k === "run" || p.k === "pass" || p.k === "scr") && p.y >= 25) return { word: `${p.y} yards`, side: p.o, tone: "big" };
  if (p.k === "sack" && p.dn >= 3) return { word: "Sack", side: other, tone: "stop" };
  if (p.dn === 4 && (p.k === "run" || p.k === "pass" || p.k === "inc" || p.k === "scr") && p.y < p.tg && !p.td) return { word: "Stopped on 4th", side: other, tone: "stop" };
  return null;
}

export interface ScoreLine {
  /** Index of the play in the log. */
  i: number;
  q: number;
  t: number;
  side: 0 | 1;
  text: string;
  /** Score after it [home, away]. */
  score: [number, number];
}

/** Every score in order, with the running score after each (a touchdown's line carries its try). */
export function scoringSummary(plays: PlayLog[]): ScoreLine[] {
  const along = scoresAlong(plays);
  const out: ScoreLine[] = [];
  let prev: [number, number] = [0, 0];
  plays.forEach((p, i) => {
    const s = along[i] as [number, number];
    const changed = s[0] !== prev[0] || s[1] !== prev[1];
    if (changed) {
      const side = (s[0] - prev[0] > 0 ? 0 : 1) as 0 | 1;
      // The try after a touchdown updates that touchdown's line instead of adding one.
      const last = out[out.length - 1];
      if ((p.k === "xp" || p.k === "two") && last && last.side === side) last.score = [s[0], s[1]];
      else out.push({ i, q: p.q, t: p.t, side, text: p.txt, score: [s[0], s[1]] });
    }
    prev = s;
  });
  return out;
}

/** Index of the last play of the first half (−1 when the game hasn't reached halftime). */
export function halftimeAt(plays: PlayLog[]): number {
  const first3 = plays.findIndex((p) => p.q >= 3);
  return first3 > 0 ? first3 - 1 : -1;
}
