import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";
import * as THREE from "three";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const POS = ["PG", "SG", "SF", "PF", "C"], data = await (await fetch("/rebuild-data/nba.v1.json")).json();
const ros = (t: number) => data.players.filter((x: Any) => x.t === t && x.r !== "tw" && !x.out).sort((a: Any, b: Any) => b.mpg - a.mpg).slice(0, 10).sort((a: Any, b: Any) => POS.indexOf(a.p) - POS.indexOf(b.p)).map(toPlayer);
const kit = (t: number) => ({ c: data.teams[t].c, c2: data.teams[t].c2, ab: data.teams[t].ab, city: "Home", name: data.teams[t].ab });
// He stands there with the ball, non-stop rules: what do his teammates do? stand.html?seeds=1,2,3&to=<name>. The person's thumb brings it up the
// floor and then does nothing for six seconds. Says when the first of them starts for him, how near he gets and when, and films it as the phone shows it.
const cv = document.createElement("canvas"); document.body.append(cv);
const out: string[] = [], rows: { t: string; pics: HTMLCanvasElement[] }[] = [];
for (const seed of (q.get("seeds") ?? "1,2,3").split(",").map(Number)) {
  const kits = [kit(12), kit(7)] as Any, court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(844, 390);
  const sim = new HoopSim({ seed, off: [], teams: [ros(12), ros(7)], mode: "game", quarter: 6, human: [true, false], ease: 0.3, arcade: { flow: true, plays: true, stunts: true } } as Any) as Any, t = new WholeThumb(sim, 0, makeRng(seed + 1), "ordinary", "ordinary");
  let seen = 0, from = -1, him = -1, tries = 0, d0: number[] = [], first = -1, best = 99, bestAt = 0, hands = 0; const pics: HTMLCanvasElement[] = [];
  for (let k = 0; k < 9000 && tries < 2; k++) {
    const h = sim.ball.state === "held" ? sim.ents[sim.ball.holder] : null;
    if (from < 0 && h && h.team === 0 && sim.offTeam === 0 && sim.phase === "live" && h.y > 27 && h.y < 38 && !h.shot) [from, him, first, best, bestAt, hands] = [sim.n, h.i, -1, 99, 0, 0], (d0 = sim.ents.map((e: Any) => Math.hypot(e.x - h.x, e.y - h.y))), (pics.length = 0);
    if (from < 0) t.press(); else sim.stick(0, 0, 0);
    sim.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
    const s = from < 0 ? -1 : sim.n - from, draw = s >= 0 && s % 36 === 0 && pics.length < 10; court.frame(sim, kits, 1 / 60, him, draw);
    if (draw) { const c = Object.assign(document.createElement("canvas"), { width: 300, height: 139 }); c.getContext("2d")!.drawImage(cv, 0, 0, 300, 139); pics.push(c); }
    if (s >= 0) {
      const me = sim.ents[him], mates = sim.ents.filter((e: Any) => e.team === 0 && e.i !== him);
      for (const e of mates) { const d = Math.hypot(e.x - me.x, e.y - me.y); if (first < 0 && d < d0[e.i]! - 3) first = s; if (d < best) [best, bestAt] = [d, s]; if (/^h_|call|t_/.test(court.rigs[e.i].ath?.playing ?? "")) hands++; }
      const gone = !(sim.ball.state === "held" && sim.ball.holder === him);
      if (gone || s >= 360) { tries++; if (s > 100) { out.push(`seed ${seed} at ${(from / 60).toFixed(0)} s: ${first < 0 ? "nobody came" : `the first starts after ${(first / 60).toFixed(1)} s`}, nearest ${best.toFixed(1)} ft at ${(bestAt / 60).toFixed(1)} s${gone ? `, the ball was gone after ${(s / 60).toFixed(1)} s (${fresh.map((e: Any) => e.k).join("+") || sim.ball.state})` : ""}`); rows.push({ t: out.at(-1)!, pics: [...pics] }); } from = -1; }
    }
    if (k % 240 === 0) { document.title = `${seed} ${k}`; await new Promise((ok) => setTimeout(ok)); }
  }
}
if (rows.length && q.get("to")) {
  const sheet = Object.assign(document.createElement("canvas"), { width: 5 * 300, height: rows.length * 296 }), g = sheet.getContext("2d")!; g.fillStyle = "#000"; g.fillRect(0, 0, sheet.width, sheet.height); g.fillStyle = "#fff"; g.font = "13px sans-serif";
  rows.forEach((r, k) => { g.fillText(r.t, 4, k * 296 + 13); r.pics.forEach((p, i) => g.drawImage(p, (i % 5) * 300, k * 296 + 18 + Math.floor(i / 5) * 139)); });
  await fetch(`/shot?name=critic/${q.get("to")}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!), "image/png")) });
}
(window as Any).stand = out; document.body.append(Object.assign(document.createElement("pre"), { textContent: out.join("\n") })); document.title = "done";
