/**
 * Career — DRAFT of a shorter way to make him (Dec 31, 2026), for Cory to see before anything changes: six screens instead of eleven,
 * built from the same step pieces (open-maker.tsx), which it doesn't change. Off unless this phone has bb-short-make=1.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { CAREER_POSITIONS, nextDraft, startYear, type Build, type CareerLook, type CareerPos, type CareerSave, type CareerSport } from "@/lib/career/contract";
import { newCareer, newSeed, type Kit } from "@/lib/career/core";
import { blankBuild, fillRest } from "@/lib/career/math";
import { canSpend, openBody, openFinish, openStyles, scratch, spendFor, takeoversFor, twoOf, rolesOf } from "@/lib/career/open";
import { moveSlots } from "@/lib/career/open-view";
import { pieOf } from "@/lib/career/pie";
import { POS_LONG } from "@/lib/career/stats";
import { Page } from "@/components/rebuild/app/frame";
import { usePoster } from "@/components/rebuild/app/poster";
import "./builder.css";
import "./short-create.css";
import { Sheet } from "@/components/rebuild/app/sheet";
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

/** A half-made player, kept on this phone. */
interface Kept {
  at: At;
  build: Build;
  who: ReturnType<typeof newWho>;
  origin: string;
  look: CareerLook;
  gear: Record<string, Record<string, string>>;
  moves: Record<string, string>;
  two: string[];
}
const keptKey = (sport: CareerSport) => `bb-short-draft-${sport}`;
const keep = (sport: CareerSport, k: Kept | null) => {
  try {
    if (k) localStorage.setItem(keptKey(sport), JSON.stringify(k));
    else localStorage.removeItem(keptKey(sport));
  } catch {
    // No room or no storage: he can still finish him in one go.
  }
};
const readKept = (sport: CareerSport, kit: Kit): Kept | null => {
  try {
    const k = JSON.parse(localStorage.getItem(keptKey(sport)) ?? "null") as Kept | null;
    const t = k && kit.engine.tables[k.build.pos];
    return t && k.build.pie?.open && k.at in TITLE ? { ...k, build: openBody(t, k.build, k.build.body) } : null;
  } catch {
    return null;
  }
};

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
  useEffect(() => {
    document.documentElement.setAttribute("data-short-make", "");
    return () => document.documentElement.removeAttribute("data-short-make");
  }, []);
  const fresh = (pos: CareerPos, hand: "left" | "right" = "right"): Build => {
    const t = kit.engine.tables[pos]!;
    const body = { ...blankBuild(t).body, hand };
    return scratch(t, body, pieOf(t, t.pies.sets.skill[1]!, t.pies.sets.body.at(-1)!));
  };
  const first = CAREER_POSITIONS[sport].find((p) => kit.engine.tables[p])!;
  const [at, setAt] = useState<At>("who");
  /** What he has built, and every state before it: one touch is one step back. */
  const [past, setPast] = useState<{ build: Build; moves: Record<string, string>; two: string[] }[]>(() => [{ build: fresh(first), moves: {}, two: [] }]);
  const { build, moves, two } = past.at(-1)!;
  const touch = useRef(true);
  useEffect(() => {
    const down = () => void (touch.current = true);
    window.addEventListener("pointerdown", down, true);
    return () => window.removeEventListener("pointerdown", down, true);
  }, []);
  const change = (c: Partial<(typeof past)[number]>) => {
    const same = !touch.current;
    touch.current = false;
    setPast((p) => (same && p.length > 1 ? [...p.slice(0, -1), { ...p.at(-1)!, ...c }] : [...p.slice(-120), { ...p.at(-1)!, ...c }]));
  };
  const setBuild = (b: Build) => change({ build: b });
  const setMoves = (m: Record<string, string>) => change({ moves: m });
  const setTwo = (x: string[]) => change({ two: x });
  const [who, setWho] = useState(() => ({ ...newWho(sport, first), ...someName() }));
  const [origin, setOrigin] = useState(kit.world.origins[0]!.id);
  const [look, setLook] = useState<CareerLook>(() => ({ ...randomLook(), frame: "natural", flesh: {}, shape: {} }));
  const [gear, setGear] = useState<Record<string, Record<string, string>>>({ home: {} });
  const [pie, setPie] = useState<"skill" | "body">("skill");
  const [half, setHalf] = useState<Partial<Record<"skill" | "body", Record<string, number>>>>({});
  const [part, setPart] = useState<"moves" | "take">("moves");
  const [err, setErr] = useState<string | null>(null);
  const t = kit.engine.tables[build.pos]!;
  const man = useMemo(() => ({ id: "me-new", last: who.last || "Player", num: who.num || "0", sport, body: build.body, look, gear }), [who.last, who.num, sport, build.body, look, gear]);
  const swap = (pos: CareerPos) => {
    if (pos === build.pos) return;
    change({ build: fresh(pos, build.body.hand), moves: {}, two: [] });
    setWho({ ...who, num: numberFor(sport, pos) });
    setHalf({});
  };
  /** Somebody he was making when the app was closed. */
  const [left, setLeft] = useState<Kept | null>(() => readKept(sport, kit));
  /** Kept from the second screen on: before that there is nobody yet. */
  const begun = useRef(false);
  useEffect(() => {
    if (at !== "who") begun.current = true;
    if (!left && begun.current) keep(sport, { at, build, who, origin, look, gear, moves, two });
  }, [left, sport, at, build, who, origin, look, gear, moves, two]);
  const carryOn = (k: Kept) => {
    setPast([{ build: k.build, moves: k.moves, two: k.two }]);
    setWho(k.who);
    setOrigin(k.origin);
    setLook(k.look);
    setGear(k.gear);
    setAt(k.at);
    setLeft(null);
  };
  /** How much of a pie he is cutting is still free: he goes on once it is all placed. */
  const cutting = at === "strengths" ? half[pie] : undefined;
  const free = cutting ? 100 - Object.values(cutting).reduce((s, v) => s + v, 0) : 0;
  const named = who.first.trim() && who.last.trim() && who.num !== "" && who.town.trim();

  const start = (b: Build) => {
    try {
      const [main, also] = twoOf(takeoversFor(t, b), two, true).map((x) => x.ability.id);
      const made: Build = { ...b, pie: { ...b.pie!, ...(main ? { main } : {}), ...(also ? { also } : {}) } };
      const save = newCareer(kit, sport, slot, { first: who.first.trim(), last: who.last.trim(), num: who.num, town: who.town.trim(), origin, build: made, look, gear }, startYear(sport, nextDraft(sport, new Date())), newSeed(Math.random()), Date.now(), true);
      const anims = Object.fromEntries(moveSlots(t, kit.engine, made).map((s) => [s.slot, moves[s.slot] ?? s.moves[0]!.a.id]));
      keep(sport, null);
      begun.current = false;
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
  const button = (
    <NextButton onClick={next} disabled={free > 0}>
      {free > 0 ? `Use the last ${free}% to go on` : at === "ratings" && canSpend(t, build) ? "Spend the rest for me and go on" : `Next: ${TITLE[STEPS[STEPS.indexOf(at as (typeof STEPS)[number]) + 1] ?? "him"].toLowerCase()}`}
    </NextButton>
  );
  const props = { table: t, engine: kit.engine, sport, build, who: man, colors: COLORS, onBuild: setBuild, foot: button };
  const even = at === "compare" ? spendFor(t, scratch(t, build.body, pieOf(t, t.pies.sets.skill.at(-1)!, t.pies.sets.body.at(-1)!)), rolesOf(t)[0]!) : null;

  return (
    <Page title={TITLE[at]} onBack={back} fill={at !== "who"}
      right={
        past.length > 1 || cutting ? (
          <button type="button" onClick={() => (cutting ? setHalf((h) => ({ ...h, [pie]: undefined })) : setPast((p) => p.slice(0, -1)))} className="min-h-11 w-[2.6rem] text-right text-[14px] font-semibold text-muted-foreground">
            Undo
          </button>
        ) : (
          <span className="w-[2.6rem]" />
        )
      }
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
      {left && (
        <Sheet title="Go on with him?" onClose={() => setLeft(null)}>
          <p className="cr-op-why">
            {left.who.first} {left.who.last}. You got as far as {TITLE[left.at].toLowerCase()}.
          </p>
          <div className="mt-3 grid gap-2">
            <button type="button" className="rx-cta" onClick={() => carryOn(left)}>
              Go on
            </button>
            <button type="button" className="rx-alt" onClick={() => (keep(sport, null), setLeft(null))}>
              Start over
            </button>
          </div>
        </Sheet>
      )}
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
        <PositionStep tables={kit.engine.tables} sport={sport} build={build} who={man} colors={COLORS} onPos={swap} onHand={(hand) => setBuild({ ...build, body: { ...build.body, hand } })} onStyle={(b) => (change({ build: b, moves: {}, two: [] }), to("him"))} foot={<NextButton onClick={() => to("who")}>Back to who he is</NextButton>} />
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
