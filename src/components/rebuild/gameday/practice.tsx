/**
 * Jump In · Practice (site-admin testing only, like the rest of Rebuild). Your
 * offense runs passes, runs and screens against a defense on the same field a
 * real game uses (play-field.tsx has the controls). Nothing here touches the
 * save.
 */
import { useMemo, useState } from "react";
import { RotateCcw, X } from "lucide-react";
import { freshSeed, makeRng } from "@/lib/games/rng";
import { lineupFrom } from "@/lib/rebuild/depth";
import { userGameNow } from "@/lib/rebuild/live";
import { DEF_LOOKS, LOOK_NAME, PASS_PLAYS, RUN_PLAYS, SCREEN_PLAYS, type DefLook, type Play } from "@/lib/rebuild/play/design";
import { PlaySim, type PlayResult } from "@/lib/rebuild/play/sim";
import { depthOf, rosterOf, type RebuildSave } from "@/lib/rebuild/season";
import { kitFor } from "./draw";
import { PlayField, type FieldPhase } from "./play-field";

const START = 25;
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

const GROUPS = [
  { k: "pass", label: "Pass", plays: PASS_PLAYS },
  { k: "run", label: "Run", plays: RUN_PLAYS },
  { k: "screen", label: "Screen", plays: SCREEN_PLAYS },
] as const;

export function headlineOf(r: PlayResult): string {
  return r.td
    ? "Touchdown"
    : r.kind === "pass" || r.kind === "run"
      ? `${r.yards > 0 ? "+" : ""}${r.yards} ${Math.abs(r.yards) === 1 ? "yard" : "yards"}`
      : r.kind === "inc"
        ? "Incomplete"
        : r.kind === "int"
          ? "Intercepted"
          : r.kind === "sack"
            ? `Sack, ${r.yards}`
            : "Thrown away";
}
export const bannerTone = (r: PlayResult) =>
  r.td || ((r.kind === "pass" || r.kind === "run") && r.yards >= 10) ? "bg-primary text-primary-foreground" : r.kind === "int" || r.kind === "sack" ? "bg-destructive text-destructive-foreground" : "bg-background/90";

