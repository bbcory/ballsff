/**
 * Career — making him in the open builder: the steps in order, one Undo for all of them, and what each hands to the next. What comes out is a
 * career like any other (core.ts newCareer), with `open` on him.
 * Not in the app yet (open-maker.tsx says when).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { CAREER_POSITIONS, nextDraft, startYear, type Build, type CareerLook, type CareerPos, type CareerSave, type CareerSport } from "@/lib/career/contract";
import { newCareer, newSeed, type Kit } from "@/lib/career/core";
import { offPage } from "@/lib/career/off-page";
import { startAt, type StartWhere } from "@/lib/career/start-at";
import { freeOf, halfOk } from "@/lib/career/build";
import { blankBuild, fillRest } from "@/lib/career/math";
import { canSpend, openBody, openFinish, openSpent, openStyles, pointsLeft, rolesOf, scratch, spendFor, takeoversFor, twoOf } from "@/lib/career/open";
import { moveSlots } from "@/lib/career/open-view";
import { pieOf } from "@/lib/career/pie";
import { feet, POS_LONG } from "@/lib/career/stats";
import { Page } from "@/components/rebuild/app/frame";
import { usePoster } from "@/components/rebuild/app/poster";
import "./builder.css";
import { openName } from "@/lib/career/open-names";
import { Sheet } from "@/components/rebuild/app/sheet";
import { haptic } from "@/lib/haptics";
import { useArcade } from "./arcade-place";
import { LookEditor, randomLook } from "./look-editor";
import { NameStep, newWho, numberFor } from "./name-step";
import { firstGame, someName, StartFoot, StartStep } from "./tale/start-step";
import { CompareStep, Did, DoneStep, MovesStep, NextButton, PieStep, PositionStep, RatingsStep, SizeStep, TakeoverStep } from "./open-maker";

/** `start` is the one page most people need; the others are behind its "Change more", and end up on it again. */
export const OPEN_STEPS = ["start", "pos", "skill", "body", "size", "ratings", "moves", "take", "compare", "done", "look", "name"] as const;
export type OpenStep = (typeof OPEN_STEPS)[number];
const TITLE: Record<OpenStep, string> = { start: "New player", pos: "Position", skill: "Skill pie", body: "Physical pie", size: "Size", ratings: "Ratings", moves: "Moves", take: "Takeovers", compare: "Compare", done: "Your player", look: "Your look", name: "Number and hometown" };
const NEXT: Record<OpenStep, string> = { start: "Play your first game", pos: "Next: his skills", skill: "Next: his body", body: "Next: his size", size: "Next: his ratings", ratings: "Next: his moves", moves: "Next: his takeovers", take: "Next: compare him", compare: "Keep my player", done: "That's him", look: "Done", name: "Done" };
const COLORS = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };

/** Who he is making, half done: kept on this phone only. */
interface Draft {
  v: 2;
  way: OpenStep[];
  build: Build;
  look: CareerLook;
  gear: Record<string, Record<string, string>>;
  moves: Record<string, string>;
  two: string[];
  base: Build | null;
  who: ReturnType<typeof newWho>;
  origin: string;
  /** A pie he was still cutting, with some of the 100 free. The build beside it has the last whole one. */
  half?: Half;
}
type Half = Partial<Record<"skill" | "body", Record<string, number>>>;
const draftKey = (sport: CareerSport) => `bb-career-draft-${sport}`;
export function writeDraft(sport: CareerSport, d: Draft | null) {
  try {
    if (d) localStorage.setItem(draftKey(sport), JSON.stringify(d));
    else localStorage.removeItem(draftKey(sport));
  } catch {
    // No room or no storage: he can still finish him in one go.
  }
}
function readDraft(sport: CareerSport, kit: Kit): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(draftKey(sport)) ?? "null") as Draft | null;
    const t = d && kit.engine.tables[d.build.pos];
    if (d?.v !== 2 || !t || !d.build.pie?.open || !d.way.length || !d.way.every((x) => x === "pos" || OPEN_STEPS.includes(x)) || !d.look || !d.who) return null;
    // (The rules may have moved since: whatever his size doesn't hold any more comes down.)
    const half: Half = {};
    for (const k of ["skill", "body"] as const) if (halfOk(t, k, d.half?.[k])) half[k] = d.half![k]!;
    return { ...d, half, build: openBody(t, d.build, d.build.body) };
  } catch {
    return null;
  }
}

