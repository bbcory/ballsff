/**
 * Jump In · Practice (site-admin testing only, like the rest of Rebuild). Your
 * offense runs passes, runs and screens against a defense on the same field a
 * real game uses (play-field.tsx has the controls). Nothing here touches the
 * save.
 */
import { GameScreen, isSideways } from "./sideways";
import { ResultBanner } from "./banner";
import { useEffect, useMemo, useState } from "react";
import { RotateCcw } from "lucide-react";
import { freshSeed, makeRng } from "@/lib/games/rng";
import { lineupFrom } from "@/lib/rebuild/depth";
import { userGameNow } from "@/lib/rebuild/live";
import { DEF_LOOKS, LOOK_NAME, type DefLook, type Slot } from "@/lib/rebuild/play/design";
import { PlaySim, type PlayResult } from "@/lib/rebuild/play/sim";
import { depthOf, rosterOf, type RebuildSave } from "@/lib/rebuild/season";
import { kitFor, kitForDefense } from "./draw";
import { PlayField, type FieldPhase } from "./play-field";
import { easeFor, JumpSettings, starsIn, useJumpPrefs } from "./prefs";
import { PracticeBar } from "./hud";
import { CycleButton, defJob, DefenseSheet, firstCall, motionOf, nextDefRole, PlayPicker, takeRole, type Call } from "./play-picker";
import { pickOffPlay } from "@/lib/rebuild/play/ai";

const START = 25;
const LOOKS: (DefLook | "any")[] = ["any", ...DEF_LOOKS];
const LOOK_SHORT: Record<DefLook, string> = { man: "Man", zone: "Zone", deep: "Deep zone", blitz: "Blitz" };
const spot = (yl: number) => (yl === 50 ? "the 50" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);
const lastName = (n: string) => n.split(" ").slice(1).join(" ") || n;

interface Tally {
  att: number;
  cmp: number;
  yds: number;
  car: number;
  ryd: number;
  td: number;
  int: number;
  sack: number;
}
const ZERO: Tally = { att: 0, cmp: 0, yds: 0, car: 0, ryd: 0, td: 0, int: 0, sack: 0 };

export function headlineOf(r: PlayResult): string {
  return r.td
    ? "Touchdown"
    : r.kind === "pass" || r.kind === "run"
      ? `${r.yards > 0 ? "+" : ""}${r.yards} ${Math.abs(r.yards) === 1 ? "yard" : "yards"}`
      : r.kind === "inc"
        ? "Incomplete"
        : r.kind === "int"
          ? r.defTd
            ? "Pick six"
            : r.ret
              ? `Intercepted, +${r.ret} back`
              : "Intercepted"
          : r.kind === "fum"
            ? "Fumble lost"
          : r.kind === "sack"
            ? `Sack, ${r.yards}`
            : "Thrown away";
}
/** Banner color for a result: gold for a good one, red for a bad one. On defense, good and bad swap. */
export const bannerTone = (r: PlayResult, forDefense = false) => {
  const offGood = r.td || ((r.kind === "pass" || r.kind === "run") && r.yards >= 10);
  const offBad = r.kind === "int" || r.kind === "sack" || r.kind === "fum";
  const good = forDefense ? offBad || r.kind === "inc" || ((r.kind === "pass" || r.kind === "run") && r.yards <= 2 && !r.td) : offGood;
  const bad = forDefense ? offGood : offBad;
  return good ? "bg-primary text-primary-foreground" : bad ? "bg-destructive text-destructive-foreground" : "bg-background/90";
};

