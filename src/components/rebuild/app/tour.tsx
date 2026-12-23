/**
 * The first time anyone opens a franchise: a walk along the bottom tabs, one at a time, saying what
 * each is for. It reads the tabs that are really there, so it works for every sport.
 */
import { useEffect, useState } from "react";
import { useApp } from "./use-app";

const SAY: Record<string, string> = {
  Home: "Your desk. The next game, the next decision, and anything that needs an answer. When you're not sure what to do, start here.",
  Hub: "Your desk. The next game, the next decision, and anything that needs an answer. When you're not sure what to do, start here.",
  Team: "Who plays and how. Set it yourself or leave it to your coach. Tap any player to see everything about him.",
  Office: "The money and the moves: trades, free agents and contracts. Every rule that stops you is explained where it stops you.",
  Scouting: "Next year's players. Scout the ones you like and the guesswork shrinks before draft night.",
  Draft: "Next year's players. Scout the ones you like and the guesswork shrinks before draft night.",
  Farm: "Your minor leagues and the draft. Bring kids along at the right speed.",
  League: "Standings, scores, leaders and news from everywhere else.",
};

export function FranchiseTour() {
  const [app, set] = useApp();
  return app.toured ? null : <TabTour say={SAY} last="Get to work" onDone={() => set({ toured: true })} />;
}

/** The walk itself, for any screen with the bottom tabs. `say` = what each tab is for, by its name. */
export function TabTour({ say, last: end, onDone: done }: { say: Record<string, string>; last: string; onDone: () => void }) {
  const [i, setI] = useState(0);
  const [tabs, setTabs] = useState<{ name: string; x: number; w: number; top: number }[]>([]);
  useEffect(() => {
    const measure = () => {
      const bar = document.querySelector<HTMLElement>(".rx-nav-bar");
      if (!bar) return;
      setTabs(
        [...bar.querySelectorAll("button")].map((b) => {
          const r = b.getBoundingClientRect();
          return { name: b.textContent?.trim() ?? "", x: r.left, w: r.width, top: bar.getBoundingClientRect().top };
        }),
      );
    };
    const t = setTimeout(measure, 350);
    window.addEventListener("resize", measure);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measure);
    };
  }, []);
  const list = tabs.filter((t) => say[t.name]);
  const at = list[i];
  if (!at) return null;
  const last = i === list.length - 1;
  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Getting around">
      <div className="absolute inset-0 bg-background/80" onClick={done} />
      <span aria-hidden className="rx-spot" style={{ left: at.x + 4, top: at.top + 4, width: at.w - 8 }}>
        {at.name}
      </span>
      <div className="rx-panel !absolute inset-x-3 mx-auto max-w-md p-4" style={{ bottom: `calc(100dvh - ${at.top - 14}px)` }}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-3xl leading-none">{at.name}</h2>
          <span className="text-xs text-muted-foreground">
            {i + 1} of {list.length}
          </span>
        </div>
        <p className="mt-2 text-[15px] leading-snug">{say[at.name]}</p>
        <div className="mt-4 flex gap-2">
          {!last && (
            <button type="button" onClick={done} className="rx-alt flex-1">
              Skip
            </button>
          )}
          <button type="button" onClick={() => (last ? done() : setI(i + 1))} className="rx-cta !min-h-12 flex-[2]">
            {last ? end : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}