export function OpenCreate({ kit, sport, slot, onBack, onDone, from }: { kit: Kit; sport: CareerSport; slot: number; onBack: () => void; onDone: (s: CareerSave) => void; /** The walk-through starts at this position. */ from?: CareerPos }) {
  usePoster();
  const fresh = (pos: CareerPos, hand: "left" | "right" = "right"): Build => {
    const t = kit.engine.tables[pos]!;
    const body = { ...blankBuild(t).body, hand };
    return scratch(t, body, pieOf(t, t.pies.sets.skill[1]!, t.pies.sets.body.at(-1)!));
  };
  /** Somebody good at his position, all filled in: who he is until he changes something. */
  const ready = (pos: CareerPos, hand: "left" | "right" = "right"): Build => {
    const b = openStyles(kit.engine.tables[pos]!)[0]?.build;
    return b ? { ...b, body: { ...b.body, hand } } : fresh(pos, hand);
  };
  /** Somebody he was making when the app was closed. He says whether to go on with him. */
  const [left, setLeft] = useState<Draft | null>(() => (from ? null : readDraft(sport, kit)));
  /** He closed that question: nothing of the kept one is touched, and it comes back before anything would write over it. */
  const [later, setLater] = useState(false);
  const held = () => !!left && (setLater(false), true);
  const [way, setWay] = useState<OpenStep[]>([from ? "pos" : "start"]);
  const step = way.at(-1)!;
  /** He has been built, to the builder's last page: from then on the one page's big button puts him on the floor. */
  const [built, setBuilt] = useState(false);
  /** The furthest he got: that is where he goes on after a break, wherever he stood when it came. */
  const far = useRef<OpenStep[]>(way);
  if (OPEN_STEPS.indexOf(step) >= OPEN_STEPS.indexOf(far.current.at(-1)!)) far.current = way;
  /** Every build he has been, the last one now. Moving one slider is one step back, however far it went. */
  const [past, setPast] = useState<Build[]>(() => [from ? fresh(from) : ready(CAREER_POSITIONS[sport].find((p) => kit.engine.tables[p])!)]);
  const build = past.at(-1)!;
  const t = kit.engine.tables[build.pos]!;
  // (His own body type is his to pick later: until then nothing hides what his size does.)
  const [half, setHalf] = useState<Half>({});
  /** What he had chosen (the pies, his size) when he left before spending a point: the ready-made one stands in on the one page, this waits for him. */
  const [own, setOwn] = useState<{ build: Build; half: Half } | null>(null);
  const [look, setLook] = useState<CareerLook>(() => ({ ...randomLook(), frame: "natural", flesh: {}, shape: {} }));
  const [gear, setGear] = useState<Record<string, Record<string, string>>>({ home: {} });
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [two, setTwo] = useState<string[]>([]);
  /** What he had picked before each pick, on Moves and on Takeovers. */
  const [picks, setPicks] = useState<{ moves: Record<string, string>[]; take: string[][] }>({ moves: [], take: [] });
  const back = () => {
    // (While his skipped school is being played, there is no going back.)
    if (busy) return;
    haptic("light");
    if (step === "moves" && picks.moves.length) {
      setMoves(picks.moves.at(-1)!);
      setPicks({ ...picks, moves: picks.moves.slice(0, -1) });
    } else if (step === "take" && picks.take.length) {
      setTwo(picks.take.at(-1)!);
      setPicks({ ...picks, take: picks.take.slice(0, -1) });
    } else setPast((p) => p.slice(0, -1));
  };
  /** The style he started from, if he did. */
  const [base, setBase] = useState<Build | null>(() => (from ? null : build));
  const [who, setWho] = useState(() => ({ ...newWho(sport, build.pos), ...someName() }));
  const [origin, setOrigin] = useState(kit.world.origins[0]!.id);
  const [err, setErr] = useState<string | null>(null);
  const man = useMemo(() => ({ id: "me-new", last: who.last || "Player", num: who.num || "0", sport, body: build.body, look, gear }), [who.last, who.num, sport, build.body, look, gear]);
  // Kept on the phone at every change, so a call in the middle costs nothing. From the second step on: before that there is nobody yet.
  useEffect(() => {
    if (!left && far.current.length > 1) writeDraft(sport, { v: 2, way: far.current, build: own?.build ?? build, look, gear, moves, two, base: own ? null : base, who, origin, half: own?.half ?? half });
  }, [left, sport, way, build, look, gear, moves, two, base, who, origin, half, own]);
  const carryOn = (d: Draft) => {
    setPast([d.build]);
    setLook(d.look);
    setGear(d.gear);
    setMoves(d.moves);
    setTwo(d.two);
    setBase(d.base);
    setWho(d.who);
    setOrigin(d.origin);
    setHalf(d.half ?? {});
    setWay(d.way);
    setBuilt(["done", "look", "name"].some((x) => d.way.includes(x as OpenStep)));
    setLeft(null);
  };
  // A new step starts at its top.
  useEffect(() => void document.querySelector(".rx-page-body")?.scrollTo({ top: 0 }), [step]);

  /** What moved last: while it's the same thing, it's the same step back. */
  const moved = (a: Build, b: Build) => (a.pos !== b.pos ? "pos" : a.body !== b.body ? (a.body.ht !== b.body.ht ? "ht" : a.body.wt !== b.body.wt ? "wt" : "arm") : a.pie !== b.pie ? (JSON.stringify(a.pie?.skill) !== JSON.stringify(b.pie?.skill) ? "skill" : "legs") : Object.keys(a.ceil).filter((k) => a.ceil[k] !== b.ceil[k]).join());
  // One press or one drag is one step back, on every screen: a new touch starts a new one.
  const touch = useRef(true);
  useEffect(() => {
    const down = () => void (touch.current = true);
    window.addEventListener("pointerdown", down, true);
    return () => window.removeEventListener("pointerdown", down, true);
  }, []);
  const set = (b: Build) => {
    const same = !touch.current;
    touch.current = false;
    setPast((p) => (same && p.length > 1 && moved(p.at(-2)!, p.at(-1)!) === moved(p.at(-1)!, b) && !["skill", "legs"].includes(moved(p.at(-1)!, b)) ? [...p.slice(0, -1), b] : [...p.slice(-120), b]));
  };
  /** Back on the one page, from wherever he was. Nobody leaves the builder with an empty player. */
  const home = () => {
    haptic("light");
    setErr(null);
    if (step === "done") setBuilt(true);
    if (!openSpent(t, build.ceil, build.pie)) {
      setBuilt(false);
      const b = ready(build.pos, build.body.hand);
      // (From the one page itself there is nothing of his to set aside.)
      const blank = fresh(build.pos, build.body.hand);
      if (step !== "start" && (half.skill || half.body || JSON.stringify([build.body, build.pie]) !== JSON.stringify([blank.body, blank.pie]))) setOwn({ build, half });
      setHalf({});
      setPast([b]);
      setBase(b);
    }
    setWay(["start"]);
  };
  /** Somebody else at another position: his number and what he picked go with the old one. */
  const swapPos = (p: CareerPos, b: Build, from: Build | null) => {
    setBuilt(false);
    setOwn(null);
    setMoves({});
    setTwo([]);
    setHalf({});
    setPicks({ moves: [], take: [] });
    setBase(from);
    setWho({ ...who, num: numberFor(sport, p) });
    setPast([b]);
  };
  const go = (to: OpenStep) => {
    if (held()) return;
    haptic("light");
    setErr(null);
    setWay((w) => [...w, to]);
  };
  /** Points still in his pocket when he moves on: every one has to be spent (Dec 28, 2026), by him or for him. */
  const [ask, setAsk] = useState(false);
  const next = () => (step === "ratings" && canSpend(t, build) ? (haptic("light"), setAsk(true)) : go(OPEN_STEPS[OPEN_STEPS.indexOf(step) + 1]!));
  /** Somebody else in his place. With points of his own spent that is asked first: one stray tap must not cost him his player. */
  const [swap, setSwap] = useState<{ as: string; then: () => void } | null>(null);
  const replace = (as: string, then: () => void) => {
    const his = openSpent(t, build.ceil, build.pie) > 0 && !(base && Object.keys(build.ceil).every((k) => build.ceil[k] === base.ceil[k]));
    if (his) setSwap({ as, then });
    else then();
  };
  const arcade = useArcade();
  const [where, setWhere] = useState<StartWhere>("hs");
  const [busy, setBusy] = useState(false);
  /** False once he has left this screen: a career still being made then is not kept. */
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => void (onScreen.current = false);
  }, []);
  /** A skipped school takes a moment to play: the button says so first. */
  const start = () => {
    // (A career kept writes the draft off: ask about the one he left before that.)
    if (held()) return;
    if (!arcade || where === "hs") return void begin();
    setBusy(true);
    setTimeout(() => void begin(), 60);
  };
  const begin = async () => {
    haptic("medium");
    try {
      const [main, also] = twoOf(takeoversFor(t, build), two, true).map((x) => x.ability.id);
      const made: Build = { ...build, pie: { ...build.pie!, ...(main ? { main } : {}), ...(also ? { also } : {}) } };
      const save = newCareer(kit, sport, slot, { first: who.first.trim(), last: who.last.trim(), num: who.num, town: who.town.trim(), origin, build: made, look, gear }, startYear(sport, nextDraft(sport, new Date())), newSeed(Math.random()), Date.now(), !!arcade);
      // The moves he picked are his from the day his ratings of the day open them; until then he does the plain one.
      const anims = Object.fromEntries(moveSlots(t, kit.engine, made).map((s) => [s.slot, moves[s.slot] ?? s.moves[0]!.a.id]));
      // (What he was so far is let go by whoever keeps him, once he is kept: tab.tsx.)
      const his = { ...save, player: { ...save.player, anims } };
      // (A skipped school is played off the page: seconds of work, and the page stays alive.)
      const at = arcade && where !== "hs" ? await offPage<typeof his>({ kind: "start", sport, save: his, where }, () => startAt(kit, his, where)) : his;
      if (at === his) firstGame(save.seed);
      if (!onScreen.current) return;
      onDone(at);
    } catch (e) {
      setBusy(false);
      setErr(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  };
  /** The build before the last change, when that was one rating: what it did can be said. */
  const was = past.at(-2);
  const last = was && moved(was, build);
  const single = last && last in build.ceil ? last : null;
  // Who to compare him with: where he started, and somebody his size with no strong side.
  const even = useMemo(() => (step === "compare" ? spendFor(t, scratch(t, build.body, pieOf(t, t.pies.sets.skill.at(-1)!, t.pies.sets.body.at(-1)!)), rolesOf(t)[0]!) : null), [step, t, build.body]);
  const others = [...(base && base !== build ? [{ name: "Where he started", build: base }] : []), ...(even ? [{ name: "An all-around player", build: even }] : [])];
  /** Into the builder. The ready-made one goes for that: he starts with every point in his own hand, or picks a style there. */
  const toBuilder = () => {
    if (held()) return;
    if (own) {
      setPast([own.build]);
      setHalf(own.half);
      setBase(null);
      setOwn(null);
    } else if (base === build && !built) {
      setPast([fresh(build.pos, build.body.hand)]);
      setBase(null);
    }
    go("pos");
  };
  const named = who.first.trim() && who.last.trim() && who.num !== "" && who.town.trim();
  /** On a pie page: how much of the 100 is still free. He goes on once it is all placed. */
  const cutting = step === "skill" || step === "body" ? half[step] : undefined;
  const free = cutting ? freeOf(cutting) : 0;
  const button = (
    <NextButton onClick={["done", "look", "name"].includes(step) ? home : next} disabled={free > 0}>
      {free > 0 ? `Use the last ${free}% to go on` : NEXT[step]}
    </NextButton>
  );
  const props = { table: t, engine: kit.engine, sport, build, who: man, colors: COLORS, onBuild: set, foot: button };
  /** Came here from a style, with nothing changed: the way into the builder. */
  const quick = way.at(-2) === "pos" && step === "done";
  // Only what was changed on this screen, so a press never takes back something he can't see. (On Moves that is what
  // was raised there: his ratings before it, all spent in one press perhaps, are taken back on their own screen.)
  const came = useRef<{ step: OpenStep; n: number } | null>(null);
  if (came.current?.step !== step) came.current = { step, n: past.length };
  // A move or a takeover he picked is a step of its own.
  const undo = !!cutting || (step === "moves" && picks.moves.length > 0) || (step === "take" && picks.take.length > 0) || !!last && (step === "skill" ? last === "skill" : step === "body" ? last === "legs" : step === "size" ? ["ht", "wt", "arm"].includes(last) : (step === "ratings" || (step === "moves" && past.length > came.current.n)) && !["pos", "skill", "legs", "ht", "wt", "arm"].includes(last));
  return (
    <Page
      title={TITLE[step]}
      backAsks={way.length === 1 && far.current.length > 1 ? "Leave the builder? He's kept on this phone." : undefined}
      onBack={() => void (busy || (setErr(null), way.length === 1 && step !== "start" && !from ? home() : way.length === 1 ? onBack() : way.at(-2) === "start" ? home() : setWay(way.slice(0, -1))))}
      right={
        undo ? (
          <button type="button" onClick={cutting ? () => (haptic("light"), setHalf({ ...half, [step]: undefined })) : back} className="min-h-11 w-[2.6rem] text-right text-[14px] font-semibold text-muted-foreground">
            Undo
          </button>
        ) : (
          <span className="w-[2.6rem]" />
        )
      }
      foot={
        step === "look" ? (
          button
        ) : step === "name" ? (
          <>
            {!named && <p className="mb-2 text-center text-[13px] text-muted-foreground">{who.first.trim() && who.last.trim() ? "He needs a number and a hometown." : "He needs a first and a last name."}</p>}
            <button type="button" disabled={!named} onClick={home} className="rx-cta">
              {NEXT.name}
            </button>
          </>
        ) : step === "start" ? (
          <StartFoot
            busy={busy}
            where={arcade ? where : "hs"}
            named={!!named}
            err={err}
            built={built}
            onBuild={toBuilder}
            onPlay={start}
            more={[
              { label: "His skills and size", note: "Start from a style, or place every point yourself: ratings, moves, takeovers", go: toBuilder },
              { label: "His look and gear", note: "Face, hair, beard, tattoos, body, what he wears", go: () => go("look") },
              { label: "His number and background", note: `Number ${who.num || "?"}, from ${who.town || "nowhere yet"}, and his story so far`, go: () => go("name") },
            ]}
          />
        ) : undefined
      }
      fill={step !== "name" && step !== "start"}
    >
      {swap && (
        <Sheet title={`Start over as ${swap.as}?`} onClose={() => setSwap(null)}>
          <p className="cr-op-why">Everything you built goes.</p>
          <div className="mt-3 grid gap-2">
            {/* (The big one throws nothing away.) */}
            <button type="button" className="rx-cta" onClick={() => (haptic("light"), setSwap(null))}>
              Keep him
            </button>
            <button type="button" className="rx-alt" onClick={() => (haptic("light"), setSwap(null), swap.then())}>
              Start over
            </button>
          </div>
        </Sheet>
      )}
      {left && !later && (
        <Sheet title="Go on with him?" onClose={() => setLater(true)}>
          <p className="cr-op-why">
            {openName(kit.engine.tables[left.build.pos]!, left.build).name}. {left.way.at(-1) === "start" ? "He's ready to play." : `You got as far as ${TITLE[left.way.at(-1)!].toLowerCase()}.`}
          </p>
          <div className="mt-3 grid gap-2">
            <button type="button" className="rx-cta" onClick={() => (haptic("light"), carryOn(left))}>
              Go on
            </button>
            <button type="button" className="rx-alt" onClick={() => (haptic("light"), writeDraft(sport, null), setLeft(null))}>
              Start over
            </button>
          </div>
        </Sheet>
      )}
      {step === "start" && (
        <StartStep
          where={where}
          onWhere={setWhere}
          sport={sport}
          ready={(p) => !!kit.engine.tables[p]}
          pos={build.pos}
          onPos={(p) => replace(`${/^[aeiou]/i.test(POS_LONG[p]) ? "an" : "a"} ${POS_LONG[p].toLowerCase()}`, () => ((b) => swapPos(p, b, b))(ready(p, build.body.hand)))}
          who={who}
          onWho={setWho}
          man={man}
          colors={COLORS}
          onSkin={(skin) => setLook({ ...look, skin })}
          onShuffle={() => setLook({ ...randomLook(), frame: "natural", flesh: {}, shape: {} })}
          line={`${openName(t, build).name}, ${feet(build.body.ht)}, ${build.body.wt} lb.`}
        />
      )}
      {step === "pos" && (
        <PositionStep
          tables={kit.engine.tables}
          sport={sport}
          build={build}
          who={man}
          colors={COLORS}
          onPos={(p) => p !== build.pos && replace(`${/^[aeiou]/i.test(POS_LONG[p]) ? "an" : "a"} ${POS_LONG[p].toLowerCase()}`, () => ((far.current = way), swapPos(p, fresh(p, build.body.hand), null)))}
          onHand={(hand) => setPast([...past.slice(0, -1), openSpent(t, build.ceil, build.pie) ? openBody(t, build, { ...build.body, hand }) : { ...build, body: { ...build.body, hand } }])}
          onStyle={(b) => replace("this style", () => (setMoves({}), setTwo([]), setHalf({}), setPicks({ moves: [], take: [] }), setBase(b), setPast([b]), go("done")))}
          foot={button}
        />
      )}
      {(step === "skill" || step === "body") && <PieStep key={step} {...props} kind={step} half={half[step] ?? null} onHalf={(c) => setHalf((h) => ({ ...h, [step]: c ?? undefined }))} />}
      {step === "size" && <SizeStep {...props} />}
      {step === "ratings" && <RatingsStep {...props} said={was && single && <Did table={t} was={was} now={build} k={single} />} />}
      {ask && (
        <Sheet title={`${pointsLeft(t, build)} ${pointsLeft(t, build) === 1 ? "point" : "points"} left`} onClose={() => setAsk(false)}>
          <p className="cr-op-why">Every point has to be spent. That's what makes him a 95. Spent for you, they go where they help what you already raised.</p>
          <div className="mt-3 grid gap-2">
            <button type="button" className="rx-cta" onClick={() => (setAsk(false), set(openFinish(t, fillRest(t, build))), go("moves"))}>
              Spend them for me
            </button>
            <button type="button" className="rx-alt" onClick={() => setAsk(false)}>
              I'll spend them
            </button>
          </div>
        </Sheet>
      )}
      {step === "moves" && <MovesStep {...props} picked={moves} onPick={(s, id) => moves[s] !== id && (setPicks({ ...picks, moves: [...picks.moves, moves] }), setMoves({ ...moves, [s]: id }))} />}
      {step === "take" && <TakeoverStep {...props} picked={two} onPick={(ids) => (setPicks({ ...picks, take: [...picks.take, two] }), setTwo(ids))} />}
      {step === "compare" && <CompareStep {...props} others={others} />}
      {step === "done" && (
        <DoneStep
          {...props}
          picked={two}
          foot={
            quick ? (
              <>
                {button}
                <button type="button" onClick={() => go("skill")} className="rx-alt">
                  Change him first
                </button>
              </>
            ) : (
              button
            )
          }
        />
      )}
      {step === "look" && <LookEditor player={man} colors={COLORS} gear={kit.world.gear} onLook={setLook} onGear={setGear} />}
      {step === "name" && <NameStep kit={kit} table={t} build={build} preview={man} colors={COLORS} who={who} onWho={setWho} origin={origin} onOrigin={setOrigin} />}
    </Page>
  );
}
