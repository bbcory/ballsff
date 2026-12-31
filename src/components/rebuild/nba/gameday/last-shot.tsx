/** "Last shot" on the court (lib/rebuild/nba/last-shot.ts): three tries on the same screen as every other game, a card between them. */
import { useEffect, useMemo, useRef, useState } from "react";
import { freshSeed } from "@/lib/games/rng";
import { LAST, lastShotSim, LastTry, type TryResult } from "@/lib/rebuild/nba/last-shot";
import { HZ } from "@/lib/rebuild/nba/play/sim";
import { loadNbaPack } from "@/lib/rebuild/nba/store";
import type { NbaPack } from "@/lib/rebuild/nba/pack";
import { Loading } from "@/components/gameday/loading";
import { isPaused } from "../../gameday/sideways";
import { flowOn, guardOn, playsOn, stuntsOn } from "./arcade-hud";
import { kitOf, NbaPractice, rosterOf, type OnlineGame } from "./practice";
import { LEVEL_EASE, readHoopPrefs } from "./prefs";

const STEP = 1 / HZ;
const BEST = "bb-last-shot";
const readBest = (): number => {
  try {
    return Number(localStorage.getItem(BEST)) || 0;
  } catch {
    return 0;
  }
};

export function LastShot({ team, onClose }: { team: number; onClose: () => void }) {
  const [pack, setPack] = useState<NbaPack | null>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => void loadNbaPack().then(setPack, () => setBad(true)), []);
  if (!pack) return <Loading bad={bad} onClose={onClose} />;
  return <Tries pack={pack} team={team} onClose={onClose} />;
}

function Tries({ pack, team, onClose }: { pack: NbaPack; team: number; onClose: () => void }) {
  const mine = team % pack.teams.length;
  const [foe] = useState(() => (mine + 1 + (freshSeed() % (pack.teams.length - 1))) % pack.teams.length);
  const [at, setAt] = useState({ round: 0, n: 0, wins: 0 });
  const [result, setResult] = useState<TryResult | null>(null);
  const best = useRef(readBest());
  const shown = useMemo<OnlineGame>(() => {
    const lv = LEVEL_EASE[readHoopPrefs().level];
    const sim = lastShotSim([rosterOf(pack, mine), rosterOf(pack, foe)], freshSeed(), {
      ease: lv.ease,
      lift: [0, lv.cpu],
      byFt: true,
      lateWise: true,
      arcade: { aim: true, ...(flowOn() ? { flow: true } : {}), ...(playsOn() ? { plays: true } : {}), ...(stuntsOn() ? { stunts: true } : {}), ...(guardOn() ? { guard: true } : {}) },
    });
    const watch = new LastTry();
    let acc = 0;
    let done: TryResult | null = null;
    let after = 0;
    let told = false;
    return {
      sim,
      team: 0,
      pad: null,
      kits: [kitOf(pack, mine), kitOf(pack, foe)],
      quiet: true,
      alone: true,
      note: `Last shot · try ${at.n + 1} of ${LAST.tries}`,
      leaving: "Nothing is saved. Leave when you like.",
      final: () => sim.final(),
      frame(dt) {
        if (told || isPaused()) return;
        acc += dt;
        let k = 0;
        while (acc >= STEP && k++ < 6) {
          sim.step();
          acc -= STEP;
          done ??= watch.see(sim);
        }
        if (acc > STEP) acc = 0;
        // Let the last play breathe before the card comes up.
        if (done && (after += dt) >= 1.4) {
          told = true;
          setResult(done);
        }
      },
    };
  }, [pack, mine, foe, at.round, at.n]);

  const last = at.n + 1 >= LAST.tries;
  const wins = at.wins + (result?.won ? 1 : 0);
  const next = () => {
    if (last) {
      if (wins > best.current) {
        best.current = wins;
        try {
          localStorage.setItem(BEST, String(wins));
        } catch {
          /* private mode */
        }
      }
      setAt({ round: at.round + 1, n: 0, wins: 0 });
    } else setAt({ ...at, n: at.n + 1, wins });
    setResult(null);
  };
  const card = result ? (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/70 p-3">
      <div className="w-[min(420px,94%)] border border-border bg-background p-4 text-center">
        <div role="status" className="font-display text-3xl leading-none">
          {result.line}
        </div>
        <p className="mt-2 text-sm font-semibold tabular-nums text-muted-foreground">
          {last ? `${wins} of ${LAST.tries}${best.current > wins ? ` · best ${best.current}` : ""}` : `Try ${at.n + 1} of ${LAST.tries}`}
        </p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={onClose} className="h-11 border border-border px-4 text-sm font-semibold">
            Done
          </button>
          <button type="button" onClick={next} className="h-11 flex-1 bg-primary text-sm font-semibold text-primary-foreground">
            {last ? "Again" : "Next"}
          </button>
        </div>
      </div>
    </div>
  ) : undefined;
  return <NbaPractice onClose={onClose} online={{ ...shown, over: card }} />;
}
