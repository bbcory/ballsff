/** Career — making him: position, background, body, the pies, skills, looks, name. Each step is one screen. */
import { useEffect, useMemo, useState } from "react";
import type { Build, CareerPos, CareerSport, CareerSave } from "@/lib/career/contract";
import { CAREER_POSITIONS, nextDraft, startYear } from "@/lib/career/contract";
import { newCareer, newSeed, type Kit } from "@/lib/career/core";
import { blankBuild, maxOf, settle, left as pointsLeft } from "@/lib/career/math";
import { evenPie, type PieKind } from "@/lib/career/pie";
import { feet, POS_LONG } from "@/lib/career/stats";
import { Page } from "@/components/rebuild/app/frame";
import { Sheet } from "@/components/rebuild/app/sheet";
import { haptic } from "@/lib/haptics";
import { BodySliders, SkillSliders, Starters } from "./builder";
import { PieEditor } from "./pie";
import { Figure } from "./figure";
import { LookEditor, randomLook } from "./look-editor";

const STEPS = ["pos", "origin", "body", "pie", "skills", "look", "name"] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, string> = { pos: "Your position", origin: "Where you come from", body: "Your body", pie: "What you'll be", skills: "Your skills", look: "Your look", name: "Your name" };
const COLORS = { c: "#22201d", c2: "#d9b45b", word: "CAREER" };
const JOB: Record<CareerPos, string> = {
  QB: "Every play starts in your hands", RB: "Run it, catch it, pick up the blitz", WR: "Get open and go get it", TE: "Half lineman, half receiver", EDGE: "Get to the quarterback", LB: "Read it first, hit it first", CB: "One on one, all day", S: "The last one back there",
  PG: "Run the offense", SG: "Score", SF: "A bit of everything", PF: "Inside, outside, glass", C: "Own the paint",
};

