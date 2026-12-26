// What comes after a fall, in ordinary non-stop games: the man on the floor, whoever dropped him, and everybody who comes by, until he is back in it.
// after.html?seeds=1,2,3&hnd=92&min=8 : for every fall, who goes through him and how deep -> window.after. &look=through|up|all&each=4&save=x films the
// first of those (&from=-6 &n=12 &gap=9 steps; `up`: from just before he gets up). &career=1: the career screen's own game.
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { games } from "./drive";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const cv = document.getElementById("c") as HTMLCanvasElement; let kits = [{ c: "#1d4f91", c2: "#f4f4f2", ab: "A", city: "Home", name: "A" }, { c: "#8a1538", c2: "#f4f4f2", ab: "B", city: "Away", name: "B" }] as Any;
const W = num("w", 260), H = num("h", 240), N = num("n", 12), GAP = num("gap", 9), FROM = num("from", -6), LOOK = q.get("look") ?? "", EACH = num("each", 4);
const eye = new THREE.PerspectiveCamera(40, W / H, 0.5, 400), V = () => new THREE.Vector3();
interface Down { seed: number; tag: string; n: number; e: number; by: number; how: string; T: number; worst: number; who: string; at: number; near: number; upAt: number; free: number; aside: number; whoAside: string }
const downs: Down[] = [], rows: { t: string; pics: ImageBitmap[]; d: Down; n0: number; say: string[] }[] = [];
/** Each game twice if something is to be filmed: once to find it, once to film it. */
async function game(seed: number, film: Down[] | null) {
  // (&mode=career or park: that mode's own game. Without it the regular one, non-stop.)
  for (const st of games(q.get("mode") ?? "game", seed, { hnd: q.get("mode") ? undefined : num("hnd", 92), fixed: true })) {
  const sim = st.sim; kits = st.kits;
  const court = new Court3D(cv, kits[0], kits[1]) as Any; court.resize(844, 390);
  // (&old=1: the man on the floor takes no more room than anybody, as it was. The same count for before and after.)
  if (q.get("old")) { const st = court.room.step.bind(court.room); court.room.step = (m: Any[], ...a: Any[]) => st(m.map((x) => ({ ...x, down: false })), ...a); } court.resize(844, 390);
  // (What the drawing was told about each man this frame.)
  let told: Any[] = []; { const st0 = court.room.step.bind(court.room); court.room.step = (m: Any[], ...a: Any[]) => st0((told = m), ...a); }
  let seen = 0; const open: Down[] = [];
  let over = false;
  while (!over && sim.n < num("min", 8) * 3600) {
    over = st.step();
    const fresh = sim.events.slice(seen); seen = sim.events.length; court.events(sim, fresh);
    if (!film) for (const e of fresh as Any[]) if (e.k === "down" && e.how !== "stumble") { const d = { seed, tag: st.tag, n: sim.n, e: e.e, by: e.by, how: e.how + (e.slide ? " slide" : ""), T: e.T, worst: 0, who: "", at: 0, near: 99, upAt: -1, free: -1, aside: 0, whoAside: "" }; open.push(d); downs.push(d); }
    const f = film?.find((d) => d.tag === st.tag && sim.n >= d.n + FROM && sim.n < d.n + FROM + N * GAP + 1);
    // (A film skips what isn't near anything.)
    if (film && !film.some((d) => d.tag === st.tag && sim.n > d.n - 240 && sim.n < d.n + FROM + N * GAP + 2) && sim.n > 5) continue;
    const shoot = !!f && (sim.n - f.n - FROM) % GAP === 0;
    court.frame(sim, kits, 1 / 60, -1, shoot);
    const B = (i: number, b: number) => court.rigs[i].ath.bones[b].getWorldPosition(V());
    if (!film)
      for (const d of open) {
        const k = sim.n - d.n; if (k < 12 || k > d.T + num("past", 12)) continue; // (&past=50: also once he is long up and running again, which is only two men close together.)
        // (His body on the floor, from his hips to his head, and the legs and hips of whoever comes by.)
        const [h, c] = [B(d.e, BI.hips), B(d.e, BI.head)];
        if (d.upAt < 0 && k > 24 && h.y > 2.3) d.upAt = k;
        if (d.free < 0 && sim.ents[d.e].stun <= 0 && k > 10) d.free = k;
        const low = h.y < 2.2;
        // (How fast anybody is being drawn aside meanwhile, feet a second: a jump aside would show here.)
        for (let i = 0; i < sim.ents.length; i++) { const v = Math.hypot(court.room.by[i]?.x ?? 0, court.room.by[i]?.z ?? 0); if (v > d.aside) Object.assign(d, { aside: +v.toFixed(1), whoAside: `${i === d.e ? "himself" : i === d.by ? "who did it" : "another"} @${k}` }); }
        for (let i = 0; i < sim.ents.length; i++) {
          if (i === d.e) continue;
          const p = B(i, BI.hips), feet = [B(i, BI.footp), B(i, BI.footn)];
          const flat = (a: THREE.Vector3) => { const u = Math.max(0, Math.min(1, ((a.x - h.x) * (c.x - h.x) + (a.z - h.z) * (c.z - h.z)) / Math.max(0.01, (c.x - h.x) ** 2 + (c.z - h.z) ** 2))); return Math.hypot(a.x - h.x - (c.x - h.x) * u, a.z - h.z - (c.z - h.z) * u); };
          // (A foot lower than his body and inside it is a foot through him. Over him it isn't.)
          if (p.y > 5.2) continue; // (Up on the rim, or over him in the air.)
          const deep = low ? Math.max(...feet.map((x) => (x.y < 0.75 ? 0.85 - flat(x) : 0))) : 1.5 - flat(p);
          d.near = Math.min(d.near, flat(p));
          if (q.get("trace") === `${seed}:${d.n}` && i === d.by && k < 40) ((window as Any).trace ??= []).push(`${k}: apart ${flat(p).toFixed(2)} game ${Math.hypot(sim.ents[i].x - sim.ents[d.e].x, sim.ents[i].y - sim.ents[d.e].y).toFixed(2)} him ${court.room.at[d.e].x.toFixed(2)},${court.room.at[d.e].z.toFixed(2)} by ${court.room.at[i].x.toFixed(2)},${court.room.at[i].z.toFixed(2)} dx ${(sim.ents[i].x - sim.ents[d.e].x).toFixed(2)} dy ${(sim.ents[i].y - sim.ents[d.e].y).toFixed(2)} hip ${h.y.toFixed(1)} deep ${deep.toFixed(2)}`);
          if (deep > d.worst) Object.assign(d, { worst: +deep.toFixed(2), at: k, who: `${i === d.by ? "the man who did it" : sim.ents[i].team === sim.ents[d.e].team ? "a mate" : "the other side"}${sim.ball.holder === i ? " with the ball" : ""}${told[i]?.fixed ? ` (never moved: ${sim.ball.holder === i ? "has it" : sim.ents[i].shot ? "shooting" : sim.ball.state === "pass" && sim.ball.to === i ? "it is on its way to him" : "in the air"})` : ` (free, moved ${Math.hypot(court.room.at[i].x, court.room.at[i].z).toFixed(1)}, game has them ${Math.hypot(sim.ents[i].x - sim.ents[d.e].x, sim.ents[i].y - sim.ents[d.e].y).toFixed(1)} apart, he ${told[d.e]?.fixed ? "has the ball himself" : "doesn't"})`}${low ? "" : k < 40 ? ", as he goes down" : ", as he gets up"}` });
        }
      }
    if (f && shoot) {
      let r = rows.find((x) => x.d === f); if (!r) rows.push((r = { t: `${f.seed}:${f.n} ${f.how} T${f.T} ${f.worst > 0.15 ? `${f.worst} ft ${f.who} at ${f.at}` : ""}`, pics: [], d: f, n0: sim.n, say: [] }));
      const p = court.rigs[f.e].root.position, up = p.z > 47 ? 1 : -1;
      void up; eye.position.set(p.x + num("ex", 7), num("ey", 8), p.z + Math.sign(court.cam.position.z - p.z) * 13); eye.lookAt(p.x, 2, p.z); eye.updateMatrixWorld();
      court.renderer.setSize(W, H, false); court.renderer.render(court.scene, eye); r.pics.push(await createImageBitmap(cv)); r.say.push(`${sim.n - f.n} ${court.rigs[f.by].ath.playing ?? "-"} aside ${Math.hypot(court.room.at[f.by].x, court.room.at[f.by].z).toFixed(1)}`); court.resize(844, 390);
    }
    if (sim.n % 600 === 0) { document.title = `${film ? "film" : "look"} ${seed} ${Math.round(sim.n / 60)}s`; await new Promise((r) => setTimeout(r)); }
  }
  }
}
const seeds = (q.get("seeds") ?? "1,2,3").split(",").map(Number);
for (const s of seeds) await game(s, null);
if (LOOK) {
  const list = downs.filter((d) => (!q.get("only") || q.get("only")!.split(";").includes(`${d.tag}:${d.n}`)) && (LOOK === "all" || LOOK === "up" || d.worst > 0.15)).sort((a, b) => (LOOK === "through" ? b.worst - a.worst : 0)).slice(0, EACH);
  if (LOOK === "up") for (const d of list) (d as Any).n += d.T - 40;
  for (const s of seeds) if (list.some((d) => d.seed === s)) await game(s, list.filter((d) => d.seed === s));
  const out = document.createElement("canvas"); out.width = N * W; out.height = Math.max(1, rows.length * H); const g = out.getContext("2d")!; g.font = "13px sans-serif"; g.fillStyle = "#fff";
  rows.forEach((r, k) => { r.pics.forEach((b, i) => { g.drawImage(b, i * W, k * H); g.fillText(r.say[i]!, i * W + 4, (k + 1) * H - 6); }); g.fillText(r.t, 6, k * H + 14); });
  if (q.get("save")) await fetch(`/shot?name=work/${q.get("save")}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
}
(window as Any).after = { falls: downs.length, through: downs.filter((d) => d.worst > 0.15).length, list: downs.map((d) => `${d.tag}:${d.n} ${d.how} T${d.T} up@${d.upAt} free@${d.free} aside ${d.aside} ft/s ${d.whoAside} ${d.worst > 0.15 ? `THROUGH ${d.worst} ${d.who} @${d.at}` : ""}`) };
document.title = "done";
