import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "@/styles.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ParkPlay } from "@/components/park/play";
import { CareerHoopGame } from "@/components/career/nba/engine/game-screen";
import { NbaPractice } from "@/components/rebuild/nba/gameday/practice";
import { newCareer } from "@/lib/career/core";
import { engine } from "@/lib/career/nba/engine";
import { world } from "@/lib/career/nba/world";
import { hsAsk } from "@/lib/career/nba/world/hs";
import { givePack } from "@/lib/career/nba/world/league";
import { fineOf } from "@/lib/rebuild/nba/play/career";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
import { ParkGame } from "@/lib/park/game/game";
import { testSquad } from "@/lib/park/game/teams";
import { loadScenes } from "@/lib/career/story";

const q = new URLSearchParams(location.search);
const m = q.get("m") ?? "game";
const again = () => location.reload();

function Career() {
  const [ask, setAsk] = useState<any>(null);
  useEffect(() => {
    void (async () => {
      givePack(await (await fetch("/rebuild-data/nba.v1.json")).json());
      const kit: any = { engine, world, scenes: await loadScenes("nba", world.scenes) };
      const s: any = newCareer(kit, "nba", 0, { first: "Test", last: "Player", num: "4", town: "Morristown, TN", origin: "bluechip", build: kit.engine.tables[q.get("pos") ?? "SF"].starters[1].build, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "short", color: "#14100e" }, beard: { style: "none", color: "#14100e" }, shape: {}, tattoos: {} }, gear: {} } as any, 2025, 40, 0);
      setAsk(hsAsk(s.world, s.player, 1, "full"));
    })();
  }, []);
  return ask ? <CareerHoopGame ask={ask} onDone={again} onQuit={again} /> : null;
}
/** ?m=tired: his career man late in a long shift, running on nothing (HEAVY LEGS a few seconds in). */
function Tired() {
  const [on, setOn] = useState<any>(null);
  useEffect(() => {
    void (async () => {
      const pack = await (await fetch("/rebuild-data/nba.v1.json")).json();
      const ros = (t: number) => pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg).slice(0, 10).map(toPlayer);
      const us = ros(3);
      us[1] = { ...us[1], id: "me", cx: { f: { ...fineOf(us[1]), sta: 60 }, feel: true } };
      const start: any = { q: 2, left: 8 * 60, score: [20, 20], fouls: [0, 0], off: 0, pf: [[], []], energy: [Array(10).fill(0.5), []] };
      const sim = new HoopSim({ seed: 4, off: [], teams: [us, ros(9)], mode: "game", quarter: 12, human: [true, false], arcade: { flow: true, plays: true, stunts: true, clock: 2 }, career: { team: 0, id: "me", chem: 60, trust: 60 }, start } as any);
      const kit = (t: number) => ({ c: pack.teams[t].c, c2: pack.teams[t].c2, ab: pack.teams[t].ab, city: "Home", name: "Side" });
      let acc = 0;
      // (Not before the court is there to see it on.)
      const from = performance.now() + 14000;
      const pad: any = new Proxy({}, { get: (_, k: string) => (...a: any[]) => (sim as any)[k === "callPlay" ? "setPlay" : k]?.(0, ...a) });
      setOn({ sim, team: 0, pad, kits: [kit(3), kit(9)], final: () => sim.final(), career: () => ({ big: "SHOOT", top: "PASS", low: "MOVE", cards: false }), frame: (dt: number) => { if (performance.now() < from) return; for (acc += Math.min(dt, 0.1); acc >= 1 / 60; acc -= 1 / 60) sim.step(); } });
    })();
  }, []);
  return on ? <NbaPractice onClose={again} online={on} /> : null;
}
/** ?m=circle: Park, his team on fire and he is let through on his own again and again (the tip about the circle). */
function Circle() {
  const [on] = useState<any>(() => {
    const g = new ParkGame({ seed: 5, squad: testSquad(), seats: [0], foe: "rattlers" });
    const s = g.sim;
    let [acc, t] = [0, 0];
    const frame = (dt: number) => {
      for (acc += Math.min(dt, 0.1); acc >= 1 / 60; acc -= 1 / 60) {
        g.step();
        const me = g.manOf(0)!;
        if (s.phase !== "live" || s.park!.check || me.side !== 0) continue;
        s.arc!.fire[me.team] = s.n + 300;
        if (s.ball.state !== "held" || s.ball.holder !== me.i || me.act !== "idle") continue;
        s.park!.clear = true;
        if (++t % 240 === 60) [me.x, me.y] = [25, 36];
        if (t % 240 >= 60) (g.stick(0, 0, -1), s.ents.forEach((e, i) => e.side === 1 && ([e.x, e.y] = [i % 2 ? 6 : 44, 30])));
      }
    };
    const kit = (ab: string, c: string) => ({ c, c2: "#ffffff", ab, city: ab, name: ab });
    const pad: any = { stick: () => undefined, shootDown: () => g.shootDown(0), shootUp: () => g.shootUp(0), pass: (to = -1) => g.pass(0, to), dribble: (k: any, lr: any) => g.dribble(0, k, lr), callPlay: () => undefined, contest: () => undefined, steal: () => undefined, swap: () => undefined, take: () => undefined, callCover: () => undefined };
    return { sim: s, team: 0, pad, kits: [kit("YOU", "#1d4ed8"), kit("RIM", "#b91c1c")], final: () => s.final(), career: () => ({ big: "SHOOT", top: "PASS", low: "MOVE", cards: false }), frame };
  });
  return <NbaPractice onClose={again} online={on} />;
}
const Page = () => (m === "circle" ? <Circle /> : m === "tired" ? <Tired /> : m === "career" ? <Career /> : m === "park" ? <ParkPlay onClose={again} /> : <NbaPractice open={m as "game" | "half" | "def"} team={Number(q.get("team") ?? 3)} onClose={again} />);
// (The pause menu asks the router whether the page may be left.)
const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
  </QueryClientProvider>,
);