export function CreatePlayer({ kit, sport, slot, onBack, onDone }: { kit: Kit; sport: CareerSport; slot: number; onBack: () => void; onDone: (s: CareerSave) => void }) {
  const [step, setStep] = useState<Step>("pos");
  const [pos, setPos] = useState<CareerPos | null>(null);
  const [origin, setOrigin] = useState<string | null>(null);
  const [build, setBuild] = useState<Build | null>(null);
  const [look, setLook] = useState(randomLook);
  const [gear, setGear] = useState<Record<string, Record<string, string>>>({ home: {} });
  const [who, setWho] = useState({ first: "", last: "", num: "", town: "" });
  const [starters, setStarters] = useState(false);
  const [kind, setKind] = useState<PieKind>("skill");
  /** He has moved a slider himself: a new body keeps what he chose instead of spending the points again. */
  const [mine, setMine] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const t = pos ? kit.engine.tables[pos] : undefined;
  const at = STEPS.indexOf(step);
  // A new step starts at its top.
  useEffect(() => void document.querySelector(".rx-page-body")?.scrollTo({ top: 0 }), [step, kind]);
  const preview = useMemo(() => ({ id: "me-new", last: who.last || "Player", num: who.num || "0", sport, body: build?.body ?? { ht: 77, wt: 210, arm: 80, hand: "right" as const }, look, gear }), [who.last, who.num, sport, build?.body, look, gear]);
  const left = t && build ? Math.round(pointsLeft(t, build)) : 0;
  const cheap = t && build ? Math.min(...t.groups.flatMap((g) => g.attrs).filter((k) => (build.ceil[k] ?? 0) < maxOf(t, build.body, k, build.pie)).map((k) => t.cost(k, build.ceil[k]!, build.ceil[k]! + 1, build.body))) : Infinity;
  const named = who.first.trim() && who.last.trim() && who.num !== "" && who.town.trim();
  const next = () => {
    haptic("light");
    if (step === "pie" && kind === "skill") return setKind("body");
    if (step === "skills" && left >= Math.max(10, cheap) && !err) return setErr(`You still have ${left} points. Tap again to go on without them.`);
    setErr(null);
    if (step !== "name") return setStep(STEPS[at + 1]!);
    try {
      onDone(newCareer(kit, sport, slot, { first: who.first.trim(), last: who.last.trim(), num: who.num, town: who.town.trim(), origin: origin!, build: build!, look, gear }, startYear(sport, nextDraft(sport, new Date())), newSeed(Math.random()), Date.now()));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  };
  const can = step === "pos" ? !!pos : step === "origin" ? !!origin : step === "name" ? !!named : true;
  const label = step === "pos" ? (pos ? POS_LONG[pos] : "Pick a position") : step === "origin" ? (origin ? "That's me" : "Pick a background") : step === "name" ? "Start senior year" : "Next";
  const full = step === "body" || step === "skills" || step === "look";
  return (
    <Page
      title={TITLE[step]}
      onBack={() => (setErr(null), step === "pie" && kind === "body" ? setKind("skill") : at === 0 ? onBack() : setStep(STEPS[at - 1]!))}
      right={<span className="w-[2.6rem] text-right text-[13px] font-semibold tabular-nums text-muted-foreground">{at + 1}/{STEPS.length}</span>}
      foot={
        <>
          {err && <p className="mb-2 text-center text-[13px] text-muted-foreground">{err}</p>}
          <button type="button" disabled={!can} onClick={next} className="rx-cta">
            {label}
          </button>
        </>
      }
      fill={full}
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
                aria-pressed={pos === p}
                onClick={() => {
                  haptic("light");
                  setPos(p);
                  if (tb && build?.pos !== p) (setBuild(tb.starters[0]?.build ?? tb.fill(blankBuild(tb, undefined, evenPie(tb)))), setMine(false), setKind("skill"));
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
      {step === "origin" && (
        <div className="grid gap-3">
          {kit.world.origins.map((o) => (
            <button key={o.id} type="button" aria-pressed={origin === o.id} onClick={() => (haptic("light"), setOrigin(o.id))} className="rx-choice cr-pick">
              <span className="min-w-0 flex-1">
                <b>{o.name}</b>
                <span>{o.note}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {step === "body" && t && build && (
        <div className="cr-editor">
          <Figure player={preview} colors={COLORS} className="min-h-0 flex-1" />
          <BodySliders table={t} build={build} sport={sport} onChange={(b) => setBuild(mine ? b : t.fill(b))} />
        </div>
      )}
      {step === "pie" && t && build?.pie && (
        <>
          <PieEditor table={t} build={{ ...build, pie: build.pie }} kind={kind} onKind={setKind} onPie={(pie) => (setMine(false), setBuild(t.fill({ ...build, pie })))} />
          <button type="button" onClick={() => setStarters(true)} className="mx-auto mt-3 block h-11 px-4 text-[14px] font-semibold text-muted-foreground">
            Start from a ready-made build
          </button>
        </>
      )}
      {step === "skills" && t && build && (
        <SkillSliders table={t} build={build} onChange={(b) => (setErr(null), setMine(true), setBuild(b))} />
      )}
      {step === "look" && <LookEditor player={preview} colors={COLORS} gear={kit.world.gear} onLook={setLook} onGear={setGear} />}
      {step === "name" && t && build && (
        <div className="grid gap-3.5">
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name" value={who.first} max={14} onChange={(first) => setWho({ ...who, first })} />
            <Field label="Last name" value={who.last} max={16} onChange={(last) => setWho({ ...who, last })} />
          </div>
          <div className="grid grid-cols-[1fr_6.5rem] gap-3">
            <Field label="Hometown" value={who.town} max={24} onChange={(town) => setWho({ ...who, town })} />
            <Field label="Number" value={who.num} max={2} number onChange={(num) => setWho({ ...who, num: num.replace(/\D/g, "") })} />
          </div>
          <div className="cr-id">
            <span className="cr-id-num">{who.num || "00"}</span>
            <span className="min-w-0">
              <b>{`${who.first || "First"} ${who.last || "Last"}`}</b>
              <span>
                {t.archetype(build).name}, {POS_LONG[build.pos].toLowerCase()}
              </span>
              <span>
                {feet(build.body.ht)}, {build.body.wt} lb{who.town ? `, ${who.town}` : ""}
              </span>
            </span>
          </div>
          <p className="px-1 text-[13px] leading-snug text-muted-foreground">You start well below what you built. High school, college and every game after that is how you get there.</p>
        </div>
      )}
      {starters && t && build && (
        <Sheet title="Ready-made builds" onClose={() => setStarters(false)}>
          <Starters table={t} build={build} onPick={(b) => (setBuild(b), setMine(false), setStarters(false), setErr(null))} />
        </Sheet>
      )}
    </Page>
  );
}

function Field({ label, value, max, number, onChange }: { label: string; value: string; max: number; number?: boolean; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="rx-set-h">{label}</span>
      <input value={value} maxLength={max} inputMode={number ? "numeric" : "text"} autoComplete="off" autoCorrect="off" autoCapitalize="words" onChange={(e) => onChange(e.target.value)} className="cr-input" />
    </label>
  );
}
