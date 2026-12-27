/**
 * Park's own page, for both sports the same way: the next game and one button for it, who he is, the other doors, then the eight teams, easiest
 * first. Held sideways the first three are on the screen together. It holds nothing and opens nothing: the page hands it what there is, and what
 * a tap does (components/park/play.tsx, components/park/football/page.tsx).
 */
import { Check, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";

export interface SideTeam {
  id: string;
  name: string;
  level: number;
  /** Their color. */
  c: string;
  /** How to beat them. */
  weakness: string;
}
/** Won and lost, by team. */
export type SideRecord = Readonly<Record<string, readonly [won: number, lost: number] | undefined>>;
/** Another way in: friends, five on five, practice. The name says it by itself: held sideways there is only room for that. */
export interface Door {
  name: string;
  line: string;
  onOpen: () => void;
}
/** A game of its own beside the next one, with a score to beat: the whole card is the button. */
export interface Feature {
  name: string;
  /** What it is and where the points come from, in a line. (Not "corner": new readers thought of the corner of the field.) */
  line: string;
  /** His best, 0 for none yet. */
  best: number;
  onOpen: () => void;
  /** What it is once he knows it, what the number is, and what the button says then. */
  short: string;
  under?: string | undefined;
  /** What is counted. Two of three who didn't know the card asked: 22 of what? */
  unit?: string | undefined;
  tap?: string | undefined;
  /** What the button says while there is no number yet. */
  start?: string | undefined;
  /** Whose number it is, when it isn't his own: that man's picture. He is there in the first place, so the line says what the game is only to somebody new. */
  face?: string | undefined;
  /** Something that is only got here, by a score. */
  prize?: { name: string; at: number } | undefined;
}
export type Why = "Start with" | "Next up" | "Last time you played";

/** What the first button plays: the next team he hasn't beaten once he has beaten the last one, else the last one again. */
export function nextUp(teams: readonly { id: string }[], last: string, record: SideRecord): { id: string; why: Why } {
  const at = teams.findIndex((t) => t.id === last);
  if (at < 0) return { id: teams[0]!.id, why: "Start with" };
  const after = teams.slice(at + 1).find((t) => !record[t.id]?.[0]);
  return record[last]?.[0] && after ? { id: after.id, why: "Next up" } : { id: last, why: "Last time you played" };
}
export const times = (n: number, word: string) => `${word} ${n === 1 ? "once" : n === 2 ? "twice" : `${n} times`}`;

const Dot = ({ c }: { c: string }) => <span className="inline-block h-3.5 w-3.5 shrink-0 rounded-full border border-foreground/50" style={{ background: c }} aria-hidden />;

/** How far he is: the eight teams as dots, easiest first, the ones he has beaten in their color, a ring round the next. Nothing to read. */
function Eight({ teams, record, now }: { teams: readonly SideTeam[]; record: SideRecord; now: string }) {
  const beaten = (t: SideTeam) => (record[t.id]?.[0] ?? 0) > 0, n = teams.filter(beaten).length;
  return (
    <span role="img" aria-label={`${n} of ${teams.length} beaten`} className="flex gap-1.5 pr-0.5">
      {/* (The list's own green check for a beaten one: filled dots in the teams' colors were read as a schedule.) */}
      {teams.map((t) => (
        <i key={t.id} className={`grid h-3.5 w-3.5 place-items-center rounded-full ${beaten(t) ? "text-success" : "border-2 border-foreground/35"} ${t.name === now ? "outline outline-2 outline-offset-1 outline-foreground" : ""}`}>
          {beaten(t) && <Check className="h-3.5 w-3.5" strokeWidth={4} />}
        </i>
      ))}
    </span>
  );
}
function FeatureCard({ name, line, best, short, under = "Your best", tap = "Beat it", start = "Try it", unit, face, onOpen, prize }: Feature) {
  const won = !!prize && best >= prize.at;
  return (
    <button type="button" onClick={onOpen} aria-label={`${name}. ${best ? `${under}: ${best}` : line}${prize ? `. ${prize.name} ${won ? "won" : `at ${prize.at}`}` : ""}`} className="relative flex w-full items-stretch gap-3 overflow-hidden rounded-2xl border border-border bg-surface p-3.5 text-left active:scale-[.985] landscape:h-full">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="block font-display text-3xl leading-none">{name}</span>
        <span className="mt-1.5 block text-[14px] leading-snug">{best ? short : line}</span>
        {prize && (
          <span className={`mt-1 flex items-center gap-1 text-[13px] leading-snug ${won ? "font-bold text-warning" : "text-muted-foreground"}`}>
            {won && <Check className="h-4 w-4 shrink-0" aria-hidden />}
            {won ? prize.name : `${prize.name} at ${prize.at}`}
          </span>
        )}
        <span className="mt-auto pt-3">
          <span className="grid min-h-12 w-full place-items-center rounded-xl bg-foreground px-4 text-[1.0625rem] font-bold text-background">{best ? tap : start}</span>
        </span>
      </span>
      {best > 0 && (
        <span className="flex shrink-0 flex-col items-center justify-center rounded-xl bg-background px-3 py-1" aria-hidden>
          {face ? (
            // (His name with his face, and what the number is with the number: a number alone under a player was read as the one on his shirt.)
            <>
              <img src={face} alt="" width={64} height={64} className="h-16 w-16 rounded-b-lg" draggable={false} />
              <span className="mt-1.5 max-w-[7rem] truncate font-display text-xl leading-none">{under}</span>
              <span className="mt-2 flex items-baseline gap-1">
                <span className="font-display text-[2.6rem] leading-[.85] tabular-nums text-warning">{best}</span>
                <span className="text-[13px] font-bold leading-none">{unit}</span>
              </span>
            </>
          ) : (
            <>
              <span className="font-display text-[4.5rem] leading-[.85] tabular-nums text-warning">{best}</span>
              {unit && <span className="mt-1.5 text-[14px] font-bold leading-none">{unit}</span>}
              <span className="mt-1.5 text-[13px] font-bold leading-none text-muted-foreground">{under}</span>
            </>
          )}
        </span>
      )}
    </button>
  );
}

export function ParkSide({ next, who, court, cut, feature, doors, teams, record, onPlay, rules, first }: {
  next: { why: string; name: string; c?: string | undefined; line: string; /** How the last game against them ended: the open bill, before the advice. */ bill?: string | null | undefined; button: string; onPlay: () => void };
  /** Him: his card, with his closet. */
  who: ReactNode;
  /** Where the next game is played, when there is a choice. */
  court?: { value: string; all: readonly { id: string; name: string }[]; onPick: (id: string) => void } | undefined;
  /** A game the phone cut off: it takes the place of the next one. */
  cut?: { line: string; onKeep: () => void } | null | undefined;
  /** Stands beside the next game; he and the doors then go under the two. */
  feature?: Feature | undefined;
  doors: readonly Door[];
  teams: readonly SideTeam[];
  record: SideRecord;
  onPlay: (id: string) => void;
  /** All of the rules, at the end. */
  rules: string;
  /** Nothing played yet: the shortest way to say what this is stands where the advice will be. */
  first: string | null;
}) {
  // (Beside a game of its own there is no room for where to play in the next one's card: it goes to the doors.)
  const there = feature && !cut ? court : undefined, here = there?.all.find((c) => c.id === there.value), other = there?.all.find((c) => c.id !== there.value);
  const ways: readonly Door[] = there && here && other ? [...doors, { name: `At ${here.name}`, line: `Tap for ${other.name}`, onOpen: () => there.onPick(other.id) }] : doors;
  return (
    <>
      {/* (Each as tall as it is: opening the list of players beside it must not push Play off the screen.) */}
      <div className={`pk-page grid gap-3 landscape:grid-cols-2 ${feature ? "landscape:gap-2" : "landscape:items-start"}`}>
        <section className="flex flex-col rounded-2xl border border-border bg-surface p-3.5" aria-label={cut ? "A game to go on with" : "The next game"}>
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] leading-none text-muted-foreground">{cut ? "Not finished" : next.why}</p>
            <Eight teams={teams} record={record} now={next.name} />
          </div>
          <h3 className="mt-1.5 flex items-center gap-2 font-display text-3xl leading-none">
            {!cut && next.c && <Dot c={next.c} />}
            <span className="min-w-0 truncate">{cut ? cut.line : next.name}</span>
          </h3>
          <p className="mb-3 mt-1.5 text-[14px] leading-snug">{cut ? "It goes on with a check at the top. A new game takes its place." : (first ?? (
                  <>
                    {next.bill && <b className="font-bold">{next.bill} </b>}
                    {next.line}
                  </>
                ))}</p>
          {court && !cut && !there && (
            <div className="mb-2 grid grid-cols-2 gap-1.5" role="group" aria-label="Where you play">
              {court.all.map((c) => (
                <button key={c.id} type="button" aria-pressed={court.value === c.id} onClick={() => court.onPick(c.id)} className={`min-h-11 rounded-xl px-2 text-[14px] font-bold ${court.value === c.id ? "bg-foreground text-background" : "bg-surface-2"}`}>
                  {c.name}
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={cut ? cut.onKeep : next.onPlay} className="rx-cta mt-auto">
            {cut ? "Keep playing" : next.button}
          </button>
        </section>
        {feature && <FeatureCard {...feature} />}
        {/* (Held sideways he and the other doors are beside the next game, or in a row under it and the game of its own: all of it is there without scrolling.) */}
        <div className={`grid gap-3 landscape:gap-2 ${feature ? "landscape:col-span-2" : "landscape:content-between"}`}>
          {who}
          {ways.length > 0 && <div className={`grid gap-2 ${ways.length > 1 ? "grid-cols-2" : ""} ${ways.length === 3 ? "landscape:grid-cols-3" : ""}`} role="group" aria-label="Other ways to play">
            {ways.map((d) => (
              <button key={d.name + d.line} type="button" onClick={d.onOpen} className="flex min-h-14 items-center gap-1 rounded-2xl border border-border bg-surface px-3.5 py-2 text-left landscape:min-h-12 landscape:px-3">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-bold leading-tight">{d.name}</span>
                  <span className={`mt-0.5 block text-[13px] leading-tight text-muted-foreground ${ways.length > 1 ? "landscape:hidden" : ""}`}>{d.line}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </button>
            ))}
          </div>}
        </div>
      </div>
      <h3 className="mb-2 mt-5 font-display text-2xl leading-none">All eight, easiest first</h3>
      <div className="grid gap-2 landscape:grid-cols-2">
        {teams.map((t) => {
          const [won, lost] = record[t.id] ?? [0, 0];
          return (
            <button key={t.id} type="button" onClick={() => onPlay(t.id)} aria-label={`Play ${t.name}${won ? `, ${times(won, "beaten")}` : ""}`} className="block w-full rounded-2xl border border-border bg-surface px-3.5 py-3 text-left">
              <span className="flex items-center gap-2 font-display text-xl leading-none">
                <Dot c={t.c} />
                <span className="min-w-0 flex-1 truncate">
                  {t.level}. {t.name}
                </span>
                {won > 0 ? (
                  <span className="flex shrink-0 items-center gap-1 font-sans text-[13px] font-bold text-success">
                    <Check className="h-4 w-4" aria-hidden />
                    {times(won, "Beaten")}
                  </span>
                ) : (
                  lost > 0 && <span className="shrink-0 font-sans text-[13px] font-bold text-muted-foreground">{times(lost, "Lost")}</span>
                )}
                <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              </span>
              <span className="mt-1.5 block text-[13px] leading-snug text-muted-foreground">{t.weakness}</span>
            </button>
          );
        })}
      </div>
      <p className="mt-5 text-[14px] leading-snug text-muted-foreground">{rules}</p>
    </>
  );
}
