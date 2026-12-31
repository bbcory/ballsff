/**
 * The first time anyone opens a franchise: the first week, pointed at one real button at a time (guide.tsx;
 * the words and the rules are in lib/rebuild/first-week.ts).
 */
import { useEffect, useState } from "react";
import { useApp } from "./use-app";
import { button, Guide, type GuideStep } from "./guide";
import { listEverySave, loadPrefs, savePrefs } from "@/lib/rebuild/app";
import { comeBack, firstWeek, newToFranchises, type Place, type WeekSport } from "@/lib/rebuild/first-week";

const DECIDED = "bb-week-decided";
const PLACE = "bb-week-place";
/** By the first letter of the saved franchise's address: a number is football. */
const SPORT: Record<string, WeekSport> = { "": "nfl", n: "nba", m: "mlb", h: "nhl" };

const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const put = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {
    /* private mode */
  }
};

let deciding: Promise<void> | null = null;
/** Run when Gameday opens, before he can make a franchise: somebody who has one already is never walked through it. */
export function decideWeek(): Promise<void> {
  return (deciding ??= (async () => {
    if (get(DECIDED)) return;
    const saved = await listEverySave().then((l) => l.length, () => 0);
    const prefs = loadPrefs();
    const toured = newToFranchises(false, saved, prefs.toured);
    if (toured !== prefs.toured) savePrefs({ ...prefs, toured });
    put(DECIDED, "1");
  })());
}

/** `played`: this franchise has a week behind it, so the walk never starts by itself (one already begun goes on). */
export function FranchiseTour({ noGame, played }: { noGame?: boolean | undefined; played?: boolean | undefined }) {
  const [app, set] = useApp();
  const [walk, setWalk] = useState<{ steps: GuideStep[]; from: number; back: boolean } | null>(null);
  useEffect(() => {
    if (app.toured) return setWalk(null);
    let on = true;
    void decideWeek().then(() => {
      if (!on || loadPrefs().toured) return;
      const m = /\/rebuild\/([a-z]?)\d+$/.exec(window.location.pathname);
      const list = firstWeek(SPORT[m?.[1] ?? ""] ?? "nfl", noGame);
      const at = JSON.parse(get(PLACE) ?? "null") as Place | null;
      if (played && !at) return;
      const { from, seen } = comeBack(list, at);
      if (seen) return void (put(PLACE, null), set({ toured: true }));
      const steps = list.map((s): GuideStep => ({
        say: s.say,
        at: s.tab ? button(".rx-nav-bar", s.tab) : s.view ? button("[role=tablist]", s.view) : s.button ? button(".rx-shell main", s.button) : undefined,
        tap: !!s.tap,
      }));
      setWalk({ steps, from, back: from > 0 });
    });
    return () => {
      on = false;
    };
    // Once per franchise screen; the sim state is read when it starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.toured]);
  if (app.toured || !walk) return null;
  return (
    <Guide
      steps={walk.steps}
      from={walk.from}
      onStep={(i) => put(PLACE, JSON.stringify({ i, back: walk.back } satisfies Place))}
      end="Get to work"
      onDone={() => (put(PLACE, null), set({ toured: true }))}
    />
  );
}
