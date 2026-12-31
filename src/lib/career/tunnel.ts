/**
 * Career: the ending, first batch (offers/26, Cory said yes Dec 31). Who is waiting for him, his numbers beside the
 * records, and his jersey. Read from what really happened; nothing is changed or added to his ratings. New look only. Pure.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import type { CareerPos, CareerSport, Fact, Person, SeasonLine } from "./contract";
import { byYears } from "./ending";
import { mainStats, STAT_NAME } from "./stats";

export const TUNNEL = { on: true };
export const tunnelOn = () => TUNNEL.on && arcadeOn();

// ------------------------------------------------------------------ who is waiting

export interface Waiting {
  who: string;
  line: string;
}
interface Ties {
  /** The story's own closeness to each role (core: story.rel). */
  rel: Partial<Record<string, number>>;
  parent: "Mom" | "Dad";
}

/** The people from this career still close to him, the parent first. A short career has one of them. */
export function waiting(facts: readonly Fact[], lines: readonly SeasonLine[], people: readonly Person[], ties: Ties): Waiting[] {
  const has = (k: string, v?: string) => facts.some((f) => f.k === k && (v === undefined || f.v === v));
  const pro = lines.filter((l) => l.stage === "pro").length;
  const named = (...roles: string[]) => people.find((p) => roles.includes(p.role))?.name;
  // (Close is where everybody starts, or better: whoever he pushed away isn't here.)
  const rel = (r: string, from = 0) => ties.rel[r] ?? from;
  const out: Waiting[] = [];
  const parent = pro < 4
    ? "Come here. You got further than almost anybody ever does, and I watched all of it."
    : has("draft.undrafted")
      ? "They didn't even call your name that night. And now look at this."
      : has("draft.pick")
        ? "I still have the card from draft night in my wallet. It's mostly lint now."
        : "Come on. I made the big pot, and you're not too important to carry it.";
  out.push({ who: ties.parent, line: parent });
  if (pro < 4) return out;
  const coach = named("coach", "posCoach");
  if (coach && Math.min(rel("coach"), rel("posCoach")) >= 0)
    out.push({
      who: coach,
      line: has("benched")
        ? "I sat you down once, and you came back meaner in practice. I never told you I noticed. I noticed."
        : has("title", "pro")
          ? "We won the whole thing together. I'm not going to make a speech. Thank you."
          : "You showed up every single day. Do you know how rare that is? I don't say it much.",
    });
  const friend = named("friend");
  if (friend && rel("friend", 20) >= 20) out.push({ who: friend, line: "You told me back in school you'd make it. I acted like I believed you." });
  const mate = named("teammate", "mentor");
  if (mate && Math.min(rel("teammate"), rel("mentor")) >= 0) out.push({ who: mate, line: `${pro} seasons, and you only took my parking spot twice. I'm going to miss you.` });
  const rival = named("rival");
  if (rival && rel("rival", -10) >= 10) out.push({ who: rival, line: "Don't look so surprised. Somebody had to make sure you actually left." });
  return out.slice(0, 4);
}

// ------------------------------------------------------------------ numbers beside the records

/** The league's career records, the real ones (football: the book a franchise starts from). */
const RECORDS: Record<CareerSport, Record<string, number>> = {
  nfl: { pyd: 89214, ptd: 649, ryd: 18355, rtd: 164, rec: 1549, recyd: 22895, rectd: 197, sack: 200, dint: 81 },
  nba: { pts: 43440, reb: 23924, ast: 15806, stl: 3265, blk: 3830 },
};

export interface Mark {
  k: string;
  label: string;
  total: number;
  record: number;
  /** 0…100 of the way there. */
  pct: number;
  holds: boolean;
  line: string;
}

/** His three big totals that have a record to stand beside. */
export function marks(sport: CareerSport, pos: CareerPos, lines: readonly SeasonLine[], facts: readonly Fact[]): Mark[] {
  const pro = lines.filter((l) => l.stage === "pro");
  return mainStats(sport, pos)
    .filter((k) => RECORDS[sport][k])
    .slice(0, 3)
    .map((k, i) => {
      const total = Math.round(pro.reduce((a, l) => a + (l.stats[k] ?? 0), 0));
      const record = RECORDS[sport][k]!;
      const holds = total >= record;
      const pct = Math.min(100, Math.round((total / record) * 100));
      const line = holds ? "Nobody has ever had more." : pct >= 75 ? "Closing in on the record." : pct >= 40 ? "Way up the list." : i === 0 ? "The record is a long way off." : "";
      return { k, label: STAT_NAME[k] ?? k, total, record, pct, holds, line };
    });
}

// ------------------------------------------------------------------ the jersey

/** The team that hangs his number: the one he gave the most seasons, if he was great or a long-time star there. */
export function jersey(lines: readonly SeasonLine[], facts: readonly Fact[], score: number): { team: string; seasons: number } | null {
  const teams = lines.filter((l) => l.stage === "pro" && l.team !== "Free agent").map((l) => l.team);
  const team = byYears(teams)[0];
  if (!team) return null;
  const seasons = teams.filter((t) => t === team).length;
  const stars = facts.filter((f) => f.k === "allstar").length;
  return (seasons >= 8 && (score >= 55 || stars >= 3)) || (seasons >= 5 && score >= 74) ? { team, seasons } : null;
}
