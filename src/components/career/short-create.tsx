/**
 * Career — DRAFT of a shorter way to make him (Dec 31, 2026), for Cory to see before anything changes: six screens instead of eleven,
 * built from the same step pieces (open-maker.tsx), which it doesn't change. Off unless this phone has bb-short-make=1. It has no
 * Undo and keeps no half-made player; those come with it if Cory says yes.
 */
import { useMemo, useState } from "react";
import { CAREER_POSITIONS, nextDraft, startYear, type Build, type CareerLook, type CareerPos, type CareerSave, type CareerSport } from "@/lib/career/contract";
import { newCareer, newSeed, type Kit } from "@/lib/career/core";
import { blankBuild, fillRest } from "@/lib/career/math";
import { canSpend, openFinish, openStyles, scratch, spendFor, takeoversFor, twoOf, rolesOf } from "@/lib/career/open";
import { moveSlots } from "@/lib/career/open-view";
import { pieOf } from "@/lib/career/pie";
import { POS_LONG } from "@/lib/career/stats";
import { Page } from "@/components/rebuild/app/frame";
import { usePoster } from "@/components/rebuild/app/poster";
import "./builder.css";
import { LookEditor, randomLook } from "./look-editor";
import { NameStep, newWho, numberFor } from "./name-step";
import { someName } from "./tale/start-step";
import { CompareStep, DoneStep, MovesStep, NextButton, PieStep, PositionStep, RatingsStep, SizeStep, TakeoverStep } from "./open-maker";

export const shortMake = (): boolean => {
  try {
    return localStorage.getItem("bb-short-make") === "1";
  } catch {
    return false;
  }
};

const STEPS = ["who", "strengths", "size", "ratings", "game", "him"] as const;
type At = (typeof STEPS)[number] | "style" | "look" | "compare";
const TITLE: Record<At, string> = { who: "Who he is", strengths: "His strengths", size: "Size", ratings: "Ratings", game: "His game", him: "Your player", style: "Start from a style", look: "His looks", compare: "Compare" };
const COLORS = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };

