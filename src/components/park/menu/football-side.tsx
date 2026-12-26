/**
 * The football side of the Park page, drawn like basketball's (components/park/play.tsx): who he is, the next team, and all eight, easiest
 * first. It holds nothing and opens nothing: the page hands it who he is, what has been won, and what a tap does.
 */
import { Check, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { FOOTBALL_TEAMS, footballTeam } from "@/lib/park/football/teams";

/** Won and lost against each team, by its id. */
export type FootballRecord = Readonly<Record<string, readonly [won: number, lost: number] | undefined>>;
export const FOOTBALL_RULES = "Five on five, and you play one man all game, offense and defense. There's no line: two lights go out, then somebody may come for the passer. First to 26.";

/** What the first button plays: the next team he hasn't beaten once he has beaten the last one, else the last one again. */
export function footballNext(last: string, record: FootballRecord): { id: string; why: "Start with" | "Next up" | "Last time you played" } {
  if (!FOOTBALL_TEAMS.some((t) => t.id === last)) return { id: FOOTBALL_TEAMS[0]!.id, why: "Start with" };
  const after = FOOTBALL_TEAMS.slice(FOOTBALL_TEAMS.findIndex((t) => t.id === last) + 1).find((t) => !record[t.id]?.[0]);
  return record[last]?.[0] && after ? { id: after.id, why: "Next up" } : { id: last, why: "Last time you played" };
}
const times = (n: number, word: string) => `${word} ${n === 1 ? "once" : n === 2 ? "twice" : `${n} times`}`;

export function FootballSide({ who, record, last = "", cut, onPlay, onKeep }: {
  /** Him: the page's own card, with his closet. */
  who?: ReactNode;
  record: FootballRecord;
  last?: string;
  /** A game the phone cut off. */
  cut?: { foe: string; score: readonly [number, number] } | null;
  onPlay: (team: string) => void;
  onKeep?: () => void;
}) {
  const first = footballNext(last, record);
  const fresh = !Object.values(record).some((r) => r && r[0] + r[1] > 0);
  return (
    <>
      {cut && onKeep && (
        <div className="rounded-2xl border border-border bg-surface p-4">
          <p className="text-[15px] font-bold leading-snug">
            Your game against {footballTeam(cut.foe).name}: {cut.score[0]} to {cut.score[1]}
          </p>
          <button type="button" onClick={onKeep} className="rx-cta mt-3">
            Keep playing
          </button>
          <p className="mt-2 text-[13px] leading-snug text-muted-foreground">A new game takes its place.</p>
        </div>
      )}
      {who}
      {!cut && (
        <div className="mt-4 rounded-2xl border border-border bg-surface p-4">
          <p className="text-[13px] leading-none text-muted-foreground">{first.why}</p>
          <p className="mt-2 font-display text-3xl leading-none">{footballTeam(first.id).name}</p>
          {fresh && <p className="mt-2 text-[14px] leading-snug">{FOOTBALL_RULES}</p>}
          <button type="button" onClick={() => onPlay(first.id)} className="rx-cta mt-3">
            {first.why === "Last time you played" ? "Play them again" : "Play"}
          </button>
        </div>
      )}
      <h3 className="mt-6 font-display text-2xl leading-none">The Lot: five on five</h3>
      <p className="mt-2 text-[14px] leading-snug">A parking lot at night, fifty yards. Eight teams, easiest first. Play any of them.</p>
      <div className="mt-3 grid gap-3">
        {FOOTBALL_TEAMS.map((t) => {
          const [won, lost] = record[t.id] ?? [0, 0];
          return (
            <button key={t.id} type="button" onClick={() => onPlay(t.id)} className="block w-full rounded-2xl border border-border bg-surface p-4 text-left">
              <span className="flex items-center gap-2.5 font-display text-2xl leading-none">
                <span className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-foreground/50" style={{ background: t.c }} aria-hidden />
                <span className="min-w-0 flex-1">
                  {t.level}. {t.name}
                </span>
                <span className="flex shrink-0 items-center gap-0.5 font-sans text-[15px] font-bold text-primary">
                  Play
                  <ChevronRight className="h-4 w-4" aria-hidden />
                </span>
              </span>
              {won > 0 ? (
                <span className="mt-2 flex items-center gap-1.5 text-[14px] font-bold leading-none text-success">
                  <Check className="h-4 w-4" aria-hidden />
                  {times(won, "Beaten")}
                </span>
              ) : (
                lost > 0 && <span className="mt-2 block text-[14px] font-bold leading-none text-muted-foreground">{times(lost, "Lost")}</span>
              )}
              <span className="mt-2 block text-[14px] leading-snug">{t.strength}</span>
              <span className="mt-1 block text-[14px] leading-snug text-muted-foreground">Beat them: {t.weakness}</span>
            </button>
          );
        })}
      </div>
      {!fresh && <p className="mt-5 text-[14px] leading-snug text-muted-foreground">{FOOTBALL_RULES}</p>}
    </>
  );
}
