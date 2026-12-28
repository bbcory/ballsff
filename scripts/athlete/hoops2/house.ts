// The basketball arena at its four moments, from the game's own camera: the show before the tip, play, a home dunk, and the end of a win.
// house.html?name=x&team=0&shots=show,play,dunk,end&w=874&h=402 -> <name>-<moment>-<n>.png through /shot; window.house = what it cost.
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { Opening } from "@/components/rebuild/gameday/pregame/opening";
import { basketballShow, type ShowCam } from "@/components/rebuild/nba/gameday/pregame/basketball-show";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d), W = num("w", 874), H = num("h", 402), name = q.get("name") ?? "house", want4 = (q.get("shots") ?? "show,play,dunk,end").split(",");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const man = (i: number) => ({ id: "c" + i, n: "M Player", j: String(4 + i * 3), p: ["PG", "SG", "SF", "PF", "C"][i % 5], ht: 74 + (i % 5) * 3, wt: 190 + (i % 5) * 18, a: new Proxy(Object.fromEntries("rim cls mid thr ft pas hnd orb drb stl blk pdf idf iq spd str vrt dur stm".split(" ").map((k) => [k, 78 + ((i * 7) % 11)])) as Any, { get: (o, k) => o[k] ?? 78 }), td: { u: 20, r: 0.3, m: 0.3, t: 0.4 } });
const K = [[["#8a1538", "MOR", "Morristown", "Morris"], ["#1d4f91", "HAR", "Harbor", "Harbor"]], [["#0f7a4a", "GRV", "Grove", "Grove"], ["#e0761a", "SUN", "Sunfield", "Suns"]], [["#f2c230", "GLD", "Golden", "Gold"], ["#4a2a86", "VIO", "Violet", "Violet"]]][num("team", 0)]!;
const kits = K.map(([c, ab, city, n]) => ({ c, c2: "#f4f4f2", ab, city, name: n })) as Any, five = (n: number) => [...Array(10).keys()].map((i) => man(n + i));
const make = (seed: number) => { const sim = new HoopSim({ seed, off: [], teams: [five(0), five(10)], mode: "game", quarter: 4, human: [true, false], arcade: { flow: true, plays: true, stunts: true } } as Any) as Any; return { sim, t: new WholeThumb(sim, 0, makeRng(seed + 1), "ordinary" as Any, "ordinary" as Any) }; };
const cv = document.createElement("canvas"); document.body.append(cv);
const court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(W, H);
const cost: Record<string, unknown> = {}, gl = court.renderer.getContext() as WebGL2RenderingContext, px = new Uint8Array(4);
const shoot = async (what: string) => {
  const c = Object.assign(document.createElement("canvas"), { width: W, height: H }); c.getContext("2d")!.drawImage(cv, 0, 0, W, H);
  await fetch(`/shot?name=${name}-${what}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
};
if (want4.includes("show")) {
  const { sim } = make(5), o = new Opening<HoopSim, ShowCam>(true); o.begin(1 / 60, true, () => basketballShow(sim, undefined));
  const at = (q.get("at") ?? "0.6,2,3.4,5").split(",").map(Number); let f = 0;
  for (let p = o.next(1 / 60); p; p = o.next(1 / 60)) { const cam = p.shot.cam(p.t)!; court.before(p.shot, kits, 1 / 60, cam, p.cut); for (const c of p.cues) court.cue(c.id, c.move, c); const t = ++f / 60, i = at.findIndex((a) => Math.abs(a - t) < 1 / 121); if (i >= 0) await shoot(`show-${i}`); }
  court.sceneOver();
}
const { sim, t } = make(num("seed", 2)); let seen = 0, dunks = 0, wait = -1;
for (let i = 0; i < 26000 && sim.phase !== "final"; i++) {
  t.press(); sim.step(); const ev = sim.events.slice(seen); seen = sim.events.length; court.events(sim, ev);
  if (wait < 0 && dunks < 1 && want4.includes("dunk")) for (const e of ev) if (e.kind === "dunk" && e.k === "make" && sim.ents[e.e]?.team === 0) wait = sim.n;
  const k = wait < 0 ? -1 : sim.n - wait, here = i === 500 || i === 900 || i === 1500 || k === 0 || k === 6 || k === 25 || k === 45 || k === 110;
  court.frame(sim, kits, 1 / 60, 0, here || i % 8 === 0);
  if (here && i < 1600 && k < 0 && want4.includes("play")) await shoot(`play-${i}`);
  if (k === 0 || k === 6 || k === 25 || k === 45 || k === 110) await shoot(`dunk-${k}`);
  if (k === 110) dunks++, (wait = -1);
  if (i >= 1600 && (dunks || !want4.includes("dunk"))) break;
  if (i % 400 === 0) await new Promise((r) => setTimeout(r));
}
cost["dunks"] = dunks; cost["kinds"] = [...new Set(sim.events.map((e: Any) => e.k))].join(",");
if (want4.includes("end")) { court.win(); for (let i = 0; i < 260; i++) { court.frame(sim, kits, 1 / 60, 0, i % 4 === 0); if (i === 60 || i === 200) { court.frame(sim, kits, 1 / 60, 0, true); await shoot(`end-${i}`); } } }
// What a picture costs, the middle of sixty, three times over.
const ms = [0, 1, 2].map(() => { const all: number[] = []; for (let i = 0; i < 60; i++) { const a = performance.now(); court.frame(sim, kits, 1 / 60, 0, true); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); all.push(performance.now() - a); } return +all.sort((a, b) => a - b)[30]!.toFixed(2); });
court.renderer.info.autoReset = false; court.renderer.info.reset(); court.frame(sim, kits, 1 / 60, 0, true); const r = court.renderer.info.render;
Object.assign(window, { house: { ...cost, ms, draws: r.calls, triangles: r.triangles } }); document.title = "done";
