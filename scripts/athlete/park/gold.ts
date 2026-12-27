// The gold gloves in a catch at the Lot, in its own light: a real Park play, played once to find the catch, then drawn around it.
// park/gold.html?s=3&play=deep&g=5&n=6&gloves=gold|yellow|none&b=6&y=2.6 (yellow: the same color as a plain glove, to tell them apart)
import { Stage, stageReady } from "@/components/rebuild/gameday/stage3d";
import { footballOutfits } from "@/components/park/clothes/football-outfits";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { dressGame, loadPrints, loadStreet, type Outfit } from "@/components/park/clothes/wear";
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import { footballCrew } from "@/lib/park/football/brain/men";
import { lineupOf, ParkDown } from "@/lib/park/football/down";
import { crew } from "@/lib/park/football/people";
import { playOf } from "@/lib/park/football/plays";
import { footballTeam } from "@/lib/park/football/teams";
import { GOLD } from "@/lib/park/gold-gloves";
import { botStep, cpuCarry } from "@/lib/rebuild/play/sim";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
GOLD.on = true; setParkField("lot");
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d), team = footballTeam("night"), gloves = q.get("gloves") ?? "gold";
await Promise.all([stageReady(), loadStreet(1), loadStreet(2)]); await loadPrints();
const you = crew("You", 5), them = footballCrew(team, 5);
const make = (s: number) => new ParkDown({ off: lineupOf(you), def: lineupOf(them), play: playOf((q.get("play") ?? "deep") as never), look: "man", men: 5, count: 2, los: 66, rng: makeRng(s), heat: { o: 0, d: 0 } } as never);
const step = (d: ReturnType<typeof make>) => { const s = d.sim as any; if (!s.result) (s.phase === "run" ? cpuCarry(s) : botStep(s)); d.step(); return s.events.splice(0) as string[]; };
// (The first of these plays that is a catch, and when, and whose.)
let seed = N("s", 1), at = 0, who = "";
for (; !who && seed < 200; seed++) { const d = make(seed), s = d.sim as any; s.snap(); let up = false; for (let k = 1; k < 600 && !s.result; k++) { step(d); up ||= s.phase === "air"; if (up && s.phase === "run" && s.ball.held) { at = k; who = s.ball.held; break; } } if (who) break; }
const worn = Object.fromEntries(Object.entries(footballOutfits(team.id, you, SQUAD_NOW["you"]!, "You0")).map(([id, o]) => [id, o && id.startsWith("You") ? ({ ...o, gloves: gloves === "gold" ? "gold" : gloves === "none" ? "none" : "both", gloveC: GOLD.hex } as Outfit) : o])); dressGame(worn).on();
const down = make(seed), sim = down.sim as any, W = N("w", 844), H = N("h", 390), n = N("n", 6), cols = N("c", 3), g0 = N("g", 6);
const cv = document.createElement("canvas"), st = new Stage(cv) as any; st.resize(W, H, 1);
const out = document.getElementById("c") as HTMLCanvasElement; out.width = cols * W; out.height = Math.ceil(n / cols) * H; const g = out.getContext("2d")!;
const kit = { oc: "#1d4ed8", oc2: "#f8fafc", dc: team.c, ez: "#1d3f8f", ezName: "LOT" } as any; let clock = 0;
const draw = (ev: string[]) => { clock += 1 / 60; st.events(sim, ev); const f = sim.byId.get(who); st.aim({ fx: f.x, fy: f.y + N("up", 1), back: N("b", 6), height: N("y", 2.6), ahead: 1, flip: q.has("flip"), lift: 0, speed: 20, orbit: N("a", 0.5) }, 1 / 60, clock < 0.05); st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o" }, 1 / 60); };
for (let i = 0; i < 60; i++) { draw([]); if (i % 20 === 0) await new Promise((ok) => setTimeout(ok, 200)); }
{ const c = st.camera ?? st.cam, r = st.rigs?.get?.(who); console.log("eye", c?.position?.toArray?.().map((v: number) => v.toFixed(1)).join(" "), "scale", r?.ath?.root?.scale?.x, r?.ath?.H); }
sim.snap(); const from = at - g0 * N("before", 3);
for (let k = 1, i = 0; i < n; k++) { draw(step(down)); if (k >= from + i * g0) { g.drawImage(cv, (i % cols) * W, Math.floor(i / cols) * H, W, H); i++; } }
console.log(`GOLD ${gloves}: seed ${seed}, ${who} catches it at step ${at}; ${sim.phase} ${sim.result?.kind ?? ""}`); document.title = "done";
