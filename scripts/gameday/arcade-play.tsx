// The football screens on their own, no backend, to play them by hand or by script. Never shipped.
//   nice bun --bun node_modules/vite/bin/vite.js --config scripts/gameday/arcade-play.config.ts
//   /arcade-play.html?arcade=1&go=practice | franchise | career&pos=QB&mode=full
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { JumpInPractice } from "@/components/rebuild/gameday/practice";
import { JumpInGame } from "@/components/rebuild/gameday/game";
import { setParkField } from "@/lib/park/field";
import { AirPracticeScreen } from "@/components/rebuild/gameday/air-practice";
import { FOUR } from "@/lib/rebuild/play/air-practice";
import CareerGame from "@/components/career/nfl/engine/game";
import { tables } from "@/lib/career/nfl/engine/tables";
import { openStyles, takeovers } from "@/lib/career/open";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import { CareerHoopGame } from "@/components/career/nba/engine/game-screen";
import { TABLES as HOOP } from "@/lib/career/nba/engine/tables";
import { toGame } from "@/lib/career/nba/engine/player";
import { NbaPractice } from "@/components/rebuild/nba/gameday/practice";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { KickMeter } from "@/components/rebuild/gameday/kick-meter";
import { kitFor } from "@/components/rebuild/gameday/draw";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { botStep, PlaySim } from "@/lib/rebuild/play/sim";
// For scripts: the down on the field is `__sim`; `__go(when)` plays downs through the real buttons and stops the first one the
// moment `when(sim)` is true, so what's on screen can be looked at. `__held = false` lets it run on.
const W = window as any;
const step0 = PlaySim.prototype.step;
PlaySim.prototype.step = function (this: PlaySim, dt?: number) {
  W.__sim = this;
  if (W.__held) return;
  step0.call(this, dt);
  W.__each?.(this);
  if (W.__until?.(this)) W.__held = true;
};
// Basketball: the game on the floor is `__hoop`; `__hoopHeld = true` stops it where it is.
const hoop0 = HoopSim.prototype.step;
HoopSim.prototype.step = function (this: HoopSim) {
  W.__hoop = this;
  if (!W.__hoopHeld) hoop0.call(this);
  if (W.__hoopUntil?.(this)) W.__hoopHeld = true;
};
// The picture itself is `__stage`: its men (`rigs`), where they are, what they do.
const frame0 = Stage.prototype.frame;
Stage.prototype.frame = function (this: any, ...a: any[]) {
  W.__stage = this;
  (frame0 as any).apply(this, a);
  W.__drawn?.(this, a[0]);
};
// Career football, `hot=1`: his takeover is a hair from full after every down, so the next good play of his earns it.
if (new URLSearchParams(location.search).get("hot")) {
  const done0 = CareerSession.prototype.done;
  CareerSession.prototype.done = function (this: any, r: any) {
    W.__career = this;
    if (this.hotLeft <= 0) this.heat = new URLSearchParams(location.search).get("open") ? 2 : 0.999;
    done0.call(this, r);
  };
}
const nap = (ms: number) => new Promise((r) => setTimeout(r, ms));
W.__btn = (t: string) => [...document.querySelectorAll("button")].find((b) => (b as HTMLElement).innerText.trim().toUpperCase().startsWith(t));
W.__log = [] as string[];
W.__go = async (until: (s: PlaySim) => boolean, downs = 3, card = "", each?: (s: PlaySim) => void) => {
  W.__each = each ?? ((x: PlaySim) => void (x.phase === "live" && x.userDef === null && botStep(x)));
  for (let n = 0; n < downs; n++) {
    [W.__held, W.__until] = [false, until];
    const old = W.__sim;
    for (let k = 0; k < 40 && !W.__btn("SNAP") && !W.__btn("READY"); k++) {
      (W.__btn("KICK OFF") ?? W.__btn("NEXT") ?? W.__btn("GO FOR IT") ?? W.__btn("KICK IT DEEP") ?? [...document.querySelectorAll(".jp-card")].find((c) => (c as HTMLElement).innerText.toLowerCase().includes(card)) ?? document.querySelector(".jp-card"))?.click();
      await nap(250);
      if (W.__sim !== old && W.__sim && !W.__sim.result) break;
    }
    (W.__btn("SNAP") ?? W.__btn("READY"))?.click();
    const t0 = performance.now();
    while (!W.__held && !(W.__sim !== old && W.__sim?.result) && performance.now() - t0 < 12000) await nap(20);
    if (W.__held) break;
    if (W.__sim?.result) W.__log.push(`${W.__sim.result.kind} ${W.__sim.result.yards} ${W.__sim.result.note}`);
    await nap(200);
  }
  const s = W.__sim;
  return JSON.stringify({ held: W.__held, t: s?.t, phase: s?.phase, duel: s?.duel, cue: s?.cue, heat: s?.heat, res: s?.result?.note, log: W.__log.slice(-8) });
};
const q = new URLSearchParams(location.search);
if (q.get("place") === "lot") setParkField("lot");
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
const save0 = newSave(pack, 6, 0, Number(q.get("seed") ?? 3));
const pos = (q.get("pos") ?? "QB") as "QB";
// `open=1`: somebody from the open builder, grown up, with his two takeovers.
const fromOpen = !!q.get("open");
const b = fromOpen ? openStyles(tables()[pos] as any)[0]!.build : tables()[pos].starters[0]!.build;
const player: any = { id: "me-1", first: "Test", last: "Player", num: "7", town: "", origin: "", sport: "nfl", pos, age: 24, body: b.body, ceil: b.ceil, now: tables()[pos].start(b, 24), part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 10, ...((b as any).pie ? { pie: (b as any).pie } : {}), ...(fromOpen ? { open: true, now: b.ceil } : {}) };
const side = (t: number) => ({ name: save0.teams[t]!.nick, ab: save0.teams[t]!.ab, c: save0.teams[t]!.c, c2: save0.teams[t]!.c2, ovr: 80, roster: rosterOf(save0, t) });
const ask: any = { sport: "nfl", mode: q.get("mode") ?? "full", level: "pro", seed: 11, player, us: side(6), them: side(20), home: true, role: { starter: !q.get("share"), share: Number(q.get("share") ?? 1) }, trust: 70, chem: 70 };
function hoopAsk(): any {
  const five = ["PG", "SG", "SF", "PF", "C"];
  const squad = (tag: string) =>
    Array.from({ length: 10 }, (_, k) => {
      const [big, v] = [k % 5, 76 - (k >= 5 ? 6 : 0)];
      return { id: `${tag}${k}`, n: `${tag.toUpperCase()} Player${k}`, j: String(k + 10), p: five[big], ht: 74 + big * 2.5, wt: 190 + big * 16, a: { ins: v + big * 2, mid: v, tp: v - big * 3, ft: v, hnd: v - big * 4, pas: v - big * 3, orb: v - 12 + big * 6, drb: v - 8 + big * 5, idf: v - 10 + big * 5, pdf: v - big * 2, stl: v - 5, blk: v - 16 + big * 6, ath: v, iq: v }, td: { us: 50, t3: 40 - big * 6, rim: 45 + big * 6, fd: 40 } };
    });
  const t: any = (HOOP as any).SG;
  const hb = fromOpen ? openStyles(t)[0]!.build : t.starters[0].build;
  const me = { ...player, sport: "nba", pos: "SG", body: hb.body, ceil: hb.ceil, now: t.start(hb, 24), wear: 0, ...(q.get("sig") ? { pie: hb.pie, now: hb.ceil, sig: t.pies.skill[1].main.id } : {}), ...(fromOpen ? { pie: hb.pie, now: hb.ceil, sig: takeovers(t, hb.ceil)[0]!.ability.id } : {}) };
  const us = squad("u");
  us[1] = toGame(me) as any;
  const s2 = (name: string, ab: string, c: string, roster: any) => ({ name, ab, c, c2: "#ffffff", ovr: 78, roster });
  return { sport: "nba", mode: q.get("mode") ?? "full", level: "pro", seed: 11, player: me, us: s2("Us", "US", "#123a7a", us), them: s2("Them", "THM", "#7a1220", squad("t")), home: true, role: { starter: true, share: 0.7 }, trust: 60, chem: 60 };
}
function Page() {
  const [save, setSave] = useState(save0);
  const [over, setOver] = useState("");
  const [, bump] = useState(0);
  (window as any).__save = save;
  if (over) return <pre id="over">{over}</pre>;
  const go = q.get("go") ?? "practice";
  if (go === "kick") {
    const L = (t: number) => lineupFrom(autoDepth(rosterOf(save0, t)), rosterOf(save0, t));
    return <KickMeter kind={(q.get("kind") ?? "fg") as "fg"} dist={42} kpw={85} kac={85} seconds={600} scene={{ kit: kitFor(save0.teams[6], save0.teams[20], save0.teams[6]), yl: 75, who: { off: L(6), def: L(20) } }} onDone={() => setOver("kicked")} />;
  }
  // Basketball: go=hoops&mode=half | def | game
  if (go === "hoops") return <NbaPractice open={(q.get("mode") ?? "half") as "half"} onClose={() => setOver("closed")} />;
  // His basketball career: go=hoopcareer&mode=full
  if (go === "hoopcareer") return <CareerHoopGame ask={hoopAsk()} onDone={() => setOver("done")} onQuit={() => setOver("left")} />;
  // Free football, one ball after another: go=air&mode=alone | covered | corner (place=lot: on Park's lot)
  if (go === "air") {
    const L = (t: number) => lineupFrom(autoDepth(rosterOf(save0, t)), rosterOf(save0, t));
    return <AirPracticeScreen off={L(6)} def={L(20)} kit={kitFor(save0.teams[6], save0.teams[20], save0.teams[6])} start={(q.get("mode") ?? "alone") as "alone"} {...(q.get("flow") ? { flow: { alone: 6 } } : {})} {...(q.get("balls") === "four" ? { balls: FOUR } : {})} onClose={() => setOver("closed")} />;
  }
  if (go === "career") return <CareerGame ask={ask} onDone={(r: unknown) => setOver(JSON.stringify(r).slice(0, 3000))} onQuit={() => setOver("left")} />;
  if (go === "franchise") return <JumpInGame save={save} update={(fn: any) => (fn(save), bump((x) => x + 1))} openBox={() => setOver("box")} onClose={() => setOver("closed")} {...({} as any)} />;
  return <JumpInPractice save={save} onClose={() => setOver("closed")} />;
}
const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
