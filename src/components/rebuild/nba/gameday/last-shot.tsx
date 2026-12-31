/** "Last shot" on the court (lib/rebuild/nba/last-shot.ts): up to three tries on the same screen as every other game, a card between them. */
import { useEffect, useMemo, useState } from "react";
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
  const [at, setAt] = useState({ round: 0, n: 0 });
  const [result, setResult] = useState<TryResult | null>(null);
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

  // The round is over at the first one that wins it, or after the third try.
  const over = !!result && (result.won || at.n + 1 >= LAST.tries);
  const next = () => {
    setAt(over ? { round: at.round + 1, n: 0 } : { round: at.round, n: at.n + 1 });
    setResult(null);
  };
  // (The Park's round card, low on the screen: the players are still seen behind it.)
  const card = result ? (
    <div className="absolute inset-0 z-20 flex items-end justify-center bg-background/25 p-3 pb-[calc(0.75rem+var(--safe-bottom,0px))]">
      <div role="dialog" aria-label={result.line} className="w-[min(420px,100%)] rounded-2xl border border-border bg-background p-5 text-center">
        <p className="font-display text-4xl leading-none">{result.line}</p>
        <p className="mt-2 text-[15px] leading-snug">
          {result.won ? `Made it on the ${["first", "second", "third"][at.n]} try.` : over ? "Three tries, none won." : `Try ${at.n + 1} of ${LAST.tries}.`}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button type="button" onClick={onClose} className="min-h-12 rounded-2xl border border-border bg-surface px-4 font-bold">
            Done
          </button>
          <button type="button" onClick={next} className="min-h-12 rounded-2xl bg-primary px-4 font-bold text-primary-foreground">
            {over ? "New one" : "Next"}
          </button>
        </div>
      </div>
    </div>
  ) : undefined;
  return <NbaPractice onClose={onClose} online={{ ...shown, over: card }} />;
}
