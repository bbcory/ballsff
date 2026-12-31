/**
 * Jump In · Practice (site-admin testing only, like the rest of Rebuild). Your
 * offense runs passes, runs and screens against a defense on the same field a
 * real game uses (play-field.tsx has the controls). Nothing here touches the
 * save.
 */
import { called as shownName, theTeams } from "@/lib/rebuild/called";
import { GameScreen } from "./sideways";
import { ResultBanner } from "./banner";
import { saidLow, TouchdownStrip } from "./td-strip";
import { useEffect, useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { freshSeed, makeRng } from "@/lib/games/rng";
import { lineupFrom } from "@/lib/rebuild/depth";
import { userGameNow } from "@/lib/rebuild/live";
import { ALL_PLAYS, callFor, DEF_LOOKS, LOOK_NAME, type DefLook, type Play, type Slot } from "@/lib/rebuild/play/design";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { bookHeat, startOf, type Heat } from "@/lib/rebuild/play/arcade";
import { PlaySim, type PlayResult } from "@/lib/rebuild/play/sim";
import { depthOf, rosterOf, type RebuildSave } from "@/lib/rebuild/season";
import { kitFor, kitForDefense } from "./draw";
import { PlayField, type FieldPhase } from "./play-field";
import { easeFor, JumpSettings, starsIn, startRole, useJumpPrefs } from "./prefs";
import { PracticeBar } from "./hud";
import { CallSheet, DefenseSheet, LOOK_SHORT, LookStrip, PlayStrip, SUGGESTED, type Calling } from "./call-sheet";
import { nextDefRole, takeRole } from "./calls";
import { DefenseBar, LineBar, MotionTell, type Tray } from "./line-bar";
import { coachFront, frontWith } from "@/lib/rebuild/play/fronts";
import type { DefForm } from "@/lib/rebuild/formations";
import { formationsOn, menOf } from "@/lib/rebuild/play/men";
import { pickOffPlay, quickChecks, suggestLooks, suggestPlays } from "@/lib/rebuild/play/ai";
import { small } from "@/components/rebuild/gameday/small";

const START = 25;
const LOOKS: (DefLook | "any")[] = ["any", ...DEF_LOOKS];
const spot = (yl: number) => (yl === 50 ? "the 50" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);
const lastName = (n: string) => shownName(n, (x) => x.split(" ").slice(1).join(" ") || x);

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
  // (Before anybody is dressed: two of a team with one surname wear an initial.)
  useMemo(() => theTeams(rosterOf(save, save.team).map((x) => x.n), rosterOf(save, foe).map((x) => x.n)), [save, foe]);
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

  const [play, setPlay] = useState<Play>(ALL_PLAYS[0] as Play);
  /** What you've called on this field: the defense remembers here too, so you can see it happen. */
  const [called, setCalled] = useState<string[]>([]);
  const [tray, setTray] = useState<Tray>(null);
  const [picked, setPicked] = useState<Slot | null>(null);
  const [lineN, setLineN] = useState(0);
  const bump = () => setLineN((x) => x + 1);
  const [look, setLook] = useState<DefLook | "any">("any");
  const [los, setLos] = useState(START);
  const [phase, setPhase] = useState<FieldPhase>("pre");
  const [result, setResult] = useState<{ r: PlayResult; who?: string | undefined; mine?: boolean } | null>(null);
  const [tally, setTally] = useState<Tally>(ZERO);
  const [n, setN] = useState(0);
  const [sheet, setSheet] = useState<Calling>("strip");
  /** A play is already called on this rep (so the book goes back to the line, not the suggestions). */
  const [made, setMade] = useState(false);
  const [prefs, setPrefs] = useJumpPrefs();
  /** Who you play on defense: starts as your saved choice, and what you pick here carries from down to down. */
  const [arcade] = useState(arcadeOn);
  /** Arcade: both meters, yours first. */
  const heat = useRef<Heat>([0, 0]);
  const dRole = useRef<string>(startRole(prefs.defRole, arcade));
  const [settings, setSettings] = useState(false);
  const [forms] = useState(formationsOn);
  /** Your front here; what you call in a game is where it starts. */
  const [front, setFront] = useState<DefForm | undefined>(save.front);
  const frontOn = (p: Play, down: number, togo: number, as: DefLook) => {
    const t = side === "d" ? save.team : foe, f = forms ? frontWith((side === "d" && front) || coachFront(save.staff?.[t]?.def, p, down, togo), as, side === "d" ? off : def, depthOf(save, t), rosterOf(save, t)) : undefined;
    return f ? { front: f } : {};
  };

  // A fresh down whenever the play, the defense, the spot or the rep changes.
  const { sim, shown } = useMemo(() => {
    const arc = arcade ? { guess: true as const, arcade: startOf(heat.current, side === "o" ? 0 : 1, 1, 1, los) } : {};
    if (side === "d") {
      // Their offense, any down and distance; you start as the free safety until you tap someone else.
      const rng = makeRng(freshSeed());
      const [down, togo] = [1 + Math.floor(rng.next() * 3), 3 + Math.floor(rng.next() * 9)];
      const their = pickOffPlay(down, togo, los, rng);
      const s = new PlaySim({ ...arc, ...frontOn(their, down, togo, dLook), off: def, def: off, play: their, look: dLook, los, rng, ease: easeFor(prefs.level, false) });
      takeRole(s, dRole.current);
      return { sim: s, shown: dLook };
    }
    const real: DefLook = look === "any" ? (DEF_LOOKS[Math.floor(Math.random() * DEF_LOOKS.length)] as DefLook) : look;
    return { sim: new PlaySim({ ...arc, ...frontOn(play, 1, 10, real), ...(forms ? { men: menOf(off, rosterOf(save, save.team), save.men, save.fullback) } : {}), off, def, play, call: callFor(play), look: real, los, rng: makeRng(freshSeed()), seen: called, ease: easeFor(prefs.level, true) }), shown: real };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off, def, play, look, los, n, side, dLook, front]);
  useEffect(() => (setDReady(false), setTray(null), setPicked(null)), [sim]);
  const flip = () => (setSide((x) => (x === "o" ? "d" : "o")), setResult(null), setTally(ZERO), setMade(false), setSheet("strip"));
  // The practice field is always 1st and 10. In "Surprise me" they don't tell you what they're in.
  const sit = { down: 1, togo: 10, yl: los, history: called, look: look === "any" ? null : look, off, def, forms };
  const suggested = useMemo(() => suggestPlays(sit, makeRng(los * 31 + n * 7 + called.length), SUGGESTED), [los, n, called, look, off, def]); // eslint-disable-line react-hooks/exhaustive-deps
  const checks = useMemo(() => (sheet || onD ? [] : quickChecks(sit, sim.call.play, makeRng(los * 13 + n))), [sheet, onD, sim, lineN]); // eslint-disable-line react-hooks/exhaustive-deps
  const looks = useMemo(() => suggestLooks({ down: 1, togo: 10, yl: los, recent: [], off: def }), [los, def]);
  const setup = (
    <>
      {!onD && (
        <button type="button" onClick={() => setLook(LOOKS[(LOOKS.indexOf(look) + 1) % LOOKS.length] as DefLook | "any")}>
          vs {look === "any" ? "any defense" : LOOK_SHORT[look].toLowerCase()}
        </button>
      )}
      <button type="button" onClick={flip}>
        {onD ? "Play offense" : "Play defense"}
      </button>
    </>
  );
  const calling = settings || result ? null : sheet;
  const called1 = () => (setSheet(null), setMade(true), setTray(null), bump());
  const callPlay = (p: Play) => {
    if (p === play) sim.audible(p.id);
    else setPlay(p);
    called1();
  };
  const callLook = (l: DefLook) => (setDLook(l), called1());
  const back = () => setSheet(made ? null : "strip");

  const finish = (r: PlayResult, s: PlaySim) => {
    heat.current = bookHeat(s.userDef === null ? 0 : 1, r.heat, heat.current);
    if (s.userDef === null) setCalled((x) => [s.o.play.id, ...x].slice(0, 12));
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
    setMade(false);
    setSheet("strip");
    setResult(null);
    if (!r) return setN((x) => x + 1);
    const to = r.td || r.kind === "int" || r.kind === "fum" ? START : Math.max(1, Math.min(95, los + r.yards));
    if (to === los) setN((x) => x + 1);
    else setLos(to);
  };

  const r = result?.r;
  return (
    <GameScreen team={me} className="flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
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
            bare={calling === "book"}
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
        shownN={lineN}
        onLine={bump}
        busy={!!tray}
        onPick={
          onD
            ? undefined
            : (slot) => {
                if (!slot || sim.o.play.kind === "run") return setTray(null);
                setPicked(slot);
                setTray("hot");
              }
        }
        sheet={
          calling !== "book" ? undefined : onD ? (
            <DefenseSheet front={forms ? { now: front, set: setFront } : undefined} down={1} togo={10} yl={los} onPick={callLook} onBack={back} backLabel="Suggestions" />
          ) : (
            <CallSheet extra={forms} down={1} togo={10} yl={los} history={called} look={look === "any" ? null : look} current={made ? sim.call.play : undefined} onPick={callPlay} onBack={back} backLabel={made ? undefined : "Suggestions"} />
          )
        }
        calling={!!calling}
        top={
          settings ? (
            <JumpSettings prefs={prefs} update={setPrefs} onClose={() => setSettings(false)} stars={starsIn(sim, side)} />
          ) : phase === "pre" && onD ? calling ? null : (
            <div className="mt-2 flex flex-col items-center gap-1">
              <span className="jp-chip">Tap a defender to take him, drag to move him, then READY</span>
            </div>
          ) : phase === "pre" ? (
            <div className="mt-2 flex flex-col items-center gap-1">
              <MotionTell sim={sim} />
              {!tray && look !== "any" && <span className="jp-chip">They&apos;re in {LOOK_NAME[shown].toLowerCase()}</span>}
            </div>
          ) : phase === "done" && r && saidLow(r) ? (
            <TouchdownStrip r={r} def={onD}>
              <span className="jp-chip">
                {result?.who ? `${lastName(result.who)} · ` : ""}
                {r.note}
              </span>
            </TouchdownStrip>
          ) : phase === "done" && r ? (
            <div className="mt-3 flex flex-col items-center gap-1">
              <ResultBanner r={r} def={onD} />
              {result?.mine && <span className="jp-first-down">Your play</span>}
              <span className="jp-chip">
                {result?.who ? `${shownName(result.who, lastName)} · ` : ""}
                {r.note}
                {(r.kind === "pass" && sim.o.play.kind !== "run") || r.kind === "inc" ? ` · ${r.air} air yards` : ""} · vs {LOOK_NAME[shown]}
              </span>
            </div>
          ) : null
        }
        panel={
          phase === "done" ? (
            <div className="grid grid-cols-2 gap-2 border-l-4 border-[var(--tm-ink)] bg-background/85 p-2">
              <button type="button" onClick={again} className="rb-ghost">
                <RotateCcw className="h-4 w-4" /> Run it back
              </button>
              <button type="button" onClick={nextPlay} className="rb-cta">
                Next play
              </button>
              <button type="button" onClick={() => (setTally(ZERO), setResult(null), los === START ? setN((x) => x + 1) : setLos(START))} className={`col-span-2 text-center ${small("text-[11px]")} text-muted-foreground underline`}>
                Back to the {START}, clear stats
              </button>
            </div>
          ) : settings ? null : calling ? (
            onD ? (
              <LookStrip front={sim?.o.front?.id} suggested={looks} onPick={callLook} onBook={() => setSheet("book")} side={setup} />
            ) : (
              <PlayStrip suggested={suggested} history={called} onPick={callPlay} onBook={() => setSheet("book")} side={setup} />
            )
          ) : onD ? (
            <DefenseBar
              sim={sim}
              tray={tray === "audible"}
              setTray={(o) => setTray(o ? "audible" : null)}
              onChange={bump}
              onWho={() => {
                dRole.current = nextDefRole(sim.userDef ? (sim.byId.get(sim.userDef)?.role ?? dRole.current) : dRole.current);
                takeRole(sim, dRole.current);
                bump();
              }}
              ready={dReady}
              onReady={() => (setTray(null), setDReady(true))}
            />
          ) : (
            <LineBar
              sim={sim}
              checks={checks}
              history={called}
              tray={tray}
              setTray={setTray}
              picked={picked}
              setPicked={setPicked}
              onChange={bump}
              onBook={() => setSheet("book")}
              onSnap={() => {
                setTray(null);
                sim.snap();
              }}
            />
          )
        }
      />
    </GameScreen>
  );
}
