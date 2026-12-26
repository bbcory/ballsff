/**
 * Career — making him. The quick way: a position, a style, a name. Or change the build and his look on the way (maker.tsx, look-editor.tsx).
 */
import { useEffect, useMemo, useState } from "react";
import type { Build, CareerPos, CareerSport, CareerSave, Pie } from "@/lib/career/contract";
import { CAREER_POSITIONS, nextDraft, startYear } from "@/lib/career/contract";
import { stylesOf } from "@/lib/career/build";
import { newCareer, newSeed, type Kit } from "@/lib/career/core";
import { BUILDER_TOP } from "@/lib/career/math";
import { feet, POS_LONG } from "@/lib/career/stats";
import { Page } from "@/components/rebuild/app/frame";
import { haptic } from "@/lib/haptics";
import { Chips } from "./bits";
import { Figure } from "./figure";
import { LookEditor, randomLook } from "./look-editor";
import { BuildScreen, StylePicker } from "./maker";

const STEPS = ["pos", "style", "build", "look", "name"] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, string> = { pos: "Your position", style: "Your style", build: "Your build", look: "Your look", name: "Your name" };
const TOWNS = ["Akron", "Baton Rouge", "Compton", "Dayton", "Fresno", "Gary", "Macon", "Mobile", "Newark", "Oakland", "Pensacola", "Tulsa"];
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
  const [who, setWho] = useState(() => ({ first: "", last: "", num: String(Math.floor(Math.random() * 55) + (sport === "nba" ? 0 : 1)), town: TOWNS[Math.floor(Math.random() * TOWNS.length)]! }));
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
  const start = () => {
    haptic("light");
    try {
      onDone(newCareer(kit, sport, slot, { first: who.first.trim(), last: who.last.trim(), num: who.num, town: who.town.trim(), origin, build: build!, look, gear }, startYear(sport, nextDraft(sport, new Date())), newSeed(Math.random()), Date.now()));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "That didn't work. Try again.");
    }
  };
  const from = kit.world.origins.find((o) => o.id === origin);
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
        <div className="grid gap-3.5">
          <Figure player={preview} colors={COLORS} shot="body" className="cr-mk-name-man" />
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name" value={who.first} max={14} onChange={(first) => setWho({ ...who, first })} />
            <Field label="Last name" value={who.last} max={16} onChange={(last) => setWho({ ...who, last })} />
          </div>
          <div className="grid grid-cols-[1fr_6.5rem] gap-3">
            <Field label="Hometown" value={who.town} max={24} onChange={(town) => setWho({ ...who, town })} />
            <Field label="Number" value={who.num} max={2} number onChange={(num) => setWho({ ...who, num: num.replace(/\D/g, "") })} />
          </div>
          <Chips label="Where he comes from" value={origin} options={kit.world.origins.map((o) => ({ v: o.id, label: o.name }))} onPick={setOrigin} />
          <p className="px-1 text-[14px] leading-snug text-muted-foreground">{from?.note}</p>
          <p className="px-1 text-[14px] leading-snug text-muted-foreground">
            {t.archetype(build).name}, {feet(build.body.ht)}, {build.body.wt} lb. He starts around {t.overall(t.start(build, 17))} overall and grows to {t.overall(build.ceil)}. What's past {BUILDER_TOP} he earns.
          </p>
        </div>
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
