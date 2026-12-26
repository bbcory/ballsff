// What is played again and again. repeats.html?mode=game|career|park&seeds=1,2 : whole games; for each kind of move how often each one is shown, and the
// longest run of the same one: on the screen, whoever does it, and by one man. -> window.repeats
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { games } from "./drive";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
// (&look=g_tree,x_whip&each=2&save=x : films the first of those as they come, 8 pictures each -> source/shots/work.)
const look = (q.get("look") ?? "").split(",").filter(Boolean), EACH = num("each", 2), GAP = num("gap", 5), FILM = 8, films: { t: string; i: number; tag: string; n: number; pics: ImageBitmap[] }[] = [], eye = new THREE.PerspectiveCamera(38, 1, 0.5, 400);
const KINDS: [string, RegExp][] = [["jumper", /^(j_|jump|shot|set)/], ["free throw", /^(f_|ft)/], ["lay-up", /^l_/], ["dunk", /^d_/], ["dribble move", /^m_/], ["pass", /^(p_|pass)/], ["catch", /^(c_|catch)/], ["rebound", /^r_/], ["celebration", /^e_/], ["contest or block", /^[gk]_/], ["steal", /^s_/], ["beaten", /^(x_|bk_|pf_)/]];
interface Tally { n: number; by: Record<string, number>; last: string; run: number; best: [number, string]; mine: Record<string, [string, number]>; bestMine: [number, string] }
const lastOf = new Map<string, { on: string; n: number; i: number }>();
const all: Record<string, Tally> = {}; let minutes = 0;
const say = () => (window as Any).repeats = { mode: q.get("mode") ?? "game", minutes: +minutes.toFixed(1), kinds: Object.fromEntries(Object.entries(all).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => [k, `${v.n} shown, ${Object.keys(v.by).length} kinds. ${Object.entries(v.by).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([m, n]) => `${m} ${n}`).join(", ")}. In a row: ${v.best[0]}x ${v.best[1]}, one man ${v.bestMine[0]}x ${v.bestMine[1]}`])) };
for (const seed of (q.get("seeds") ?? "1").split(",").map(Number))
  for (const st of games(q.get("mode") ?? "game", seed)) {
    const sim = st.sim, court = new Court3D(document.createElement("canvas"), st.kits[0], st.kits[1]) as Any; court.resize(320, 180);
    let seen = 0, over = false; const was: Any[] = [];
    while (!over && sim.n < num("min", 60) * 3600 && !(look.length && films.length === look.length * EACH && films.every((f) => f.pics.length >= FILM))) {
      over = st.step(); const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh); court.frame(sim, st.kits, 1 / 60, -1, false);
      for (const f of films) if (f.tag === st.tag && f.pics.length < FILM && (sim.n - f.n) % GAP === 0) {
        const p = court.rigs[f.i].root.position, c = court.cam.position; court.frame(sim, st.kits, 0, -1, true);
        // (&alone=1: nobody else in the picture.)
        const hid = q.get("alone") ? court.rigs.filter((r: Any, i: number) => i !== f.i && r.root.visible) : []; for (const r of hid) r.root.visible = false;
        const d = new THREE.Vector3(c.x - p.x, 0, c.z - p.z).normalize().multiplyScalar(15); eye.position.set(p.x + d.x, 6.5, p.z + d.z); eye.lookAt(p.x, 4, p.z); eye.updateMatrixWorld();
        court.renderer.setSize(230, 230, false); court.renderer.render(court.scene, eye); f.pics.push(await createImageBitmap(court.renderer.domElement)); for (const r of hid) r.root.visible = true; court.resize(320, 180);
      }
      for (let i = 0; i < sim.ents.length; i++) {
        const ath = court.rigs[i].ath, on = (ath.playing ?? "") as string, one = ath.one;
        // (Each time one is started it is an object of its own. Its clock starts over at the landing, so that says nothing.)
        if (one === was[i]) continue;
        was[i] = one;
        if (look.includes(on) && films.filter((f) => f.t.startsWith(on + " ")).length < EACH && !films.some((f) => f.tag === st.tag && f.pics.length < FILM)) films.push({ t: `${on} ${st.tag}:${sim.n} ${sim.ents[i].pl.ht} in`, i, tag: st.tag, n: sim.n, pics: [] });
        const kind = KINDS.find(([, re]) => re.test(on))?.[0]; if (!kind) continue;
        const k = (all[kind] ??= { n: 0, by: {}, last: "", run: 0, best: [0, ""], mine: {}, bestMine: [0, ""] }), who = `${seed}:${sim.ents[i].pl.id}`;
        k.n++; k.by[on] = (k.by[on] ?? 0) + 1; k.run = k.last === on ? k.run + 1 : 1; k.last = on; if (k.run > k.best[0]) k.best = [k.run, on];
        // (window.twice: whenever a man does the same one again. How long since, and in which place on the floor he was then and is now.)
        { const key = `${who} ${kind}`, w = lastOf.get(key); if (w && w.on === on) ((window as Any).twice ??= []).push(`${st.tag}:${sim.n} ${on} ${sim.n - w.n} steps after, place ${w.i} then, ${i} now`); lastOf.set(key, { on, n: sim.n, i }); }
        const m = (k.mine[who] = k.mine[who]?.[0] === on ? [on, k.mine[who]![1] + 1] : [on, 1]); if (m[1] > k.bestMine[0]) k.bestMine = [m[1], on];
      }
      if (sim.n % 600 === 0) { document.title = `${st.tag} ${Math.round(sim.n / 60)}s`; await new Promise((r) => setTimeout(r)); }
    }
    minutes += sim.n / 3600; court.dispose?.(); say();
  }
say();
if (films.length) {
  films.sort((a, b) => a.t.localeCompare(b.t)); const out = document.createElement("canvas"); out.width = FILM * 230; out.height = films.length * 230; const g = out.getContext("2d")!; g.font = "13px sans-serif"; g.fillStyle = "#fff";
  films.forEach((f, k) => { f.pics.forEach((b, i) => g.drawImage(b, i * 230, k * 230)); g.fillText(f.t, 6, k * 230 + 14); });
  await fetch(`/shot?name=work/${q.get("save") ?? "again"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
}
document.title = "done";
