/**
 * Jump In — a full game against the computer with no franchise behind it. Pick
 * the other team and which side you play, then kick off. The game runs on a
 * throwaway save (lib/rebuild/exhibition.ts). New look: a game that was cut off is kept and can be carried on (kept-exhibition.ts).
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Shuffle, X } from "lucide-react";
import { TeamMark } from "@/components/rebuild/kit";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { first, leaveFirstPlay } from "@/lib/rebuild/first-play";
import { startCall } from "@/lib/rebuild/live";
import { exhibitionSave, randomOpponent, scheduledOpponent } from "@/lib/rebuild/exhibition";
import { carryOn, dropKept, keepGame } from "@/lib/rebuild/kept-exhibition";
import type { RebuildPack } from "@/lib/rebuild/pack";
import { newSave, teamOverall, type RebuildSave } from "@/lib/rebuild/season";
import { JumpInGame } from "./game";
import { SidesPicker, useJumpPrefs } from "./prefs";
import { TeamGrid } from "./team-grid";

const newSeed = () => (Math.random() * 2 ** 32) >>> 0;

/** Your record in full games against the computer, kept on this phone. */
const RECORD_KEY = "bb-jumpin-exhibition";
type Record3 = { w: number; l: number; t: number };
function readRecord(): Record3 {
  try {
    const v = JSON.parse(localStorage.getItem(RECORD_KEY) ?? "{}") as Partial<Record3>;
    return { w: Number(v.w) || 0, l: Number(v.l) || 0, t: Number(v.t) || 0 };
  } catch {
    return { w: 0, l: 0, t: 0 };
  }
}

