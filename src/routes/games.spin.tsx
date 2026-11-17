import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Swords, Users } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { freshSeed } from "@/lib/games/rng";
import { replaySpin, spinResult, applySpin, SpinError, type SpinAction } from "@/lib/games/spin";
import type { PackIndex } from "@/lib/games/pack";
import { GamesShell, PackGate } from "@/components/games/kit";
import { useSaved } from "@/components/games/run";
import { SpinReveal, SpinTable } from "@/components/games/spin-draft";
import { toast } from "sonner";

export const Route = createFileRoute("/games/spin")({
  head: () => ({
    meta: [
      { title: `Spin Draft · Games | ${APP_NAME}` },
      { name: "description", content: "Spin a random NFL team and season, draft a fantasy team with the stats hidden, then see who really scored." },
      { property: "og:title", content: `Spin Draft | ${APP_NAME} Games` },
      { property: "og:description", content: "Random team, random season, no stats. Draft your fantasy team on knowledge alone." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SpinScreen,
});

const BEST_KEY = "bb-spin-best";

function SpinScreen() {
  return (
    <GamesShell title="Spin Draft">
      <PackGate sport="nfl">{(index) => <Solo index={index} />}</PackGate>
    </GamesShell>
  );
}

interface Save { seed: number; actions: SpinAction[] }

function Solo({ index }: { index: PackIndex }) {
  const [save, setSave] = useSaved<Save>("spin-solo", () => ({ seed: freshSeed(), actions: [] }));
  const [best, setBest] = useState<number>(() => {
    try { return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0; } catch { return 0; }
  });
  const state = useMemo(() => {
    try { return replaySpin(index, save.seed, 1, save.actions); } catch { return replaySpin(index, save.seed, 1, []); }
  }, [index, save]);
  const result = useMemo(() => (state.done ? spinResult(index, save.seed, 1, save.actions) : null), [index, state.done, save]);
  const act = (a: SpinAction) => {
    try {
      applySpin(index, state, a);
      setSave((s) => ({ ...s, actions: [...s.actions, a] }));
    } catch (e) {
      toast.error(e instanceof SpinError ? e.message : "That pick doesn't work.");
    }
  };
  const again = () => { setPrevBest(best); setSave({ seed: freshSeed(), actions: [] }); };
  const total = result?.totals[0] ?? 0;
  const [prevBest, setPrevBest] = useState(best);
  useEffect(() => {
    if (!result || total <= best) return;
    try { localStorage.setItem(BEST_KEY, String(total)); } catch { /* private mode */ }
    setBest(total);
  }, [result, total, best]);

  return (
    <div className="space-y-3">
      {save.actions.length === 0 && (
        <section className="g-panel p-4">
          <p className="g-title text-3xl g-chrome">Spin Draft</p>
          <p className="mt-1 text-[13px] leading-snug g-dim">Every round lands on a random NFL team and season. Draft one player for QB, 2 RB, 2 WR, TE and FLEX. No stats: you only see who was on the roster. Then the reveal shows each player's real PPR points from that season with that team. Hurt years count against you.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link to="/games/play" search={{ kind: "spin", code: undefined }} className="g-btn-ghost !min-h-11"><Swords className="h-4 w-4" /> 1v1</Link>
            <Link to="/games/play" search={{ kind: "spin", code: undefined }} className="g-btn-ghost !min-h-11"><Users className="h-4 w-4" /> Room up to 8</Link>
          </div>
          {best > 0 && <p className="mt-2 text-center text-[12px] g-dim">Your best: {best.toFixed(1)} pts</p>}
        </section>
      )}
      {result ? (
        <SpinReveal
          index={index}
          result={result}
          names={["You"]}
          seat={0}
          onAgain={again}
          extra={
            <div className="g-panel p-3 text-center">
              <p className="text-[12px] g-dim">{total > prevBest ? "New best." : `Your best: ${best.toFixed(1)}`}</p>
              <Link to="/games/play" search={{ kind: "spin", code: undefined }} className="g-btn-ghost mt-2 w-full"><Swords className="h-4 w-4" /> Challenge a friend</Link>
            </div>
          }
        />
      ) : (
        <SpinTable index={index} state={state} seat={0} names={["You"]} onAction={act} busy={false} />
      )}
    </div>
  );
}
