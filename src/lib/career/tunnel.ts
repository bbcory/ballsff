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
  /** Which of the story's people: the face is drawn from it. */
  role: string;
  line: string;
}
interface Ties {
  /** The story's own closeness to each role (core: story.rel). */
  rel: Partial<Record<string, number>>;
  parent: "Mom" | "Dad";
}

const NTH = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];

/** "your third year", for a season he played as a pro; nothing for any other. */
function yearOf(lines: readonly SeasonLine[], s: number | undefined): string | null {
  const i = lines.filter((l) => l.stage === "pro").findIndex((l) => l.season === s);
  return i < 0 ? null : i === 0 ? "your rookie year" : `your ${NTH[i] ?? `number ${i + 1}`} year`;
}
const cap = (x: string) => x[0]!.toUpperCase() + x.slice(1);

/** The people from this career still close to him, the parent first. Each line hangs on something that happened; with nothing to say, nobody is made to. */
export function waiting(facts: readonly Fact[], lines: readonly SeasonLine[], people: readonly Person[], ties: Ties): Waiting[] {
  const pro = lines.filter((l) => l.stage === "pro").length;
  const named = (...roles: string[]) => people.find((p) => roles.includes(p.role))?.name;
  // (Close is where everybody starts, or better: whoever he pushed away isn't here.)
  const rel = (r: string, from = 0) => ties.rel[r] ?? from;
  /** The last time something happened to him as a pro, and which year of his that was. */
  const last = (k: string, v?: string) => {
    for (let i = facts.length - 1; i >= 0; i--) {
      const f = facts[i] as Fact & { s?: number };
      const year = f.k === k && (v === undefined || f.v === v) ? yearOf(lines, f.s) : null;
      if (year) return { f, year };
    }
    return null;
  };
  const first = (k: string) => {
    const f = facts.find((x) => x.k === k && yearOf(lines, (x as Fact & { s?: number }).s)) as (Fact & { s?: number }) | undefined;
    return f ? yearOf(lines, f.s) : null;
  };
  const pick = facts.find((f) => f.k === "draft.pick")?.v;
  const undrafted = facts.some((f) => f.k === "draft.undrafted");
  const hurt = last("injury"), ring = last("title", "pro"), sat = last("benched"), moved = last("trade"), star = first("allstar"), rivalry = last("game.rival");
  const out: Waiting[] = [];
  out.push({
    who: ties.parent,
    role: "parent",
    line: undrafted
      ? "They didn't even call your name that night. And now look at this."
      : hurt && typeof hurt.f.v === "string"
        ? `${cap(hurt.year)}, the ${hurt.f.v.toLowerCase()}. I didn't sleep. You didn't know that, did you?`
        : ring
          ? `I still can't talk about ${ring.year} without crying. Look, there I go.`
          : typeof pick === "number"
            ? `I wrote ${pick} on the calendar the night they took you. It's still up.`
            : "Come here. You got further than almost anybody ever does.",
  });
  if (pro < 4) return out;
  const coach = named("coach", "posCoach");
  const coachLine = sat
    ? `I sat you down ${sat.year}, and you came back meaner in practice. I noticed.`
    : ring
      ? `${cap(ring.year)}. We won the whole thing. I'm not making a speech. Thank you.`
      : star
        ? `The day they named you an all-star, ${star}, I bragged about you all week.`
        : null;
  if (coach && coachLine && Math.min(rel("coach"), rel("posCoach")) >= 0) out.push({ who: coach, role: "coach", line: coachLine });
  const friend = named("friend");
  if (friend && typeof pick === "number" && rel("friend", 20) >= 20)
    out.push({ who: friend, role: "friend", line: pick > 32 ? `You went ${pick}th, and I told everybody at work it was the first round.` : `You went ${pick === 1 ? "first" : `number ${pick}`} and still made me split the check.` });
  const mate = named("teammate", "mentor");
  const mateLine = ring && !sat ? null : ring ? `You still owe me for what you did to my suit ${ring.year}.` : moved ? `When they traded you ${moved.year}, I didn't delete your number. Don't make it weird.` : null;
  if (mate && mateLine && Math.min(rel("teammate"), rel("mentor")) >= 0) out.push({ who: mate, role: "teammate", line: mateLine });
  const rival = named("rival");
  if (rival && rivalry && rel("rival", -10) >= 10) out.push({ who: rival, role: "rival", line: `I've still got the tape from ${rivalry.year}. You got lucky. Come say goodbye.` });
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

/** His big totals that have a record to stand beside: the first always, another only if he got a quarter of the way. Each says where he is something. */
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
      const best = Math.max(0, ...pro.map((l) => l.stats[k] ?? 0));
      const year = yearOf(lines, pro.find((l) => (l.stats[k] ?? 0) === best)?.season);
      const line = holds ? "Nobody has ever had more." : pct >= 75 ? "Closing in on the record." : best && year ? `Your best: ${Math.round(best).toLocaleString("en-US")}, ${year}.` : "";
      return { k, label: STAT_NAME[k] ?? k, total, record, pct, holds, line, keep: i === 0 || pct >= 25 };
    })
    .filter((m) => m.keep)
    .map(({ keep: _keep, ...m }) => m);
}

// ------------------------------------------------------------------ the jersey

/** The team that hangs his number: the one he gave the most seasons, if he was great or a long-time star there. */
/** Careers made since Dec 31, 2026 (new look): a number goes up only for a long stay and some all-star years. Older ones keep the rule they were told. */
export const NUMBER = { strict: true };
export function jersey(lines: readonly SeasonLine[], facts: readonly Fact[], score: number, strict = false): { team: string; seasons: number } | null {
  const teams = lines.filter((l) => l.stage === "pro" && l.team !== "Free agent").map((l) => l.team);
  const team = byYears(teams)[0];
  if (!team) return null;
  const seasons = teams.filter((t) => t === team).length;
  const stars = facts.filter((f) => f.k === "allstar").length;
  const up = strict ? seasons >= 8 && stars >= 3 : (seasons >= 8 && (score >= 55 || stars >= 3)) || (seasons >= 5 && score >= 74);
  return up ? { team, seasons } : null;
}
