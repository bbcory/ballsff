// A real Park football down in the real football view, everybody dressed: park/lot.html?team=double&play=cross&s=3&n=12&g=12&to=lot . `&uniforms=1`: as it was.
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { footballOutfits } from "@/components/park/clothes/football-outfits";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { READY_FITS } from "@/components/park/clothes/ready-fits";
import { dressGame, loadPrints, loadStreet } from "@/components/park/clothes/wear";
import { makeRng } from "@/lib/games/rng";
import { footballCrew } from "@/lib/park/football/brain/men";
import { lineupOf, ParkDown } from "@/lib/park/football/down";
import { crew } from "@/lib/park/football/people";
import { playOf } from "@/lib/park/football/plays";
import { footballTeam } from "@/lib/park/football/teams";
import { botStep, cpuCarry } from "@/lib/rebuild/play/sim";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d), team = footballTeam(q.get("team") ?? "double");
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), loadStreet(1), loadStreet(2)]); await loadPrints();
const you = crew("You", 5), them = footballCrew(team, 5);
const worn = dressGame(q.has("uniforms") ? {} : footballOutfits(team.id, q.has("prints") ? you.map((m, i) => ({ ...m, outfit: READY_FITS[[4, 6, 7, 11, 18][i]!]!.outfit })) : you, { ...SQUAD_NOW["you"]!, top: "jacket", hat: "bucket", socks: "high" }, "You0")); worn.on();
const down = new ParkDown({ off: lineupOf(you), def: lineupOf(them), play: playOf((q.get("play") ?? "cross") as never), look: "man", men: 5, count: 2, los: 30, rng: makeRng(N("s", 3)), heat: { o: 0, d: 0 } } as never), sim = down.sim as any;
const cv = document.createElement("canvas"), W = N("w", 460), H = N("h", 300), n = N("n", 12), cols = N("c", 4), st = new Stage(cv) as any; st.resize(W, H, 1);
const out = document.getElementById("c") as HTMLCanvasElement; out.width = cols * W; out.height = Math.ceil(n / cols) * H; const g = out.getContext("2d")!; g.font = "13px sans-serif";
const kit = { oc: "#1d4ed8", oc2: "#f8fafc", dc: team.c, ez: "#1d3f8f", ezName: "LOT" } as any; let clock = 0;
const draw = (ev: string[]) => { clock += 1 / 60; st.events(sim, ev); const f = sim.phase === "run" ? (sim.byId.get(sim.ball.held) ?? sim.qb) : sim.qb; st.aim({ fx: f.x, fy: f.y + N("up", 3), back: N("b", 11), height: N("y", 5), ahead: 2, flip: false, lift: 0, speed: 20, orbit: N("a", 0.5) }, 1 / 60, clock < 0.05); st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o" }, 1 / 60); };
for (let i = 0; i < 40; i++) draw([]);
g.drawImage(cv, 0, 0, W, H); sim.snap();
for (let i = 1; i < n; i++) { for (let k = 0; k < N("g", 14); k++) { if (!sim.result) (sim.phase === "run" ? cpuCarry(sim) : botStep(sim)); down.step(); draw(sim.events.splice(0)); } const [x, y] = [(i % cols) * W, Math.floor(i / cols) * H]; g.drawImage(cv, x, y, W, H); g.fillStyle = "#fff"; g.fillText(`${sim.phase} ${sim.t.toFixed(2)} ${sim.result?.kind ?? ""}`, x + 6, y + 16); }
console.log(`arcade ${arcadeOn()}, ${sim.ents.length} men: ${sim.ents.map((e: any) => e.id).join(" ")}; a frame ${JSON.stringify(st.renderer.info.render)}`);
await fetch(`/shot?name=park-menu/${q.get("to") ?? "lot"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) }); worn.off(); document.title = "done";