/** Does the opening kickoff of this game come to him? (The save is thrown away.) */
function receives(save: RebuildSave): boolean {
  const s = startCall(save, "jump");
  return !!s && s.game.receivedFirst === s.side;
}
export function JumpInExhibition({ pack, team, foe: against, onClose }: { pack: RebuildPack; team: number; /** Already picked the other team (Gameday): straight to kickoff. */ foe?: number | undefined; onClose: () => void }) {
  const [prefs, setPrefs] = useJumpPrefs();
  const base = useMemo(() => newSave(pack, team, 0, 1), [pack, team]);
  const real = useMemo(() => scheduledOpponent(pack, team), [pack, team]);
  const [opp, setOpp] = useState<number>(() => against ?? real ?? randomOpponent(pack, team, newSeed()));
  const [picking, setPicking] = useState(false);
  /** The game being played (null = still on the matchup screen). */
  const [seed, setSeed] = useState<number | null>(null);
  const live = useRef<RebuildSave | null>(null);
  const [, setTick] = useState(0);
  const [record, setRecord] = useState<Record3>({ w: 0, l: 0, t: 0 });
  useEffect(() => setRecord(readRecord()), []);
  /** A game played to the final whistle counts once (leaving early never does: only the game's own end calls this). */
  const settled = useRef(new Set<number>());
  const settle = () => {
    const save = live.current;
    if (!save || seed == null || settled.current.has(seed)) return;
    const g = save.schedule.find((x) => x.id.startsWith(`ex_${seed}_`));
    if (!g || g.hs == null || g.as == null) return;
    settled.current.add(seed);
    const r = readRecord();
    const next = g.hs > g.as ? { ...r, w: r.w + 1 } : g.hs < g.as ? { ...r, l: r.l + 1 } : { ...r, t: r.t + 1 };
    try {
      localStorage.setItem(RECORD_KEY, JSON.stringify(next));
    } catch {
      /* private mode */
    }
    setRecord(next);
  };

  const start = () => {
    let s = newSeed();
    // Somebody's very first game: he starts with the ball (a seed whose toss gives it to him).
    if (first.on) for (let i = 0; i < 20 && !receives(exhibitionSave(pack, team, opp, s)); i++) s = newSeed();
    live.current = exhibitionSave(pack, team, opp, s);
    setSeed(s);
  };

  // New look: a game that was cut off comes first: carry it on, or a new one.
  const [kept, setKept] = useState(() => (arcadeOn() ? carryOn(pack) : null));
  const resume = () => {
    if (!kept) return;
    live.current = kept.save;
    setOpp(kept.opp);
    setSeed(kept.seed);
    setKept(null);
  };
  const anew = () => {
    dropKept();
    setKept(null);
    if (against !== undefined) start();
  };

  const [begun, setBegun] = useState(against === undefined || kept !== null);
  if (!begun) {
    setBegun(true);
    start();
  }

  if (seed != null && live.current) {
    const save = live.current;
    return (
      <JumpInGame
        key={seed}
        save={save}
        update={(fn) => {
          fn(save);
          if (arcadeOn()) keepGame(save, seed, save.team, save.schedule.find((g) => g.id === save.call?.g)?.a ?? opp);
          setTick((x) => x + 1);
        }}
        // (Walking out on purpose ends it: it isn't offered again.)
        onClose={() => (dropKept(), onClose())}
        openBox={() => (dropKept(), onClose())}
        exhibition={{ onAgain: () => (leaveFirstPlay(), (live.current = null), setSeed(null)), onFinished: () => setTimeout(settle, 0) }}
      />
    );
  }

  if (kept) {
    const mine = kept.save.teams[kept.team];
    const theirs = kept.save.teams[kept.opp];
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-y-auto bg-background p-4 text-center">
        <div className="text-[11px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Your game was cut off</div>
        <div className="mt-2 font-display text-5xl leading-none tabular-nums">
          {mine?.ab} {kept.score[0]} – {kept.score[1]} {theirs?.ab}
        </div>
        <div className="mt-2 text-sm font-semibold tabular-nums text-muted-foreground">
          {kept.q > 4 ? "Overtime" : `Q${kept.q}`} · {Math.floor(kept.clock / 60)}:{String(Math.floor(kept.clock % 60)).padStart(2, "0")}
        </div>
        <button type="button" onClick={resume} className="mt-5 h-14 w-full max-w-xs rounded-xl bg-primary font-display text-xl uppercase tracking-wide text-primary-foreground">
          Carry on
        </button>
        <button type="button" onClick={anew} className="mt-2 h-12 w-full max-w-xs rounded-xl border border-border bg-surface text-sm font-semibold">
          New game
        </button>
        <button type="button" onClick={onClose} className="mt-3 text-sm font-semibold text-primary">
          Close
        </button>
      </div>
    );
  }

  const me = base.teams[team];
  const foe = base.teams[opp];
  const mine = teamOverall(base, team);
  const theirs = teamOverall(base, opp);
  const side = (t: typeof me, o: typeof mine, tag: string) => (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1.5 text-center">
      <TeamMark team={t} size={72} />
      <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{tag}</div>
      <div className="w-full truncate font-display text-xl leading-none">{t?.nick ?? t?.n}</div>
      <div className="text-xs tabular-nums text-muted-foreground">
        {o.ovr} overall · Off {o.off} · Def {o.def}
      </div>
    </div>
  );
  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background" style={{ backgroundImage: `linear-gradient(100deg, ${me?.c ?? "#222"}44, transparent 46%, transparent 54%, ${foe?.c ?? "#222"}44)` }}>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-[calc(1rem+var(--safe-bottom,0px))] pt-[calc(0.75rem+var(--safe-top,0px))]">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-[0.3em] text-muted-foreground">Full game · vs computer</div>
            {record.w + record.l + record.t > 0 && (
              <div className="mt-0.5 text-xs font-semibold tabular-nums">
                Your record: {record.w}-{record.l}
                {record.t ? `-${record.t}` : ""}
              </div>
            )}
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 flex items-start gap-2">
          {side(foe, theirs, "Away")}
          <div className="pt-6 font-display text-3xl leading-none text-muted-foreground">at</div>
          {side(me, mine, "You · home")}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => setPicking(true)} className="h-11 rounded-xl border border-border bg-surface text-sm font-semibold">
            Change opponent
          </button>
          <button type="button" onClick={() => setOpp(randomOpponent(pack, team, newSeed()))} className="flex h-11 items-center justify-center gap-2 rounded-xl border border-border bg-surface text-sm font-semibold">
            <Shuffle className="h-4 w-4" /> Random
          </button>
        </div>
        {real != null && real !== opp && (
          <button type="button" onClick={() => setOpp(real)} className="mt-2 text-center text-xs font-semibold text-primary">
            Back to this week&apos;s real opponent: {base.teams[real]?.n}
          </button>
        )}

        <div className="mb-1.5 mt-5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">You play</div>
        <SidesPicker value={prefs.sides} onChange={(sides) => setPrefs({ sides })} />

        <p className="mt-4 text-xs leading-5 text-muted-foreground">Four quarters with real rosters. Sim a play or a whole drive any time you want to move it along. Nothing here touches a franchise save.</p>

        <button type="button" onClick={start} className="mt-auto h-14 rounded-xl bg-primary font-display text-xl uppercase tracking-wide text-primary-foreground">
          Kick off
        </button>
      </div>

      {picking && (
        <div className="fixed inset-0 z-[60] flex items-end bg-background/70" onClick={() => setPicking(false)}>
          <div className="max-h-[92dvh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-background p-3 pb-[calc(0.75rem+var(--safe-bottom,0px))] desk:mx-auto desk:max-w-xl" onClick={(e) => e.stopPropagation()}>
            <div className="font-display text-xl">Pick the other team</div>
            <p className="mb-2 text-xs text-muted-foreground">Best roster first.</p>
            <TeamGrid
              base={base}
              value={opp}
              onPick={(t) => {
                if (t !== team) setOpp(t);
                setPicking(false);
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
