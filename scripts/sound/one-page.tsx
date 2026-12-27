/** Both ONE ON ONEs as the app opens them, for one-live.ts: one-page.html?game=cage&thumb=good|lazy|none   ?game=lot&feel=B. Never shipped. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { CageOne } from "@/components/park/cage-one";
import { LotFootball } from "@/components/park/football/game";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { parkSquad } from "@/lib/park/game/squad";
import { ParkThumb, type Skill } from "@/lib/park/game/thumbs";

const q = new URLSearchParams(location.search), W = window as any;
localStorage.setItem("bb-arcade", q.get("arcade") ?? "1");
// (`row=7`: he comes with so many wins, so the man of that number is waiting. Only on the first look: what the game writes down afterwards stays.)
if (q.get("row")) localStorage.setItem("bb-park-one", JSON.stringify({ row: { won: Array.from({ length: Number(q.get("row")) }, () => [7, 4]), best: Number(q.get("best") ?? q.get("row")) } }));
const thumbs = new WeakMap<ParkGame, ParkThumb>(), step0 = ParkGame.prototype.step;
ParkGame.prototype.step = function (this: ParkGame) {
  // (`theirs=5`: he starts with so many, so that a loss can be listened to in half a minute.)
  if (q.get("theirs") && W.__park !== this && this.sim.score[1] === 0) this.sim.score[1] = Number(q.get("theirs"));
  // (`mine=6`: and he with so many, so that man after man comes quickly.)
  if (q.get("mine") && W.__park !== this && this.sim.score[0] === 0) this.sim.score[0] = Number(q.get("mine"));
  W.__park = this;
  if (q.get("thumb") !== "none" && !thumbs.has(this)) thumbs.set(this, new ParkThumb(this, makeRng(Number(q.get("seed") ?? 5)), (q.get("thumb") ?? "good") as Skill));
  // (`thumb=none`: he stands there, and loses.)
  if (q.get("thumb") !== "none") thumbs.get(this)!.press();
  step0.call(this);
  W.__stepped?.(this);
};
const frame0 = Stage.prototype.frame;
Stage.prototype.frame = function (this: any, ...a: any[]) {
  (frame0 as any).apply(this, a);
  W.__drawn?.(this, a[0]);
};
const Page = () => (q.get("game") === "lot" ? <LotFootball team="night" seed={7} practice onLeave={() => undefined} /> : <CageOne me={parkSquad()[0]!} you={null} onDone={() => undefined} />);
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as never} />);
