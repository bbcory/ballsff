// A takeover coming on, in a real down: /football/comes.html?arcade=1&save=critic/comes . One row for each of the six (comes-on.ts): from close up, then the
// snap in the middle of it. window.comes says for each: did it play, for how long, was it over by the third frame after the snap, and how far a hand
// moved in one frame round the snap (heights; 0.16 is the bar's limit).
import * as THREE from "three";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want, type PackId } from "@/components/rebuild/athlete/packs";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { PlaySim } from "@/lib/rebuild/play/sim";
import { COMES } from "@/components/rebuild/gameday/comes-on";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), save = q.get("save");
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...["stances", "quarterback", "runs", "routes", "line", "coverage", "stars"].map((p) => want(`nfl-${p}` as PackId))]);
const s0 = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(s0, t)), rosterOf(s0, t));
const cv = document.getElementById("g") as HTMLCanvasElement, st = new Stage(cv) as Any; st.resize(560, 420, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any;
const WHO: Record<string, RegExp> = { toRun: /^RB/, toPass: /^QB/, toHands: /^WR1/, toRush: /^DL0/, toHit: /^LB1/, toCover: /^CB1/ };
const out: Record<string, Any> = {}, rows: [string, HTMLCanvasElement[]][] = []; let clock = 0;
for (const id of COMES) for (const cut of [false, true, "plain"] as const) {
  const sim = new PlaySim({ off: L(3), def: L(8), play: PASS_PLAYS[4]!, look: "zone", los: 40, rng: makeRng(5), arcade: { o: 0, d: 0 } } as Any) as Any, me = sim.ents.find((e: Any) => WHO[id]!.test(e.role))!;
  let was: THREE.Vector3[] | null = null, played = 0, worst = 0, over = -1, where = ""; const pics: HTMLCanvasElement[] = [], at = cut ? 45 : 130;
  for (let f = 0; f < at + 24; f++) {
    if (f === at) sim.snap();
    if (f >= at) sim.step();
    clock += 1 / 60; st.events(sim, sim.events.splice(0));
    st.aim({ fx: me.x, fy: me.y, back: 6, height: 3, ahead: 0.5, flip: me.side === "d", lift: 0, speed: 9, orbit: 0.5 }, 1 / 60, true);
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: me.side, plain: false, me: me.id, under: undefined, comes: f > 20 && cut !== "plain" ? id : undefined }, 1 / 60);
    const r = st.rigs.get(me.id); if (!r?.ath) continue;
    if (r.doing === id) played++; else if (f >= at && over < 0) over = f - at;
    const hip = r.ath.bones[0].getWorldPosition(new THREE.Vector3()), now = [0, 1].map((s) => r.ath.palm(s, new THREE.Vector3()).clone().sub(hip).divideScalar(r.ath.H));
    if (was && f > 20) { const m = Math.max(...now.map((p, i) => p.distanceTo(was![i]!))); if (m > worst) [worst, where] = [m, `${f - at} frames from the snap, ${r.doing || "-"}`]; }
    was = now;
    if (save && cut !== "plain" && (cut ? f >= 36 && f % 6 === 0 && f < 60 : f > 20 && f % 24 === 0 && f < 120)) { const c = document.createElement("canvas"); [c.width, c.height] = [280, 210]; c.getContext("2d")!.drawImage(cv, 0, 0, 280, 210); pics.push(c); }
  }
  const o = (out[id] ??= {}); o[cut === "plain" ? "a snap without it" : cut ? "snapped in the middle" : "left alone"] = `played ${(played / 60).toFixed(2)} s, over ${over < 0 ? "NEVER" : `${over} frames`} after the snap, fastest hand ${worst.toFixed(3)} (${where})`;
  if (!cut) rows.push([`${id} (${me.role})`, pics]); else if (cut !== "plain") rows[rows.length - 1]![1].push(...pics);
}
if (save) {
  const c = document.createElement("canvas"), x = c.getContext("2d")!; [c.width, c.height] = [280 * 8, rows.length * 228]; x.fillStyle = "#fff"; x.font = "14px sans-serif";
  rows.forEach(([t, l], j) => { x.fillText(`${t}: left alone, then snapped`, 6, j * 228 + 13); l.slice(0, 8).forEach((p, i) => x.drawImage(p, i * 280, j * 228 + 18)); });
  await fetch(`/shot?name=${save}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
}
(window as Any).comes = out; document.title = "done";
