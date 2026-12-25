// One man, up close, in a real game: from a made basket (or any event) on. follow.html?ev=make&k=0,1,2&from=-20&to=200&n=14
// Rows are the k-th such events; saves work/<name>. &who=any other man than the scorer (0…9). &film=<name> saves every other step.
// &body=1 hides everybody else. &turn= camera angle against the way he faces (default: a fixed side of the court).
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { HoopSim, type PPlayer } from "@/lib/rebuild/nba/play/sim";
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const W = num("w", 190), H = num("h", 250), cols = num("n", 14), from = num("from", -20), to = num("to", 200), kind = q.get("ev") ?? "make", ks = (q.get("k") ?? "0,1,2").split(",").map(Number);
const POS = ["PG", "SG", "SF", "PF", "C"] as const, WT = [185, 205, 225, 245, 270];
const roster = (tag: string): PPlayer[] => [0, 1].flatMap((b) => POS.map((p, k) => { const v = 84 - b * 6, a = v + ((k * 7 + b * 3) % 9) - 3; return { id: `${tag}${b}${p}`, n: `P ${["Holloway", "Banks", "Reyes", "Whitlock", "Diallo", "Stone", "Vance", "Okoro", "Price", "Lund"][k + b * 5]}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, wt: WT[k]!, a: { ins: v, mid: v, tp: v, ft: v, hnd: v - k * 3, pas: v, orb: v, drb: v, idf: v - 8, pdf: v - 8, stl: v - 10, blk: v - 10, ath: a, iq: v }, td: { us: 50, t3: 45, rim: 60, fd: 40 } }; }));
const make = () => new HoopSim({ seed: num("seed", 3), off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: 3, human: [false, false] });
const hits: { n: number; e: number }[] = [];
{ const s = make(); for (let i = 0; s.phase !== "final" && hits.length <= Math.max(...ks); s.step()) for (; i < s.events.length; i++) { const e = s.events[i]! as any; if (e.k === kind && (!q.get("shot") || e.kind === q.get("shot"))) hits.push({ n: e.n, e: e.k === "block" || e.k === "steal" || e.k === "foul" ? e.by : e.e }); } }
const rows = ks.map((k) => hits[k]!).filter(Boolean);
await Promise.all([loadAthletes("nba"), arcadeReady()]);
const cv = document.getElementById("c") as HTMLCanvasElement;
const A = { c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, B = { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" };
const court = new Court3D(cv, A, B); court.resize(W, H);
const c3 = court as any, cam = new THREE.PerspectiveCamera(24, W / H, 0.1, 300), s = make();
const out = document.createElement("canvas"); out.width = cols * W; out.height = rows.length * H; const g = out.getContext("2d")!;
let seen = 0, f = 0; const log: string[] = [];
const save = async (name: string, c: HTMLCanvasElement) => fetch(`/shot?name=${name}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((x) => ok(x!))) });
const end = rows[rows.length - 1]!.n + to + 1, look = new THREE.Vector3();
while (s.n <= end) {
  s.step(); const fresh = s.events.slice(seen); seen = s.events.length; court.events(s, fresh);
  const r = rows.findIndex((x) => s.n >= x.n + from - 60 && s.n <= x.n + to); if (r < 0) continue;
  court.frame(s, [A, B], 1 / 60, 0, false);
  const x = rows[r]!, at = s.n - x.n, step = (to - from) / (cols - 1), col = Math.round((at - from) / step), who = q.has("who") ? num("who", 0) : x.e, rig = c3.rigs[who];
  const now = at >= from && col >= 0 && col < cols && Math.round(from + col * step) === at, film = q.get("film") && at >= from && at % 2 === 0;
  if (!now && !film) continue;
  const p0 = rig.root.position, a = q.has("turn") ? num("turn", 0) + rig.yaw : p0.z < 47 ? 2.25 : Math.PI - 2.25, p = rig.root.position, D = num("d", 17); look.set(p.x, 3.3 + p.y * 0.75, p.z);
  cam.position.set(p.x + Math.sin(a) * D, look.y + 2.2, p.z + Math.cos(a) * D); cam.lookAt(look);
  c3.rigs.forEach((o: any) => { const v = o.root.position, t = ((v.x - p.x) * Math.sin(a) + (v.z - p.z) * Math.cos(a)); o.root.visible = o === rig || (!q.has("body") && !(t > 0.5 && Math.abs((v.x - p.x) * Math.cos(a) - (v.z - p.z) * Math.sin(a)) < 4.5)); });
  c3.renderer.render(c3.scene, cam);
  if (now) { g.drawImage(cv, col * W, r * H, W, H); g.fillStyle = "#fff"; g.font = "11px system-ui"; g.fillText(`${at} ${rig.ath.playing ?? "-"} ${rig.bit?.k ?? ""} ${Math.hypot(s.ents[who]!.vx, s.ents[who]!.vy).toFixed(0)}`, col * W + 4, r * H + 12); }
  if (film) await save(`film/${q.get("film")}/${String(f++).padStart(4, "0")}`, cv);
}
await save(`work/${q.get("name") ?? "follow"}`, out); document.title = "done " + log.join(" ");