export function JumpInPractice({ save, onClose }: { save: RebuildSave; onClose: () => void }) {
  const next = userGameNow(save);
  const [foe, setFoe] = useState(() => (next ? (next.h === save.team ? next.a : next.h) : (save.team + 1) % save.teams.length));
  const off = useMemo(() => lineupFrom(depthOf(save, save.team), rosterOf(save, save.team)), [save]);
  const def = useMemo(() => lineupFrom(depthOf(save, foe), rosterOf(save, foe)), [save, foe]);
  const me = save.teams[save.team];
  const them = save.teams[foe];
  const kit = useMemo(() => kitFor(me, them, me), [me, them]);
  const kitD = useMemo(() => kitForDefense(me, them, me), [me, them]);
  /** Which side you're practicing. On defense the computer runs their offense. */
  const [side, setSide] = useState<"o" | "d">("o");
  const [dLook, setDLook] = useState<DefLook>("zone");
  const [dReady, setDReady] = useState(false);
  /** Who you play on defense; kept from down to down. */

  const onD = side === "d";

  const [call, setCall] = useState<Call>(firstCall);
  const [picked, setPicked] = useState<{ slot: Slot; name: string } | null>(null);
  const play = call.play;
  const [look, setLook] = useState<DefLook | "any">("any");
  const [los, setLos] = useState(START);
  const [phase, setPhase] = useState<FieldPhase>("pre");
  const [result, setResult] = useState<{ r: PlayResult; who?: string | undefined; mine?: boolean } | null>(null);
  const [tally, setTally] = useState<Tally>(ZERO);
  const [n, setN] = useState(0);
  const [sheet, setSheet] = useState(true);
  const [prefs, setPrefs] = useJumpPrefs();
  /** Who you play on defense: starts as your saved choice, and what you pick here carries from down to down. */
  const [dRole, setDRole] = useState(prefs.defRole);
  const [settings, setSettings] = useState(false);
  const compact = isSideways() || (typeof window !== "undefined" && window.innerHeight < 740);

  // A fresh down whenever the play, the defense, the spot or the rep changes.
  const { sim, shown } = useMemo(() => {
    if (side === "d") {
      // Their offense, any down and distance; you start as the free safety until you tap someone else.
      const rng = makeRng(freshSeed());
      const their = pickOffPlay(1 + Math.floor(rng.next() * 3), 3 + Math.floor(rng.next() * 9), los, rng);
      const s = new PlaySim({ off: def, def: off, play: their, look: dLook, los, rng, ease: easeFor(prefs.level, false) });
      takeRole(s, dRole);
      return { sim: s, shown: dLook };
    }
    const real: DefLook = look === "any" ? (DEF_LOOKS[Math.floor(Math.random() * DEF_LOOKS.length)] as DefLook) : look;
    return { sim: new PlaySim({ off, def, play: call.play, look: real, los, rng: makeRng(freshSeed()), motion: motionOf(call), hot: call.hot, ease: easeFor(prefs.level, true) }), shown: real };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off, def, call, look, los, n, side, dLook, dRole]);
  useEffect(() => setDReady(false), [sim]);
  const flip = () => (setSide((x) => (x === "o" ? "d" : "o")), setResult(null), setTally(ZERO), setPicked(null));
  const sideButton = <CycleButton label="You play" value={onD ? "Defense" : "Offense"} onNext={flip} disabled={dReady} />;

  const finish = (r: PlayResult, s: PlaySim) => {
    setResult({ r, who: r.target ? s.byId.get(r.target)?.p.n : undefined, mine: s.userDef !== null && r.by === s.userDef && !r.td });
    setTally((t) => ({
      att: t.att + (r.kind === "sack" || r.kind === "run" || (r.kind === "fum" && !r.air) ? 0 : 1),
      cmp: t.cmp + (r.kind === "pass" ? 1 : 0),
      yds: t.yds + (r.kind === "pass" ? r.yards : 0),
      car: t.car + (r.kind === "run" ? 1 : 0),
      ryd: t.ryd + (r.kind === "run" ? r.yards : 0),
      td: t.td + (r.td ? 1 : 0),
      int: t.int + (r.kind === "int" || r.kind === "fum" ? 1 : 0),
      sack: t.sack + (r.kind === "sack" ? 1 : 0),
    }));
  };
  const again = () => (setResult(null), setN((x) => x + 1));
  const nextPlay = () => {
    const r = result?.r;
    setResult(null);
    if (!r) return setN((x) => x + 1);
    const to = r.td || r.kind === "int" || r.kind === "fum" ? START : Math.max(1, Math.min(95, los + r.yards));
    if (to === los) setN((x) => x + 1);
    else setLos(to);
  };

  const r = result?.r;
  return (
    <GameScreen className="flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
      <PlayField
        sim={sim}
        kit={onD ? kitD : kit}
        side={side}
        ready={dReady}
        toGo={10}
        onPhase={setPhase}
        onResult={finish}
        tap={prefs.tap}
        sound={prefs.sound}
        buzz={prefs.buzz}
        autoSwitch={prefs.autoSwitch}
        bug={
          <PracticeBar
            me={me}
            them={them}
            yl={los}
            onFoe={() => setFoe((f) => ((f + 1) % save.teams.length === save.team ? (f + 2) % save.teams.length : (f + 1) % save.teams.length))}
            onClose={onClose}
            onSettings={() => setSettings((x) => !x)}
            line={
              <>
                {tally.cmp}/{tally.att} · {tally.yds} yds · {tally.car} run · {tally.ryd} yds · {tally.td} TD · {tally.int} INT
              </>
            }
          />
        }
        onPick={onD || play.kind === "run" ? undefined : (slot, name) => setPicked({ slot, name })}
        top={
          settings ? (
            <JumpSettings prefs={prefs} update={setPrefs} onClose={() => setSettings(false)} stars={starsIn(sim, side)} />
          ) : phase === "pre" && onD ? (
            <div className="mt-2 flex flex-col items-center gap-1">
              <span className="rounded-full bg-background/85 px-3 py-1 text-xs font-semibold">You're on defense</span>
              <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground">Tap a defender to take him. Drag to move him. Then Ready</span>
            </div>
          ) : phase === "pre" ? (
            <div className="mt-2 flex flex-col items-center gap-1">
              <span className="rounded-full bg-background/85 px-3 py-1 text-xs font-semibold">Tap the field to snap</span>
              {play.kind !== "run" && <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground">Tap a player to change his route</span>}
              {look !== "any" && <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground">{LOOK_NAME[shown]}</span>}
            </div>
          ) : phase === "done" && r ? (
            <div className="mt-3 flex flex-col items-center gap-1">
              <ResultBanner r={r} def={onD} />
              {result?.mine && <span className="animate-in fade-in rounded-full bg-primary px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-primary-foreground">Your play</span>}
              <span className="rounded-full bg-background/85 px-3 py-1 text-xs">
                {result?.who ? `${lastName(result.who)} · ` : ""}
                {r.note}
                {(r.kind === "pass" && sim.o.play.kind !== "run") || r.kind === "inc" ? ` · ${r.air} air yards` : ""} · vs {LOOK_NAME[shown]}
              </span>
            </div>
          ) : null
        }
        panel={
          phase === "done" ? (
            <div className="grid grid-cols-2 gap-2 rounded-2xl border border-white/15 bg-background/85 p-2 backdrop-blur-md">
              <button type="button" onClick={again} className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface text-sm font-semibold">
                <RotateCcw className="h-4 w-4" /> Run it back
              </button>
              <button type="button" onClick={nextPlay} className="h-12 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                Next play
              </button>
              <button type="button" onClick={() => (setTally(ZERO), setResult(null), los === START ? setN((x) => x + 1) : setLos(START))} className="col-span-2 text-center text-[11px] text-muted-foreground underline">
                Back to the {START}, clear stats
              </button>
            </div>
          ) : onD ? (
            <DefenseSheet look={dLook} setLook={setDLook} ready={dReady} onReady={() => setDReady(true)} who={defJob(sim)?.who} job={defJob(sim)?.job} onWho={() => setDRole(nextDefRole(sim.userDef ? (sim.byId.get(sim.userDef)?.role ?? dRole) : dRole))} extra={sideButton} />
          ) : (
            <PlayPicker
              call={call}
              setCall={(c) => (setCall(c), setPicked(null))}
              picked={picked?.slot ?? null}
              pickedName={picked ? lastName(picked.name) : undefined}
              clearPicked={() => setPicked(null)}
              compact={compact}
              open={sheet}
              setOpen={setSheet}
              extra={
                <>
                  <CycleButton label="Defense" value={look === "any" ? "Surprise me" : LOOK_SHORT[look]} onNext={() => setLook(LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length] as DefLook | "any")} />
                  {sideButton}
                </>
              }
            />
          )
        }
      />
    </GameScreen>
  );
}
