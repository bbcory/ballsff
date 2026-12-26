// Park: three on three against the computer's teams, on the court there is today. A bare test page, never shipped.
//   /play.html                     pick a team
//   /play.html?foe=sunday&seed=3   straight into a game (ones=1: ones and twos; watch=1: the computer plays your man too)
// For scripts: `__park` is the game, `__hoop` the HoopSim under it.
import "@/styles.css";
import { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { NbaPractice, type OnlineGame, type Pad } from "@/components/rebuild/nba/gameday/practice";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import { isPaused } from "@/components/rebuild/gameday/sideways";
import { CALLS } from "@/lib/rebuild/nba/play/sim";
import { ParkGame } from "@/lib/park/game/game";
import { PARK_TEAMS, parkTeam, testSquad } from "@/lib/park/game/teams";

const q = new URLSearchParams(location.search);
// The arcade look, on this page always.
try {
  localStorage.setItem("bb-arcade", "1");
} catch {
  /* private mode */
}
const STEP = 1 / 60;
const US: CourtKit = { c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Your squad", name: "Your squad" };

function Game({ foe, seed, onDone }: { foe: string; seed: number; onDone: () => void }) {
  const [n, setN] = useState(0);
  const shown = useMemo<OnlineGame>(() => {
    const game = new ParkGame({ seed: seed + n, squad: testSquad(), seats: q.get("watch") ? [] : [0], foe, ...(q.get("ones") ? { ones: true } : {}), ...(q.get("to") ? { to: Number(q.get("to")) } : {}), ...(q.get("read") ? { read: true } : {}) });
    const sim = game.sim;
    const t = parkTeam(foe);
    Object.assign(window, { __park: game, __hoop: sim });
    const mine = () => ({ me: game.manOf(0), has: game.has(0) });
    const pad: Pad = {
      stick: (dx, dy) => game.stick(0, dx, dy),
      // Off the ball the big button sends him to set a screen; with it (or a loose ball) it shoots (or jumps).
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
      kits: [US, { c: t.c, c2: t.c2, ab: t.ab, city: t.name, name: t.name }],
      note: `${t.name} · level ${t.level} · first to ${sim.park!.rules.to ?? 21}`,
      final: () => sim.final(),
      career: () => {
        const { me, has } = mine();
        if (!me) return null;
        if (me.side === 1) return { big: "BLOCK", top: "STEAL", low: sim.handler()?.man !== me.i ? "TAKE" : "", cards: false };
        return has ? { big: game.cleared ? "SHOOT" : "TAKE IT BACK", top: "PASS", low: "MOVE", cards: false } : { big: "SCREEN", top: "CALL", low: "CUT", cards: false };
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
      over: <Hud game={game} />,
    };
  }, [foe, seed, n]);
  return (
    <>
      <NbaPractice key={n} onClose={onDone} online={shown} />
      <div className="fixed bottom-1 left-1/2 z-50 -translate-x-1/2 text-[11px] text-muted-foreground">
        <button type="button" className="underline" onClick={() => setN((v) => v + 1)}>
          New game
        </button>
        {" · "}
        <button type="button" className="underline" onClick={onDone}>
          Teams
        </button>
      </div>
    </>
  );
}

/** What the court's own scoreboard doesn't say here: who has to take it back. */
function Hud({ game }: { game: ParkGame }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((v) => v + 1), 120);
    return () => clearInterval(id);
  }, []);
  const sim = game.sim;
  if (game.over || game.cleared || sim.phase !== "live") return null;
  const ours = sim.offTeam === 0;
  return <div className="pointer-events-none absolute left-1/2 top-16 z-20 -translate-x-1/2 rounded-full border border-border bg-background/80 px-3 py-1 text-xs font-bold tracking-wide">{ours ? "TAKE IT BACK PAST THE ARC" : "THEY HAVE TO TAKE IT BACK"}</div>;
}

function Page() {
  const [foe, setFoe] = useState(q.get("foe") ?? "");
  const seed = Number(q.get("seed") ?? Math.floor(Math.random() * 1e6));
  if (foe) return <Game foe={foe} seed={seed} onDone={() => setFoe("")} />;
  return (
    <div className="mx-auto max-w-xl space-y-3 p-4 text-foreground">
      <h1 className="text-xl font-bold">Park · three on three</h1>
      <p className="text-sm text-muted-foreground">You and two computer teammates against one of these. First to 21, win by two. After a basket, a rebound or a steal the ball has to go back past the arc before you can score. Turn the phone sideways.</p>
      {PARK_TEAMS.map((t) => (
        <button key={t.id} type="button" onClick={() => setFoe(t.id)} className="block w-full rounded-xl border border-border bg-surface p-3 text-left">
          <div className="flex items-center gap-2 font-semibold">
            <span className="inline-block h-3 w-3 rounded-full" style={{ background: t.c }} />
            {t.level}. {t.name}
          </div>
          <div className="text-[13px] text-muted-foreground">{t.about}</div>
          <div className="text-[13px]">Good at: {t.strength}</div>
          <div className="text-[13px]">Beaten by: {t.weakness}</div>
          <div className="text-[13px] text-muted-foreground">{t.shooting}</div>
        </button>
      ))}
    </div>
  );
}
/** Draws the page. (Called by the test site too, which keeps only what somebody asks for.) */
export function show() {
  const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
  createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
}
if (location.pathname.endsWith("play.html")) show();
