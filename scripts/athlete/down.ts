// A real down, up close: down.html?p=<play number>&r=1 (a run)&who=qb|ball&n=20&g=6 (frames between pictures)&s=<seed>
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await loadAthletes("nfl");
if (q.get("new")) await Promise.all([loadHero(1, true), loadHero(2, true)]);
const save = (newSave as any)(pack, 6, 0, 3);
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const sim = new PlaySim({ off: L(N("o", 6)), def: L(20), play: (N("r", 0) ? RUN_PLAYS : PASS_PLAYS)[N("p", 0)]!, look: "zone", los: 30, rng: makeRng(N("s", 7)) } as any) as any;
const cv = document.getElementById("g") as HTMLCanvasElement, st = new Stage(cv), W = N("w", 260), H = N("h", 300);
st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as any;
const n = N("n", 24), cols = N("c", 8), out = document.getElementById("o") as HTMLCanvasElement; out.width = cols * W; out.height = Math.ceil(n / cols) * H; const g = out.getContext("2d")!;
let clock = 0; if (q.get("me")) st.looks = Object.fromEntries(sim.ents.filter((e: any) => e.side === "o").map((e: any, i: number) => [e.id, { skin: ["#e0ac86", "#54331f", "#8d5524"][i % 3]!, hair: { style: q.get("me")!, color: i % 2 ? "#14100e" : "#b8863b" } }]));
const draw = (ev: string[]) => { clock += 1 / 60; st.events(sim, ev); const f = q.get("who") === "ball" && sim.phase === "run" ? sim.byId.get(sim.ball.held) ?? sim.qb : sim.qb; st.aim({ fx: f.x, fy: f.y, back: N("b", 5), height: N("y", 2.6), ahead: 2, flip: false, lift: 0, speed: 20, orbit: N("a", 0.9) } as any, 1 / 60, clock < 0.05); st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o" } as any, 1 / 60); };
for (let i = 0; i < 40; i++) draw([]);
sim.snap();
for (let i = 0; i < n; i++) { for (let k = 0; k < N("g", 6); k++) { if (!sim.result) (sim.phase === "run" && !N("r", 0) ? cpuCarry(sim) : botStep(sim)); sim.step(); draw(sim.events.splice(0)); } g.drawImage(cv, (i % cols) * W, Math.floor(i / cols) * H, W, H); g.fillStyle = "#fff"; g.fillText(`${sim.phase} ${sim.t?.toFixed?.(2)} ${sim.result?.kind ?? ""}`, (i % cols) * W + 6, Math.floor(i / cols) * H + 14); }
out.id = "c"; if (q.get("name")) await new Promise<void>((ok) => out.toBlob((b) => void fetch(`/shot?name=${q.get("name")}`, { method: "POST", body: b }).then(() => ok())));
console.log("draw", JSON.stringify((st as any).renderer.info.render));
document.title = "done";
