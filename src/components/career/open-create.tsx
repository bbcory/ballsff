/**
 * Career — making him in the open builder, on six screens (Cory, Dec 31, 2026; it was eleven): who he is, his strengths, size, ratings, his game,
 * your player. Styles, his looks and Compare are buttons off to the side. The step pieces are open-maker.tsx's. What comes out is a career like
 * any other (core.ts newCareer), with `open` on him.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { CAREER_POSITIONS, nextDraft, startYear, type Build, type CareerLook, type CareerPos, type CareerSave, type CareerSport } from "@/lib/career/contract";
import { newCareer, newSeed, type Kit } from "@/lib/career/core";
import { offPage } from "@/lib/career/off-page";
import { freeOf, halfOk } from "@/lib/career/build";
import { START_WHERE, startAt, type StartWhere } from "@/lib/career/start-at";
import { blankBuild, fillRest } from "@/lib/career/math";
import { canSpend, openBody, openFinish, openSpent, openStyles, rolesOf, scratch, spendFor, takeoversFor, twoOf } from "@/lib/career/open";
import { moveSlots } from "@/lib/career/open-view";
import { pieOf } from "@/lib/career/pie";
import { POS_LONG } from "@/lib/career/stats";
import { Page } from "@/components/rebuild/app/frame";
import { usePoster } from "@/components/rebuild/app/poster";
import "./builder.css";
import { openName } from "@/lib/career/open-names";
import { Sheet } from "@/components/rebuild/app/sheet";
import { haptic } from "@/lib/haptics";
import { useArcade } from "./arcade-place";
import { LookEditor, randomLook } from "./look-editor";
import { NameStep, newWho, numberFor } from "./name-step";
import { firstGame, someName } from "./tale/start-step";
import { CompareStep, Did, DoneStep, MovesStep, NextButton, PieStep, PositionStep, RatingsStep, SizeStep, TakeoverStep } from "./open-maker";

const STEPS = ["who", "strengths", "size", "ratings", "game", "him"] as const;
/** Off to the side of the six: styles from the first screen, looks and Compare from the last. */
type At = (typeof STEPS)[number] | "style" | "look" | "compare";
const TITLE: Record<At, string> = { who: "Who he is", strengths: "His strengths", size: "Size", ratings: "Ratings", game: "His game", him: "Your player", style: "Start from a style", look: "His looks", compare: "Compare" };
const COLORS = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };
/** A screen of the eleven that were there before (what a player half made then was kept as), as one of these. */
const NOW: Record<string, At> = { start: "who", pos: "who", name: "who", skill: "strengths", body: "strengths", size: "size", ratings: "ratings", moves: "game", take: "game", compare: "him", done: "him", look: "him" };

/** Who he is making, half done: kept on this phone only. */
interface Draft {
  v: 3;
  at: At;
  build: Build;
  look: CareerLook;
  gear: Record<string, Record<string, string>>;
  moves: Record<string, string>;
  two: string[];
  base: Build | null;
  who: ReturnType<typeof newWho>;
  origin: string;
  where?: StartWhere;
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
    const d = JSON.parse(localStorage.getItem(draftKey(sport)) ?? "null") as (Omit<Draft, "v" | "at"> & { v: 2 | 3; at?: At; way?: string[] }) | null;
    const t = d && kit.engine.tables[d.build.pos];
    // (Version 2 kept the way through the eleven screens: the furthest of them is where he goes on.)
    const at = d?.v === 3 ? d.at : d?.v === 2 ? NOW[d.way?.at(-1) ?? ""] : undefined;
    if (!d || !t || !d.build.pie?.open || !at || !(at in TITLE) || !d.look || !d.who) return null;
    // (The rules may have moved since: whatever his size doesn't hold any more comes down.)
    const half: Half = {};
    for (const k of ["skill", "body"] as const) if (halfOk(t, k, d.half?.[k])) half[k] = d.half![k]!;
    return { ...d, v: 3, at, half, build: openBody(t, d.build, d.build.body) };
  } catch {
    return null;
  }
}

