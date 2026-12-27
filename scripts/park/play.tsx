// Park: three on three against the computer's teams. A bare test page around the app's own Park page
// (src/components/park/play.tsx, the one page there is), never shipped.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.config.ts   then   http://127.0.0.1:5292/play.html
//   /play.html?gym=1    the Old Gym's five on five on the whole floor (watch=1: the computer plays your man too)
//   /play.html?thumb=good   a scripted thumb plays your man in every game opened from the page (good, average, lazy)
// For scripts: `__park` is the game being played, `__hoop` the HoopSim under it.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ParkPlay } from "@/components/park/play";
import { isPaused } from "@/components/rebuild/gameday/sideways";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import { setParkCourt } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { gymSides, parkSquad } from "@/lib/park/game/squad";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { ParkThumb, type Skill } from "@/lib/park/game/thumbs";
import { makeRng } from "@/lib/games/rng";
import { CALLS } from "@/lib/rebuild/nba/play/sim";

// The arcade look, on this page always.
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* private mode */
}
const step0 = ParkGame.prototype.step;
// (`?thumb=good|average|lazy`: the counts' own scripted thumb plays his man, so a game can be won or lost by play without a hand.)
const skill = new URLSearchParams(location.search).get("thumb") as Skill | null;
const thumbs = new WeakMap<ParkGame, ParkThumb>();
ParkGame.prototype.step = function (this: ParkGame) {
  Object.assign(window, { __park: this, __hoop: this.sim });
  if (skill) {
    if (!thumbs.has(this)) thumbs.set(this, new ParkThumb(this, makeRng(this.setup.seed + 1), skill));
    thumbs.get(this)!.press();
  }
  step0.call(this);
};

const q = new URLSearchParams(location.search);
const STEP = 1 / 60;
const US: CourtKit = { c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Your side", name: "Your side" };
const THEM: CourtKit = { c: "#b45309", c2: "#fff7ed", ab: "GYM", city: "The Old Gym", name: "The Old Gym" };

/** The Old Gym, first version: five on five on the whole floor, to 21. (`?gym=1`; `beaten=sunday,deep` says whom he has beaten.) */
function Gym() {
  const [n, setN] = useState(0);
  const shown = useMemo<OnlineGame>(() => {
    const seed = Number(q.get("seed") ?? Math.floor(Math.random() * 1e6)) + n;
    // (`three=<team id>`: the park's three on three instead, on the Cage, for watching a game the computer plays.)
    const three = q.get("three");
    const sides = three ? { squad: parkSquad(), them: [] } : gymSides(null, (q.get("beaten") ?? "").split(",").filter(Boolean), seed, PARK_TEAMS);
    const seat = sides.squad.findIndex((p) => p.id === "you");
    const game = new ParkGame({ seed, squad: sides.squad, seats: q.get("watch") ? [] : [seat], foe: three ?? "sunday", ...(three ? {} : { gym: { them: sides.them } }) });
    Object.assign(window, { __park: game, __hoop: game.sim });
    const sim = game.sim;
    setParkCourt(three ? "cage" : "gym", false);
    const mine = () => ({ me: game.manOf(0), has: game.has(0) });
    const pad: Pad = {
      stick: (dx, dy) => game.stick(0, dx, dy),
      shootDown: () => (mine().has || sim.loose() ? game.shootDown(0) : game.call(0, CALLS.pick)),
      shootUp: () => game.shootUp(0),
      pass: (to = -1) => (mine().has ? game.pass(0, to) : game.call(0, CALLS.ball)),
      dribble: (kind, lr) => (mine().has ? game.dribble(0, kind, lr) : game.call(0, CALLS.cut)),
      callPlay: () => undefined,
      contest: () => game.contest(0),
      steal: () => game.steal(0),
      swap: () => game.swap(0),
      take: () => undefined,
      callCover: () => undefined,
    };
    let acc = 0;
    return {
      sim,
      team: 0,
      pad,
      kits: [US, THEM],
      note: "The Old Gym · five on five · first to 21",
      final: () => sim.final(),
      career: () => {
        const { me, has } = mine();
        if (!me) return null;
        if (me.side === 1) return { big: "BLOCK", top: "STEAL", low: sim.handler()?.man !== me.i ? "TAKE" : "", cards: false };
        return has ? { big: "SHOOT", top: "PASS", low: "MOVE", cards: false } : { big: "SCREEN", top: "CALL", low: "CUT", cards: false };
      },
      frame(dt) {
        if (isPaused() || game.over) return;
        acc += Math.min(dt, 0.1);
        let k = 0;
        while (acc >= STEP && k++ < 6) {
          acc -= STEP;
          game.step();
        }
      },
    };
  }, [n]);
  return (
    <>
      <NbaPractice key={n} onClose={() => location.reload()} online={shown} />
      <button type="button" className="fixed bottom-1 left-1/2 z-50 -translate-x-1/2 text-[11px] text-muted-foreground underline" onClick={() => setN((v) => v + 1)}>
        New game
      </button>
    </>
  );
}

function Page() {
  if (q.get("gym") || q.get("three")) return <Gym />;
  return <ParkPlay onClose={() => location.reload()} />;
}
/** Starts the page. (Kept as a function: a build that drops unused top-level statements keeps a call.) */
export function show() {
  const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
  createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
}
show();