export function JumpInPractice({ save, onClose }: { save: RebuildSave; onClose: () => void }) {
  const next = userGameNow(save);
  const [foe, setFoe] = useState(() => (next ? (next.h === save.team ? next.a : next.h) : (save.team + 1) % save.teams.length));
  const off = useMemo(() => lineupFrom(depthOf(save, save.team), rosterOf(save, save.team)), [save]);
  const def = useMemo(() => lineupFrom(depthOf(save, foe), rosterOf(save, foe)), [save, foe]);
  const me = save.teams[save.team];
  const them = save.teams[foe];
  const kit = useMemo(() => kitFor(me, them), [me, them]);

  const [play, setPlay] = useState<Play>(PASS_PLAYS[0] as Play);
  const [look, setLook] = useState<DefLook | "any">("any");
  const [los, setLos] = useState(START);
  const [phase, setPhase] = useState<FieldPhase>("pre");
  const [result, setResult] = useState<{ r: PlayResult; who?: string | undefined } | null>(null);
  const [tally, setTally] = useState<Tally>(ZERO);
  const [n, setN] = useState(0);

  // A fresh down whenever the play, the defense, the spot or the rep changes.
  const { sim, shown } = useMemo(() => {
    const real: DefLook = look === "any" ? (DEF_LOOKS[Math.floor(Math.random() * DEF_LOOKS.length)] as DefLook) : look;
    return { sim: new PlaySim({ off, def, play, look: real, los, rng: makeRng(freshSeed()) }), shown: real };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [off, def, play, look, los, n]);

  const finish = (r: PlayResult, s: PlaySim) => {
    setResult({ r, who: r.target ? s.byId.get(r.target)?.p.n : undefined });
    setTally((t) => ({
      att: t.att + (r.kind === "sack" || r.kind === "run" ? 0 : 1),
      cmp: t.cmp + (r.kind === "pass" ? 1 : 0),
      yds: t.yds + (r.kind === "pass" ? r.yards : 0),
      car: t.car + (r.kind === "run" ? 1 : 0),
      ryd: t.ryd + (r.kind === "run" ? r.yards : 0),
      td: t.td + (r.td ? 1 : 0),
      int: t.int + (r.kind === "int" ? 1 : 0),
      sack: t.sack + (r.kind === "sack" ? 1 : 0),
    }));
  };
  const again = () => (setResult(null), setN((x) => x + 1));
  const nextPlay = () => {
    const r = result?.r;
    setResult(null);
    if (!r) return setN((x) => x + 1);
    const to = r.td || r.kind === "int" ? START : Math.max(1, Math.min(95, los + r.yards));
    if (to === los) setN((x) => x + 1);
    else setLos(to);
  };

  const r = result?.r;
  return (
    <div className="fixed inset-0 z-50 flex select-none flex-col bg-background" style={{ touchAction: "none" }}>
      <div className="flex items-center justify-between gap-2 border-b border-border px-3 pb-2 pt-[calc(0.5rem+var(--safe-top,0px))]">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">Jump In · Practice</div>
          <div className="truncate text-[11px] text-muted-foreground">
            {me?.ab} offense vs{" "}
            <button type="button" className="font-semibold text-foreground underline" onClick={() => setFoe((f) => ((f + 1) % save.teams.length === save.team ? (f + 2) % save.teams.length : (f + 1) % save.teams.length))}>
              {them?.ab} defense
            </button>{" "}
            · ball on {spot(los)}
          </div>
        </div>
        <div className="shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">
          <div className="font-semibold text-foreground">
            {tally.cmp}/{tally.att} · {tally.yds} yds
          </div>
          <div>
            {tally.car} run · {tally.ryd} yds · {tally.td} TD · {tally.int} INT
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="shrink-0 rounded-full bg-surface-2 p-1.5">
          <X className="h-4 w-4" />
        </button>
      </div>

      <PlayField
        sim={sim}
        kit={kit}
        toGo={10}
        onPhase={setPhase}
        onResult={finish}
        top={
          phase === "pre" ? (
            <div className="pointer-events-none absolute inset-x-0 top-3 flex flex-col items-center gap-1">
              <span className="rounded-full bg-background/85 px-3 py-1 text-xs font-semibold">Tap the field to snap</span>
              {look !== "any" && <span className="rounded-full bg-background/70 px-2 py-0.5 text-[11px] text-muted-foreground">{LOOK_NAME[shown]}</span>}
            </div>
          ) : phase === "done" && r ? (
            <div className="pointer-events-none absolute inset-x-0 top-4 flex flex-col items-center gap-1">
              <span className={`rounded-xl px-4 py-1.5 font-display text-2xl ${bannerTone(r)}`}>{headlineOf(r)}</span>
              <span className="rounded-full bg-background/85 px-3 py-1 text-xs">
                {result?.who ? `${lastName(result.who)} · ` : ""}
                {r.note}
                {(r.kind === "pass" && play.kind !== "run") || r.kind === "inc" ? ` · ${r.air} air yards` : ""} · vs {LOOK_NAME[shown]}
              </span>
            </div>
          ) : null
        }
        panel={
          phase === "done" ? (
            <div className="grid h-full grid-cols-2 content-center gap-2">
              <button type="button" onClick={again} className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-border bg-surface text-sm font-semibold">
                <RotateCcw className="h-4 w-4" /> Run it back
              </button>
              <button type="button" onClick={nextPlay} className="h-12 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
                Next play
              </button>
              <button type="button" onClick={() => (setTally(ZERO), setResult(null), los === START ? setN((x) => x + 1) : setLos(START))} className="col-span-2 text-center text-[11px] text-muted-foreground underline">
                Reset to the {START} and clear the stat line
              </button>
            </div>
          ) : (
            <div className="flex h-full flex-col justify-center gap-1.5">
              <div className="flex items-center gap-1.5">
                <div className="flex shrink-0 gap-0.5 rounded-xl border border-border bg-surface p-0.5">
                  {GROUPS.map((g) => (
                    <button key={g.k} type="button" onClick={() => setPlay(g.plays[0] as Play)} className={`h-9 rounded-lg px-2.5 text-xs font-semibold ${play.kind === g.k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                      {g.label}
                    </button>
                  ))}
                </div>
                <div className="flex min-w-0 flex-1 gap-1.5 overflow-x-auto" data-no-pull>
                  {(GROUPS.find((g) => g.k === play.kind)?.plays ?? PASS_PLAYS).map((p) => (
                    <button key={p.id} type="button" onClick={() => setPlay(p)} className={`h-10 shrink-0 rounded-xl px-3 text-sm font-semibold ${play.id === p.id ? "bg-secondary text-secondary-foreground ring-1 ring-primary" : "border border-border bg-surface"}`}>
                      {p.name}
                    </button>
                  ))}
                </div>
              </div>
              <p className="line-clamp-2 min-h-8 text-[11px] leading-4 text-muted-foreground">
                {play.note} {play.kind === "run" ? "Yellow line = the run." : "Yellow route = first read."} Bars = blockers.
              </p>
              <div className="flex gap-1.5 overflow-x-auto" data-no-pull>
                {(["any", ...DEF_LOOKS] as const).map((k) => (
                  <button key={k} type="button" onClick={() => setLook(k)} className={`h-8 shrink-0 rounded-lg px-2.5 text-xs font-semibold ${look === k ? "bg-secondary text-secondary-foreground ring-1 ring-primary" : "border border-border bg-surface text-muted-foreground"}`}>
                    {k === "any" ? "Defense: surprise me" : LOOK_NAME[k]}
                  </button>
                ))}
              </div>
            </div>
          )
        }
      />
    </div>
  );
}
