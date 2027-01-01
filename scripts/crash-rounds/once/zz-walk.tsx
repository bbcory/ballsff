// His last home game, in the real career screens, ended early: ?sport=nba|nfl&won=1|0&out=now|none&flag=1|0
import "@/styles.css";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createRoot } from "react-dom/client";
import CareerFoot from "@/components/career/nfl/engine/game";
import { CareerHoopGame } from "@/components/career/nba/engine/game-screen";
import { CareerGame } from "@/lib/career/nba/engine/game";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { tables } from "@/lib/career/nfl/engine/tables";
import { newSave, rosterOf } from "@/lib/rebuild/season";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), nba = q.get("sport") !== "nfl", won = q.get("won") !== "0", W = window as any, flag = q.get("flag") !== "0" ? { lastHome: true } : {};
W.__done = 0;
const __mv = q.get("move");
if (__mv) { const [a, b]: any[] = [await import("@/components/rebuild/nba/gameday/court3d"), await import("@/components/rebuild/gameday/stage3d")]; for (const m of [a, b]) for (const k of Object.values(m) as any[]) if (typeof k === "function" && k.prototype?.cue) { const c = k.prototype.cue; k.prototype.cue = function (i: string, mv: string, o: any) { W.__court = this; return c.call(this, i, /^(e_three|clArms)$/.test(mv) ? __mv : mv, o); }; W.__patched = (W.__patched ?? 0) + 1; } }
let ask: any;
if (nba) {
  const m = await import("@/lib/career/nba/engine/made-up"); ask = { ...m.askFor("full", 11, { stakes: "Your last home game" } as any), ...flag }; ask.player = m.mePlayer(1, 1, 25); ask.home = true; ask.us.ab = "AKRO"; ask.them.ab = "CARV";
  const P: any = CareerGame.prototype, tick = P.tick, carry = P.carry; let n = 0, end = false;
  P.tick = function () { const o = tick.call(this); W.__hoop = this.hoop; if (++n > 200 && this.hoop?.me?.() && !end) { end = true; const s = this.hoop, S = won ? [98, 91] : [91, 98]; s.phase = "final"; s.q = 4; s.gclock = 0; s.score = this.side === 0 ? S : [S[1], S[0]]; this.eng.sides[this.side].score = S[0]; this.eng.sides[1 - this.side].score = S[1]; this.__s = s; W.__final = true; return true; } return o; };
  const settle = P.settle; P.settle = function () { if (!end) return settle.call(this); };
  P.carry = function () { return end ? false : carry.call(this); };
} else {
  const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), save = newSave(pack, 6, 0, 3), b = tables()["QB"].starters[0]!.build;
  const player: any = { id: "me-1", first: "Test", last: "Player", num: "7", town: "", origin: "", sport: "nfl", pos: "QB", age: 34, body: b.body, ceil: b.ceil, now: tables()["QB"].start(b, 17), part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", head: "a", face: {}, hair: { style: "", color: "" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: {}, sig: null };
  const side = (t: number, name: string, ab: string, c: string, c2: string) => ({ name, ab, c, c2, ovr: 80, roster: rosterOf(save, t) });
  ask = { sport: "nfl", mode: "full", level: "pro", seed: 11, player, us: side(6, "Lakeview Hornets", "LAK", "#f2b705", "#1b2a4a"), them: side(20, "Midtown", "MID", "#7a1230", "#f4f4f4"), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70, stakes: "Your last home game", ...flag };
  const P: any = CareerSession.prototype, next = P.next; let end = false; const out = q.get("out") ?? "now";
  Object.defineProperty(P, "outThere", { get() { end = true; W.__final = true; W.__freeze?.(); const g = this.game; [g.score[this.side], g.score[1 - this.side]] = won ? [27, 20] : [20, 27]; return out === "none" ? null : "now"; } });
  Object.defineProperty(P, "over", { get() { return end; } });
  P.next = function () { return end ? null : next.call(this); };
}
const over = () => void W.__done++;
const router = createRouter({ routeTree: createRootRoute({ component: () => <div className="rebuild gmd min-h-[100dvh] text-foreground">{nba ? <CareerHoopGame ask={ask} onDone={over} onQuit={over} /> : <CareerFoot ask={ask} onDone={over} onQuit={over} />}</div> }), history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router as never} /></QueryClientProvider>);
