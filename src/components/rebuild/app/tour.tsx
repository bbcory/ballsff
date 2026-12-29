/**
 * The first time anyone opens a franchise: the first week, pointed at one real button at a time (guide.tsx).
 * TabTour, a walk along the bottom tabs, is what Career still uses.
 */
import { useEffect, useState } from "react";
import { useApp } from "./use-app";
import { button, Guide, type GuideStep } from "./guide";

const tab = (name: string) => button(".rx-nav-bar", name);
const view = (name: string) => button("[role=tablist]", name);

/** A franchise's first week: the same steps in every sport, with that sport's own screen names. */
const firstWeek = (o: { rule: string; lineup: string; say: string; more: GuideStep[]; trades: string; home: string }): GuideStep[] => [
  { say: `You're the boss now. ${o.rule}` },
  { say: "This is who plays for you. Tap Team.", at: tab("Team"), tap: true },
  // Football's depth chart is a tap away; the others open on theirs.
  o.more.length ? { say: `${o.say} Tap it.`, at: view(o.lineup), tap: true } : { say: o.say, at: view(o.lineup) },
  ...o.more,
  { say: "Office: this is your money left.", at: tab("Office"), tap: true },
  { say: `Want somebody? Tap ${o.trades} and pick a team.`, at: view(o.trades), tap: true },
  { say: `Back to ${o.home}. Play the game, or sim it.`, at: tab(o.home), tap: true },
];
const CAP = "Win games and stay under the cap.";
/** By the first letter of the saved franchise's address: a number is football. */
const WEEKS: Record<string, GuideStep[]> = {
  "": firstWeek({ rule: CAP, lineup: "Depth chart", say: "Depth chart: who starts.", more: [{ say: "Set it yourself, or tap Auto-set.", at: button(".rx-shell main", "Auto-set the whole") }], trades: "Trades", home: "Hub" }),
  n: firstWeek({ rule: CAP, lineup: "Rotation", say: "Rotation: who plays, and how long.", more: [], trades: "Trades", home: "Home" }),
  m: firstWeek({ rule: "Win games and stay on budget.", lineup: "Lineup", say: "Lineup: who bats, and where.", more: [], trades: "Trades", home: "Home" }),
  h: firstWeek({ rule: CAP, lineup: "Lines", say: "Lines: who skates with who.", more: [], trades: "Trade", home: "Home" }),
};

export function FranchiseTour() {
  const [app, set] = useApp();
  const [steps, setSteps] = useState<GuideStep[] | null>(null);
  useEffect(() => {
    const m = /\/rebuild\/([a-z]?)\d+$/.exec(window.location.pathname);
    setSteps(WEEKS[m?.[1] ?? ""] ?? WEEKS[""]!);
  }, []);
  return app.toured || !steps ? null : <Guide steps={steps} end="Get to work" onDone={() => set({ toured: true })} />;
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