function Two<T extends string>({ value, options, onPick }: { value: T; options: readonly { v: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 pb-2">
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={o.v === value} onClick={() => onPick(o.v)} className={o.v === value ? "rx-cta !min-h-11" : "rx-alt !min-h-11"}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ShortCreate({ kit, sport, slot, onBack, onDone }: { kit: Kit; sport: CareerSport; slot: number; onBack: () => void; onDone: (s: CareerSave) => void }) {
  usePoster();
  const fresh = (pos: CareerPos, hand: "left" | "right" = "right"): Build => {
    const t = kit.engine.tables[pos]!;
    const body = { ...blankBuild(t).body, hand };
    return scratch(t, body, pieOf(t, t.pies.sets.skill[1]!, t.pies.sets.body.at(-1)!));
  };
  const first = CAREER_POSITIONS[sport].find((p) => kit.engine.tables[p])!;
  const [at, setAt] = useState<At>("who");
  const [build, setBuild] = useState<Build>(() => fresh(first));
  const [who, setWho] = useState(() => ({ ...newWho(sport, first), ...someName() }));
  const [origin, setOrigin] = useState(kit.world.origins[0]!.id);
  const [look, setLook] = useState<CareerLook>(() => ({ ...randomLook(), frame: "natural", flesh: {}, shape: {} }));
  const [gear, setGear] = useState<Record<string, Record<string, string>>>({ home: {} });
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [two, setTwo] = useState<string[]>([]);
  const [pie, setPie] = useState<"skill" | "body">("skill");
  const [half, setHalf] = useState<Partial<Record<"skill" | "body", Record<string, number>>>>({});
  const [part, setPart] = useState<"moves" | "take">("moves");
  const [err, setErr] = useState<string | null>(null);
  const t = kit.engine.tables[build.pos]!;
  const man = useMemo(() => ({ id: "me-new", last: who.last || "Player", num: who.num || "0", sport, body: build.body, look, gear }), [who.last, who.num, sport, build.body, look, gear]);
  const swap = (pos: CareerPos) => {
    if (pos === build.pos) return;
    setBuild(fresh(pos, build.body.hand));
    setWho({ ...who, num: numberFor(sport, pos) });
    setMoves({});
    setTwo([]);
    setHalf({});
  };
  const named = who.first.trim() && who.last.trim() && who.num !== "" && who.town.trim();

  const start = (b: Build) => {
    try {
      const [main, also] = twoOf(takeoversFor(t, b), two, true).map((x) => x.ability.id);
      const made: Build = { ...b, pie: { ...b.pie!, ...(main ? { main } : {}), ...(also ? { also } : {}) } };
      const save = newCareer(kit, sport, slot, { first: who.first.trim(), last: who.last.trim(), num: who.num, town: who.town.trim(), origin, build: made, look, gear }, startYear(sport, nextDraft(sport, new Date())), newSeed(Math.random()), Date.now(), true);
      const anims = Object.fromEntries(moveSlots(t, kit.engine, made).map((s) => [s.slot, moves[s.slot] ?? s.moves[0]!.a.id]));
      onDone({ ...save, player: { ...save.player, anims } });
    } catch (e) {
      setErr(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  };
  /** Just play: a good ready-made one at his position, with the name and look on the page. */
  const quick = () => start(openStyles(t)[0]?.build ? { ...openStyles(t)[0]!.build, body: { ...openStyles(t)[0]!.build.body, hand: build.body.hand } } : openFinish(t, fillRest(t, build)));

  const to = (x: At) => setAt(x);
  const next = () => {
    if (at === "ratings" && canSpend(t, build)) setBuild(openFinish(t, fillRest(t, build)));
    setAt(STEPS[STEPS.indexOf(at as (typeof STEPS)[number]) + 1]!);
  };
  const back = () => (at === "who" ? onBack() : at === "style" ? to("who") : at === "look" || at === "compare" ? to("him") : to(STEPS[STEPS.indexOf(at) - 1]!));
  const button = <NextButton onClick={next}>{at === "ratings" && canSpend(t, build) ? "Spend the rest for me and go on" : `Next: ${TITLE[STEPS[STEPS.indexOf(at as (typeof STEPS)[number]) + 1] ?? "him"].toLowerCase()}`}</NextButton>;
  const props = { table: t, engine: kit.engine, sport, build, who: man, colors: COLORS, onBuild: setBuild, foot: button };
  const even = at === "compare" ? spendFor(t, scratch(t, build.body, pieOf(t, t.pies.sets.skill.at(-1)!, t.pies.sets.body.at(-1)!)), rolesOf(t)[0]!) : null;

  return (
    <Page title={TITLE[at]} onBack={back} fill={at !== "who"}
      foot={
        at === "who" ? (
          <div className="grid gap-2">
            {err && <p className="text-center text-[13px]">{err}</p>}
            <button type="button" className="rx-cta" disabled={!named} onClick={() => to("strengths")}>
              Build him
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="rx-alt" onClick={() => to("style")}>
                Use a style
              </button>
              <button type="button" className="rx-alt" disabled={!named} onClick={quick}>
                Quick start
              </button>
            </div>
            <p className="text-center text-[12px] text-muted-foreground">Quick start: a good player and a random look. Change them later.</p>
          </div>
        ) : undefined
      }
    >
      {at === "who" && (
        <div className="grid gap-3">
          <NameStep kit={kit} table={t} build={openFinish(t, fillRest(t, build))} preview={man} colors={COLORS} who={who} onWho={setWho} origin={origin} onOrigin={setOrigin} />
          <div>
            <span className="rx-set-h mb-1.5 block">Position: {POS_LONG[build.pos].toLowerCase()}</span>
            <div className="grid grid-cols-5 gap-1.5">
              {CAREER_POSITIONS[sport].filter((p) => kit.engine.tables[p]).map((p) => (
                <button key={p} type="button" aria-pressed={p === build.pos} onClick={() => swap(p)} className={p === build.pos ? "rx-cta !min-h-11 !px-0" : "rx-alt !min-h-11 !px-0"}>
                  {p}
                </button>
              ))}
            </div>
            <div className="mt-1.5">
              <Two value={build.body.hand} options={[{ v: "left", label: "Left hand" }, { v: "right", label: "Right hand" }] as const} onPick={(hand) => setBuild({ ...build, body: { ...build.body, hand } })} />
            </div>
          </div>
        </div>
      )}
      {at === "style" && (
        <PositionStep tables={kit.engine.tables} sport={sport} build={build} who={man} colors={COLORS} onPos={swap} onHand={(hand) => setBuild({ ...build, body: { ...build.body, hand } })} onStyle={(b) => (setBuild(b), setMoves({}), setTwo([]), to("him"))} foot={<NextButton onClick={() => to("who")}>Back to who he is</NextButton>} />
      )}
      {at === "strengths" && (
        <>
          <Two value={pie} options={[{ v: "skill", label: "Skills" }, { v: "body", label: "Body" }] as const} onPick={setPie} />
          <PieStep key={pie} {...props} kind={pie} half={half[pie] ?? null} onHalf={(c) => setHalf((h) => ({ ...h, [pie]: c ?? undefined }))} />
        </>
      )}
      {at === "size" && <SizeStep {...props} />}
      {at === "ratings" && <RatingsStep {...props} said={null} />}
      {at === "game" && (
        <>
          <Two value={part} options={[{ v: "moves", label: "Moves" }, { v: "take", label: "Takeovers" }] as const} onPick={setPart} />
          {part === "moves" ? <MovesStep {...props} picked={moves} onPick={(s, id) => setMoves({ ...moves, [s]: id })} /> : <TakeoverStep {...props} picked={two} onPick={setTwo} />}
        </>
      )}
      {at === "him" && (
        <DoneStep
          {...props}
          picked={two}
          foot={
            <div className="grid gap-2">
              {err && <p className="text-center text-[13px]">{err}</p>}
              <NextButton onClick={() => start(build)}>Start his career</NextButton>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="rx-alt" onClick={() => to("look")}>His looks</button>
                <button type="button" className="rx-alt" onClick={() => to("compare")}>Compare him</button>
              </div>
            </div>
          }
        />
      )}
      {at === "look" && <LookEditor player={man} colors={COLORS} gear={kit.world.gear} onLook={setLook} onGear={setGear} />}
      {at === "compare" && even && <CompareStep {...props} others={[{ name: "An all-around player", build: even }]} foot={<NextButton onClick={() => to("him")}>Keep my player</NextButton>} />}
    </Page>
  );
}
