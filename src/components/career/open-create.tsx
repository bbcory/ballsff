/**
 * Career — making him in the open builder: the steps in order, one Undo for all of them, and what each hands to the next.
 * Not in the app yet (open-maker.tsx says when).
 */
import { useMemo, useState } from "react";
import type { Build, CareerPos, CareerSport } from "@/lib/career/contract";
import type { Kit } from "@/lib/career/core";
import { blankBuild } from "@/lib/career/math";
import { scratch } from "@/lib/career/open";
import { pieOf } from "@/lib/career/pie";
import { Page } from "@/components/rebuild/app/frame";
import { haptic } from "@/lib/haptics";
import { randomLook } from "./look-editor";
import { DoneStep, MovesStep, NextButton, PieStep, RatingsStep, SizeStep, TakeoverStep } from "./open-maker";

export const OPEN_STEPS = ["skill", "body", "size", "ratings", "moves", "take", "done"] as const;
export type OpenStep = (typeof OPEN_STEPS)[number];
const TITLE: Record<OpenStep, string> = { skill: "Skill pie", body: "Physical pie", size: "Size", ratings: "Ratings", moves: "Moves", take: "Takeovers", done: "Your player" };
const NEXT: Partial<Record<OpenStep, string>> = { skill: "Next: his body", body: "Next: his size", size: "Next: his ratings", ratings: "Next: his moves", moves: "Next: his takeovers", take: "Next: see him finished", done: "That's him" };
const COLORS = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };

export function OpenCreate({ kit, sport, onBack, onDone, first = "skill", from }: { kit: Kit; sport: CareerSport; onBack: () => void; onDone: (b: Build) => void; first?: OpenStep; /** A position to start at (the walk-through). */ from?: CareerPos }) {
  const pos = from ?? (sport === "nba" ? "SG" : "WR");
  const t = kit.engine.tables[pos]!;
  const [way, setWay] = useState<OpenStep[]>([first]);
  const step = way.at(-1)!;
  /** Every build he has been, the last one now. Moving one slider is one step back, however far it went. */
  const [past, setPast] = useState<Build[]>(() => [scratch(t, blankBuild(t).body, pieOf(t, t.pies.sets.skill[0]!, t.pies.sets.body[0]!))]);
  const build = past.at(-1)!;
  const [look] = useState(randomLook);
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [two, setTwo] = useState<string[]>([]);
  const who = useMemo(() => ({ id: "me-new", last: "Player", num: "7", sport, body: build.body, look, gear: { home: {} } }), [sport, build.body, look]);
  /** What moved last: while it's the same thing, it's the same step back. */
  const moved = (a: Build, b: Build) => (a.body !== b.body ? "body" : a.pie !== b.pie ? "pie" : Object.keys(a.ceil).filter((k) => a.ceil[k] !== b.ceil[k]).join());
  const set = (b: Build) => setPast((p) => (p.length > 1 && moved(p.at(-2)!, p.at(-1)!) === moved(p.at(-1)!, b) ? [...p.slice(0, -1), b] : [...p.slice(-60), b]));
  const go = () => {
    haptic("light");
    const i = OPEN_STEPS.indexOf(step);
    if (i === OPEN_STEPS.length - 1) onDone(build);
    else setWay([...way, OPEN_STEPS[i + 1]!]);
  };
  const props = { table: t, engine: kit.engine, sport, build, who, colors: COLORS, onBuild: set, foot: <NextButton onClick={go}>{NEXT[step] ?? "Next"}</NextButton> };
  return (
    <Page
      title={TITLE[step]}
      onBack={() => (way.length === 1 ? onBack() : setWay(way.slice(0, -1)))}
      right={
        <button type="button" disabled={past.length < 2} onClick={() => (haptic("light"), setPast((p) => p.slice(0, -1)))} className="min-h-11 w-[2.6rem] text-right text-[14px] font-semibold text-muted-foreground disabled:opacity-40">
          Undo
        </button>
      }
      fill
    >
      {(step === "skill" || step === "body") && <PieStep key={step} {...props} kind={step} />}
      {step === "size" && <SizeStep {...props} />}
      {step === "ratings" && <RatingsStep {...props} />}
      {step === "moves" && <MovesStep {...props} picked={moves} onPick={(slot, id) => setMoves({ ...moves, [slot]: id })} />}
      {step === "take" && <TakeoverStep {...props} picked={two} onPick={setTwo} />}
      {step === "done" && <DoneStep {...props} picked={two} />}
    </Page>
  );
}