function Two<T extends string>({ value, options, onPick }: { value: T; options: readonly { v: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 pb-2">
      {options.map((o) => (
        <button key={o.v} type="button" aria-pressed={o.v === value} onClick={() => (haptic("light"), onPick(o.v))} className={o.v === value ? "rx-cta !min-h-11" : "rx-alt !min-h-11"}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function OpenCreate({ kit, sport, slot, onBack, onDone, from }: { kit: Kit; sport: CareerSport; slot: number; onBack: () => void; onDone: (s: CareerSave) => void; /** The walk-through starts at this position. */ from?: CareerPos }) {
  usePoster();
  const fresh = (pos: CareerPos, hand: "left" | "right" = "right"): Build => {
    const t = kit.engine.tables[pos]!;
    const body = { ...blankBuild(t).body, hand };
    return scratch(t, body, pieOf(t, t.pies.sets.skill[1]!, t.pies.sets.body.at(-1)!));
  };
  /** Somebody he was making when the app was closed. He says whether to go on with him. */
  const [left, setLeft] = useState<Draft | null>(() => (from ? null : readDraft(sport, kit)));
  /** He closed that question: nothing of the kept one is touched, and it comes back before anything would write over it. */
  const [later, setLater] = useState(false);
  const held = () => !!left && (setLater(false), true);
  const [at, setAt] = useState<At>(from ? "style" : "who");
  /** Every build he has been, the last one now. Moving one slider is one step back, however far it went. */
  const first = CAREER_POSITIONS[sport].find((p) => kit.engine.tables[p])!;
  const [past, setPast] = useState<Build[]>(() => [fresh(from ?? first)]);
  const build = past.at(-1)!;
  const t = kit.engine.tables[build.pos]!;
  // (His own body type is his to pick later: until then nothing hides what his size does.)
  const [half, setHalf] = useState<Half>({});
  const [look, setLook] = useState<CareerLook>(() => ({ ...randomLook(), frame: "natural", flesh: {}, shape: {} }));
  const [gear, setGear] = useState<Record<string, Record<string, string>>>({ home: {} });
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [two, setTwo] = useState<string[]>([]);
  /** What he had picked before each pick, on Moves and on Takeovers. */
  const [picks, setPicks] = useState<{ moves: Record<string, string>[]; take: string[][] }>({ moves: [], take: [] });
  const [pie, setPie] = useState<"skill" | "body">("skill");
  const [part, setPart] = useState<"moves" | "take">("moves");
  /** The style he started from, if he did. */
  const [base, setBase] = useState<Build | null>(null);
  const [who, setWho] = useState(() => ({ ...newWho(sport, from ?? first), ...someName() }));
  const [origin, setOrigin] = useState(kit.world.origins[0]!.id);
  const [where, setWhere] = useState<StartWhere>("hs");
  const [err, setErr] = useState<string | null>(null);
  const man = useMemo(() => ({ id: "me-new", last: who.last || "Player", num: who.num || "0", sport, body: build.body, look, gear }), [who.last, who.num, sport, build.body, look, gear]);
  // Kept on the phone at every change, so a call in the middle costs nothing. From the second screen on: before that there is nobody yet.
  const begun = useRef(false);
  useEffect(() => {
    if (at !== "who") begun.current = true;
    if (!left && begun.current) writeDraft(sport, { v: 3, at, build, look, gear, moves, two, base, who, origin, where, half });
  }, [left, sport, at, build, look, gear, moves, two, base, who, origin, where, half]);
  const carryOn = (d: Draft) => {
    setPast([d.build]);
    setLook(d.look);
    setGear(d.gear);
    setMoves(d.moves);
    setTwo(d.two);
    setBase(d.base);
    setWho(d.who);
    setOrigin(d.origin);
    setWhere(d.where ?? "hs");
    setHalf(d.half ?? {});
    setAt(d.at);
    setLeft(null);
  };
  // A new screen starts at its top.
  useEffect(() => void document.querySelector(".rx-page-body")?.scrollTo({ top: 0 }), [at, pie, part]);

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
  /** Somebody else at another position: his number and what he picked go with the old one. */
  const swapPos = (p: CareerPos) => {
    setMoves({});
    setTwo([]);
    setHalf({});
    setPicks({ moves: [], take: [] });
    setBase(null);
    setWho({ ...who, num: numberFor(sport, p) });
    setPast([fresh(p, build.body.hand)]);
  };
  const go = (to: At) => {
    if (held()) return;
    haptic("light");
    setErr(null);
    setAt(to);
  };
  const next = () => {
    if (held()) return;
    // Every point is spent by the time he leaves Ratings (Dec 28, 2026), by him or for him: the button says which.
    if (at === "ratings" && canSpend(t, build)) set(openFinish(t, fillRest(t, build)));
    go(STEPS[STEPS.indexOf(at as (typeof STEPS)[number]) + 1]!);
  };
  /** Somebody else in his place. With points of his own spent that is asked first: one stray tap must not cost him his player. */
  const [swap, setSwap] = useState<{ as: string; then: () => void } | null>(null);
  const replace = (as: string, then: () => void) => {
    const his = openSpent(t, build.ceil, build.pie) > 0 && !(base && Object.keys(build.ceil).every((k) => build.ceil[k] === base.ceil[k]));
    if (his) setSwap({ as, then });
    else then();
  };
  const pickPos = (p: CareerPos) => p !== build.pos && replace(`${/^[aeiou]/i.test(POS_LONG[p]) ? "an" : "a"} ${POS_LONG[p].toLowerCase()}`, () => swapPos(p));
  const arcade = useArcade();
  const [busy, setBusy] = useState(false);
  /** False once he has left this screen: a career still being made then is not kept. */
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => void (onScreen.current = false);
  }, []);
  /** A skipped school takes a moment to play: the button says so first. */
  const start = (b: Build) => {
    // (A career kept writes the draft off: ask about the one he left before that.)
    if (held()) return;
    // (A kept one can come back with points the rules have since freed: they are spent for him.)
    const all = canSpend(t, b) ? openFinish(t, fillRest(t, b)) : b;
    if (!arcade || where === "hs") return void begin(all);
    setBusy(true);
    setTimeout(() => void begin(all), 60);
  };
  const begin = async (b: Build) => {
    haptic("medium");
    try {
      const [main, also] = twoOf(takeoversFor(t, b), two, true).map((x) => x.ability.id);
      const made: Build = { ...b, pie: { ...b.pie!, ...(main ? { main } : {}), ...(also ? { also } : {}) } };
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
  /** Just play: what he built if he built something, else a good ready-made one at his position. Then the last screen: where he starts, and go. */
  const quick = () => {
    if (held()) return;
    if (!openSpent(t, build.ceil, build.pie)) {
      const b = openStyles(t)[0]?.build ?? openFinish(t, fillRest(t, build));
      const his = { ...b, body: { ...b.body, hand: build.body.hand } };
      setBase(his);
      set(his);
    }
    go("him");
  };
  /** The build before the last change, when that was one rating: what it did can be said. */
  const was = past.at(-2);
  const last = was && moved(was, build);
  const single = last && last in build.ceil ? last : null;
  // Who to compare him with: where he started, and somebody his size with no strong side.
  const even = useMemo(() => (at === "compare" ? spendFor(t, scratch(t, build.body, pieOf(t, t.pies.sets.skill.at(-1)!, t.pies.sets.body.at(-1)!)), rolesOf(t)[0]!) : null), [at, t, build.body]);
  const others = [...(base && base !== build ? [{ name: "Where he started", build: base }] : []), ...(even ? [{ name: "An all-around player", build: even }] : [])];
  const named = who.first.trim() && who.last.trim() && who.num !== "" && who.town.trim();
  /** On a pie: how much of the 100 is still free. He goes on once it is all placed. */
  const cutting = at === "strengths" ? half[pie] : undefined;
  const free = cutting ? freeOf(cutting) : 0;
  const button = (
    <NextButton onClick={next} disabled={free > 0}>
      {free > 0 ? `Use the last ${free}% to go on` : at === "ratings" && canSpend(t, build) ? "Spend the rest for me and go on" : `Next: ${TITLE[STEPS[STEPS.indexOf(at as (typeof STEPS)[number]) + 1] ?? "him"].toLowerCase()}`}
    </NextButton>
  );
  const props = { table: t, engine: kit.engine, sport, build, who: man, colors: COLORS, onBuild: set, foot: button };
  // Undo takes back only what was changed on this screen, so a press never takes back something he can't see.
  const shown = `${at}:${pie}:${part}`;
  const came = useRef<{ at: string; n: number } | null>(null);
  if (came.current?.at !== shown) came.current = { at: shown, n: past.length };
  const picked = at !== "game" ? 0 : part === "moves" ? picks.moves.length : picks.take.length;
  const undo = !!cutting || picked > 0 || (at !== "game" && past.length > came.current.n);
  const takeBack = () => {
    haptic("light");
    if (cutting) setHalf({ ...half, [pie]: undefined });
    else if (picked && part === "moves") {
      setMoves(picks.moves.at(-1)!);
      setPicks({ ...picks, moves: picks.moves.slice(0, -1) });
    } else if (picked) {
      setTwo(picks.take.at(-1)!);
      setPicks({ ...picks, take: picks.take.slice(0, -1) });
    } else setPast((p) => p.slice(0, -1));
  };
  const back = () => {
    // (While his skipped school is being played, there is no going back.)
    if (busy) return;
    setErr(null);
    if (at === "who") return onBack();
    setAt(at === "style" ? "who" : at === "look" || at === "compare" ? "him" : STEPS[STEPS.indexOf(at) - 1]!);
  };
  return (
    <Page
      title={TITLE[at]}
      backAsks={at === "who" && begun.current ? "Leave the builder? He's kept on this phone." : undefined}
      onBack={back}
      right={
        undo ? (
          <button type="button" onClick={takeBack} className="min-h-11 w-[2.6rem] text-right text-[14px] font-semibold text-muted-foreground">
            Undo
          </button>
        ) : (
          <span className="w-[2.6rem]" />
        )
      }
      foot={
        at === "who" ? (
          <div className="grid gap-2">
            {!named && <p className="text-center text-[13px] text-muted-foreground">{who.first.trim() && who.last.trim() ? "He needs a number and a hometown." : "He needs a first and a last name."}</p>}
            <button type="button" className="rx-cta" disabled={!named} onClick={() => go("strengths")}>
              Build him
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className="rx-alt" onClick={() => go("style")}>
                Use a style
              </button>
              <button type="button" className="rx-alt" disabled={!named} onClick={quick}>
                Quick start
              </button>
            </div>
            <p className="text-center text-[12px] text-muted-foreground">Quick start: a good player, ready made.</p>
          </div>
        ) : undefined
      }
      fill={at !== "who"}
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
            {left.who.first} {left.who.last}, {openName(kit.engine.tables[left.build.pos]!, left.build).name}. You got as far as {TITLE[left.at].toLowerCase()}.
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
      {at === "who" && (
        <div className="grid gap-3">
          <NameStep kit={kit} table={t} build={openFinish(t, fillRest(t, build))} preview={man} colors={COLORS} who={who} onWho={setWho} origin={origin} onOrigin={setOrigin} />
          <div>
            <span className="rx-set-h mb-1.5 block">Position: {POS_LONG[build.pos].toLowerCase()}</span>
            <div className="grid grid-cols-5 gap-1.5">
              {CAREER_POSITIONS[sport].filter((p) => kit.engine.tables[p]).map((p) => (
                <button key={p} type="button" aria-pressed={p === build.pos} aria-label={POS_LONG[p]} onClick={() => (haptic("light"), pickPos(p))} className={p === build.pos ? "rx-cta !min-h-11 !px-0" : "rx-alt !min-h-11 !px-0"}>
                  {p}
                </button>
              ))}
            </div>
            <div className="mt-1.5">
              <Two value={build.body.hand} options={[{ v: "left", label: "Left hand" }, { v: "right", label: "Right hand" }] as const} onPick={(hand) => set({ ...build, body: { ...build.body, hand } })} />
            </div>
          </div>
        </div>
      )}
      {at === "style" && (
        <PositionStep
          tables={kit.engine.tables}
          sport={sport}
          build={build}
          who={man}
          colors={COLORS}
          onPos={pickPos}
          onHand={(hand) => set({ ...build, body: { ...build.body, hand } })}
          onStyle={(b) => replace("this style", () => (setMoves({}), setTwo([]), setHalf({}), setPicks({ moves: [], take: [] }), setBase(b), set(b), go("him")))}
          foot={<NextButton onClick={() => go("who")}>Back to who he is</NextButton>}
        />
      )}
      {at === "strengths" && (
        <>
          <Two value={pie} options={[{ v: "skill", label: "Skills" }, { v: "body", label: "Body" }] as const} onPick={setPie} />
          <PieStep key={pie} {...props} kind={pie} half={half[pie] ?? null} onHalf={(c) => setHalf((h) => ({ ...h, [pie]: c ?? undefined }))} />
        </>
      )}
      {at === "size" && <SizeStep {...props} />}
      {at === "ratings" && <RatingsStep {...props} said={was && single && <Did table={t} was={was} now={build} k={single} />} />}
      {at === "game" && (
        <>
          <Two value={part} options={[{ v: "moves", label: "Moves" }, { v: "take", label: "Takeovers" }] as const} onPick={setPart} />
          {part === "moves" ? (
            <MovesStep {...props} picked={moves} onPick={(s, id) => moves[s] !== id && (setPicks({ ...picks, moves: [...picks.moves, moves] }), setMoves({ ...moves, [s]: id }))} />
          ) : (
            <TakeoverStep {...props} picked={two} onPick={(ids) => (setPicks({ ...picks, take: [...picks.take, two] }), setTwo(ids))} />
          )}
        </>
      )}
      {at === "him" && (
        <DoneStep
          {...props}
          picked={two}
          foot={
            <div className="grid gap-2">
              {err && <p className="text-center text-[13px]">{err}</p>}
              {arcade && (
                <div>
                  <span className="rx-set-h">Where he starts</span>
                  <div className="ct-pos" role="radiogroup" aria-label="Where he starts">
                    {START_WHERE.map((x) => (
                      <button key={x.id} type="button" role="radio" aria-checked={x.id === where} onClick={() => (haptic("light"), setWhere(x.id))}>
                        {x.label}
                      </button>
                    ))}
                  </div>
                  {where !== "hs" && <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{START_WHERE.find((x) => x.id === where)!.note}</p>}
                </div>
              )}
              <NextButton onClick={() => start(build)} disabled={busy || !named}>
                {busy ? "Getting him there…" : "Start his career"}
              </NextButton>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" className="rx-alt" disabled={busy} onClick={() => go("look")}>
                  His looks
                </button>
                <button type="button" className="rx-alt" disabled={busy} onClick={() => go("compare")}>
                  Compare him
                </button>
              </div>
            </div>
          }
        />
      )}
      {at === "look" && <LookEditor player={man} colors={COLORS} gear={kit.world.gear} onLook={setLook} onGear={setGear} />}
      {at === "compare" && <CompareStep {...props} others={others} foot={<NextButton onClick={() => go("him")}>Keep my player</NextButton>} />}
    </Page>
  );
}
