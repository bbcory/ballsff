/**
 * Career — making him. The quick way: one page with everything filled in. Or change the build and his look behind it (maker.tsx, look-editor.tsx).
 */
import { said } from "@/lib/shown-toasts";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Build, CareerPos, CareerSport, CareerSave, Pie } from "@/lib/career/contract";
import { CAREER_POSITIONS, nextDraft, startYear } from "@/lib/career/contract";
import { stylesOf } from "@/lib/career/build";
import { newCareer, newSeed, type Kit } from "@/lib/career/core";
import { offPage } from "@/lib/career/off-page";
import { startAt, type StartWhere } from "@/lib/career/start-at";
import { feet, POS_LONG } from "@/lib/career/stats";
import { Page } from "@/components/rebuild/app/frame";
import { haptic } from "@/lib/haptics";
import { useArcade } from "./arcade-place";
import { LookEditor, randomLook } from "./look-editor";
import { BuildScreen, StylePicker } from "./maker";
import { NameStep, newWho, numberFor } from "./name-step";
import { firstGame, someName, StartFoot, StartStep } from "./tale/start-step";

const STEPS = ["start", "style", "build", "look", "name"] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, string> = { start: "New player", style: "Your style", build: "Your build", look: "Your look", name: "Number and hometown" };
const NOBODY: Build["body"] = { ht: 77, wt: 210, arm: 80, hand: "right" };
const COLORS = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };
export function CreatePlayer({ kit, sport, slot, onBack, onDone }: { kit: Kit; sport: CareerSport; slot: number; onBack: () => void; onDone: (s: CareerSave) => void }) {
  /** The steps he has been through, the one he's on last: the quick way skips some, and back goes the way he came. */
  const [way, setWay] = useState<Step[]>(["start"]);
  const step = way.at(-1)!;
  /** He has been built (or a style was picked): then the one page's big button puts him on the floor. */
  const [built, setBuilt] = useState(false);
  const [pos, setPos] = useState<CareerPos>(() => CAREER_POSITIONS[sport].find((p) => kit.engine.tables[p])!);
  const [style, setStyle] = useState(0);
  const [build, setBuild] = useState<(Build & { pie: Pie }) | null>(() => {
    const b = kit.engine.tables[pos]!.starters[0]!.build;
    return { ...b, pie: b.pie! };
  });
  const [look, setLook] = useState(randomLook);
  const [gear, setGear] = useState<Record<string, Record<string, string>>>({ home: {} });
  const [origin, setOrigin] = useState(kit.world.origins[0]!.id);
  // Only his name is asked for. The rest is filled in, and can be changed.
  const [who, setWho] = useState(() => ({ ...newWho(sport, pos), ...someName() }));
  const [err, setErr] = useState<string | null>(null);
  const t = kit.engine.tables[pos];
  const styles = useMemo(() => (t ? stylesOf(t) : []), [t]);
  const go = (to: Step) => (haptic("light"), setErr(null), setWay((w) => [...w, to]));
  /** Back on the one page. */
  const home = () => (haptic("light"), setErr(null), setWay(["start"]));
  const setPosition = (p: CareerPos) => {
    setBuilt(false);
    const b = kit.engine.tables[p]!.starters[0]!.build;
    setPos(p);
    setStyle(0);
    setBuild({ ...b, pie: b.pie! });
    setWho({ ...who, num: numberFor(sport, p) });
  };
  // A new step starts at its top.
  useEffect(() => void document.querySelector(".rx-page-body")?.scrollTo({ top: 0 }), [step]);
  const body = (step === "style" ? styles[style]?.build.body : build?.body) ?? NOBODY;
  const preview = useMemo(() => ({ id: "me-new", last: who.last || "Player", num: who.num || "0", sport, body, look, gear }), [who.last, who.num, sport, body, look, gear]);
  const pickStyle = (i: number) => {
    const b = styles[i]!.build;
    setStyle(i);
    setBuild({ ...b, pie: b.pie! });
  };
  const named = who.first.trim() && who.last.trim() && who.num !== "" && who.town.trim();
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
    if (!arcade || where === "hs") return void begin();
    setBusy(true);
    setTimeout(() => void begin(), 60);
  };
  const begin = async () => {
    haptic("light");
    try {
      const save = newCareer(kit, sport, slot, { first: who.first.trim(), last: who.last.trim(), num: who.num, town: who.town.trim(), origin, build: build!, look, gear }, startYear(sport, nextDraft(sport, new Date())), newSeed(Math.random()), Date.now(), !!arcade);
      // (A skipped school is played off the page: seconds of work, and the page stays alive.)
      const at = arcade && where !== "hs" ? await offPage<typeof save>({ kind: "start", sport, save, where }, () => startAt(kit, save, where)) : save;
      if (at === save) firstGame(save.seed);
      if (!onScreen.current) return;
      onDone(at);
    } catch (e) {
      setBusy(false);
      setErr(e instanceof Error ? (said(e.message) as string) : "That didn't work. Try again.");
    }
  };
  return (
    <Page
      title={step === "style" ? POS_LONG[pos] : TITLE[step]}
      onBack={() => void (busy || (setErr(null), way.length === 1 ? onBack() : setWay(way.slice(0, -1))))}
      right={["start", "name", "look"].includes(step) ? <span className="w-[2.6rem]" /> : <button type="button" onClick={home} className="min-h-11 w-[2.6rem] text-right text-[14px] font-semibold text-muted-foreground">Done</button>}
      foot={
        step === "look" ? (
          <button type="button" onClick={home} className="rx-cta">
            Done
          </button>
        ) : step === "name" ? (
          <>
            <button type="button" disabled={!named} onClick={home} className="rx-cta">
              Done
            </button>
          </>
        ) : step === "start" ? (
          <StartFoot
            busy={busy}
            where={arcade ? where : "hs"}
            named={!!named}
            err={err}
            built={built}
            onBuild={() => go("style")}
            onPlay={start}
            more={[
              { label: "His style and build", note: "Pick a style, or build him yourself", go: () => go("style") },
              { label: "His look and gear", note: "Face, hair, beard, tattoos, body, what he wears", go: () => go("look") },
              { label: "His number and background", note: `Number ${who.num || "?"}, from ${who.town || "nowhere yet"}, and his story so far`, go: () => go("name") },
            ]}
          />
        ) : undefined
      }
      fill={step === "style" || step === "build" || step === "look"}
    >
      {step === "start" && t && build && (
        <StartStep where={where} onWhere={setWhere} sport={sport} ready={(p) => !!kit.engine.tables[p]} pos={pos} onPos={setPosition} who={who} onWho={setWho} man={preview} colors={COLORS} onSkin={(skin) => setLook({ ...look, skin })} onShuffle={() => setLook(randomLook())} line={`${t.archetype(build).name}, ${feet(build.body.ht)}, ${build.body.wt} lb.`} />
      )}
      {step === "style" && t && <StylePicker table={t} styles={styles} at={style} who={preview} colors={COLORS} onPick={pickStyle} onPlay={() => (pickStyle(style), setBuilt(true), home())} onChange={() => (pickStyle(style), go("build"))} />}
      {step === "build" && t && build && <BuildScreen table={t} engine={kit.engine} sport={sport} build={build} who={preview} colors={COLORS} onBuild={setBuild} onDone={() => (setBuilt(true), home())} doneLabel="That's him" />}
      {step === "look" && <LookEditor player={preview} colors={COLORS} gear={kit.world.gear} onLook={setLook} onGear={setGear} />}
      {step === "name" && t && build && (
        <NameStep kit={kit} table={t} build={build} preview={preview} colors={COLORS} who={who} onWho={setWho} origin={origin} onOrigin={setOrigin} />
      )}
    </Page>
  );
}
