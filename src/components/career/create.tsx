/**
 * Career — making him. The quick way: a position, a style, a name. Or change the build and his look on the way (maker.tsx, look-editor.tsx).
 */
import { useEffect, useMemo, useState } from "react";
import type { Build, CareerPos, CareerSport, CareerSave, Pie } from "@/lib/career/contract";
import { CAREER_POSITIONS, nextDraft, startYear } from "@/lib/career/contract";
import { stylesOf } from "@/lib/career/build";
import { newCareer, newSeed, type Kit } from "@/lib/career/core";
import { POS_LONG } from "@/lib/career/stats";
import { Page } from "@/components/rebuild/app/frame";
import { haptic } from "@/lib/haptics";
import { useArcade } from "./arcade-place";
import { LookEditor, randomLook } from "./look-editor";
import { BuildScreen, StylePicker } from "./maker";
import { NameStep, newWho } from "./name-step";

const STEPS = ["pos", "style", "build", "look", "name"] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, string> = { pos: "Your position", style: "Your style", build: "Your build", look: "Your look", name: "Your name" };
const NOBODY: Build["body"] = { ht: 77, wt: 210, arm: 80, hand: "right" };
const COLORS = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };
const JOB: Record<CareerPos, string> = {
  QB: "Every play starts in your hands", RB: "Run it, catch it, pick up the blitz", WR: "Get open and go get it", TE: "Half lineman, half receiver", EDGE: "Get to the quarterback", LB: "Read it first, hit it first", CB: "One on one, all day", S: "The last one back there",
  PG: "Run the offense", SG: "Score", SF: "A bit of everything", PF: "Inside, outside, glass", C: "Own the paint",
};

export function CreatePlayer({ kit, sport, slot, onBack, onDone }: { kit: Kit; sport: CareerSport; slot: number; onBack: () => void; onDone: (s: CareerSave) => void }) {
  /** The steps he has been through, the one he's on last: the quick way skips some, and back goes the way he came. */
  const [way, setWay] = useState<Step[]>(["pos"]);
  const step = way.at(-1)!;
  const [pos, setPos] = useState<CareerPos | null>(null);
  const [style, setStyle] = useState(0);
  const [build, setBuild] = useState<(Build & { pie: Pie }) | null>(null);
  const [look, setLook] = useState(randomLook);
  const [gear, setGear] = useState<Record<string, Record<string, string>>>({ home: {} });
  const [origin, setOrigin] = useState(kit.world.origins[0]!.id);
  // Only his name is asked for. The rest is filled in, and can be changed.
  const [who, setWho] = useState(() => newWho(sport));
  const [err, setErr] = useState<string | null>(null);
  const t = pos ? kit.engine.tables[pos] : undefined;
  const styles = useMemo(() => (t ? stylesOf(t) : []), [t]);
  const go = (to: Step) => (haptic("light"), setErr(null), setWay((w) => [...w, to]));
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
  const start = () => {
    haptic("light");
    try {
      onDone(newCareer(kit, sport, slot, { first: who.first.trim(), last: who.last.trim(), num: who.num, town: who.town.trim(), origin, build: build!, look, gear }, startYear(sport, nextDraft(sport, new Date())), newSeed(Math.random()), Date.now(), !!arcade));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  };
  return (
    <Page
      title={step === "style" && pos ? POS_LONG[pos] : TITLE[step]}
      onBack={() => (setErr(null), way.length === 1 ? onBack() : setWay(way.slice(0, -1)))}
      right={step === "name" || step === "pos" ? <span className="w-[2.6rem]" /> : <button type="button" onClick={() => go("name")} className="min-h-11 w-[2.6rem] text-right text-[14px] font-semibold text-muted-foreground">Skip</button>}
      foot={
        step === "look" ? (
          <button type="button" onClick={() => go("name")} className="rx-cta">
            Next: his name
          </button>
        ) : step === "name" ? (
          <>
            {err && <p className="mb-2 text-center text-[13px] text-muted-foreground">{err}</p>}
            <button type="button" disabled={!named} onClick={start} className="rx-cta">
              Start senior year
            </button>
          </>
        ) : undefined
      }
      fill={step === "style" || step === "build" || step === "look"}
    >
      {step === "pos" && (
        <div className="cr-posgrid">
          {CAREER_POSITIONS[sport].map((p) => {
            const tb = kit.engine.tables[p];
            return (
              <button
                key={p}
                type="button"
                disabled={!tb}
                onClick={() => {
                  if (tb && pos !== p) {
                    const b = tb.starters[0]!.build;
                    setPos(p);
                    setStyle(0);
                    setBuild({ ...b, pie: b.pie! });
                  }
                  go("style");
                }}
              >
                <b>{p}</b>
                <span>{POS_LONG[p]}</span>
                <small>{tb ? JOB[p] : "Not ready yet"}</small>
              </button>
            );
          })}
        </div>
      )}
      {step === "style" && t && <StylePicker table={t} styles={styles} at={style} who={preview} colors={COLORS} onPick={pickStyle} onPlay={() => (pickStyle(style), go("name"))} onChange={() => (pickStyle(style), go("build"))} />}
      {step === "build" && t && build && <BuildScreen table={t} engine={kit.engine} sport={sport} build={build} who={preview} colors={COLORS} onBuild={setBuild} onDone={() => go("look")} doneLabel="Next: his look" />}
      {step === "look" && <LookEditor player={preview} colors={COLORS} gear={kit.world.gear} onLook={setLook} onGear={setGear} />}
      {step === "name" && t && build && (
        <NameStep kit={kit} table={t} build={build} preview={preview} colors={COLORS} who={who} onWho={setWho} origin={origin} onOrigin={setOrigin} />
      )}
    </Page>
  );
}
