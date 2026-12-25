// A real game, computer against computer, on the real court: the first ten dunks (or layups) in it, side by side.
// game.html?kind=dunk&seed=3&to=play-dunks saves 30 frames a second to BB Players/animations/source/shots/film/<to>/.
// &cam=game uses the game's own camera; &first=5 starts at the sixth. Says how long a frame takes to work out (no drawing).
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { CT } from "@/lib/rebuild/nba/play/court";
import { HoopSim, type PPlayer } from "@/lib/rebuild/nba/play/sim";
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const kind = q.get("kind") ?? "dunk", N = num("n", 10), X = num("x", 5), W = num("w", 300), H = num("h", 330);
const POS = ["PG", "SG", "SF", "PF", "C"] as const, WT = [185, 205, 225, 245, 270];
const roster = (tag: string): PPlayer[] => [0, 1].flatMap((b) => POS.map((p, k) => { const v = 84 - b * 6, a = v + ((k * 7 + b * 3) % 9) - 3; return { id: `${tag}${b}${p}`, n: `${["Marcus", "Dre", "Theo", "Cal", "Omar"][k]} ${["Holloway", "Banks", "Reyes", "Whitlock", "Diallo", "Stone", "Vance", "Okoro", "Price", "Lund"][k + b * 5]}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, wt: WT[k]!, a: { ins: v, mid: v, tp: v - 10, ft: v, hnd: v - k * 3, pas: v, orb: v, drb: v, idf: v - 8, pdf: v - 8, stl: v - 10, blk: v - 10, ath: a, iq: v }, td: { us: 50, t3: 20, rim: 90, fd: 50 } }; }));
const make = () => new HoopSim({ seed: num("seed", 3), off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: num("q", 4), human: [false, false] });
const at: number[] = [];
{ const s = make(); for (let i = 0; s.phase !== "final" && at.length < N + num("first", 0); s.step()) for (; i < s.events.length; i++) { const e = s.events[i]!; if (e.k === "gather" && e.kind === kind) at.push(e.n); } }
at.splice(0, num("first", 0));
await Promise.all([loadAthletes("nba"), arcadeReady()]);
const cv = document.getElementById("c") as HTMLCanvasElement;
const court = new Court3D(cv, { c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" });
court.resize(W, H);
const c3 = court as any, cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 300), s = make();
const film: ImageBitmap[][] = at.map(() => []), names: string[] = [];
let seen = 0, ms = 0, frames = 0;
const PRE = 26, POST = num("post", 82);
while (s.n < at[at.length - 1]! + POST + 2 && s.phase !== "final") {
  s.step();
  const fresh = s.events.slice(seen); seen = s.events.length;
  court.events(s, fresh);
  for (const e of fresh) if (e.k === "gather" && at.includes(e.n)) names[at.indexOf(e.n)] = c3.rigs[e.e]?.finish?.id ?? "?";
  const w = at.findIndex((n) => s.n >= n - 90 && s.n <= n + POST);
  if (w < 0) continue;
  const n = at[w]!, shows = s.n >= n - PRE && (s.n - n) % 2 === 0;
  const t = performance.now();
  court.frame(s, [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" }], 1 / 60, s.handler()?.i ?? 0, shows && q.get("cam") === "game");
  if (!shows) { ms += performance.now() - t; frames++; }
  if (!shows) continue;
  if (q.get("cam") !== "game") {
    const z = c3.ctx.rim.z, d = z < CT.half ? 1 : -1;
    cam.position.set(25 * d, 13, z + d * 3); cam.lookAt(0, 6.4, z + d * 1.6); c3.renderer.render(c3.scene, cam);
  }
  film[w]!.push(await createImageBitmap(cv));
}
const out = document.createElement("canvas"); out.width = X * W; out.height = Math.ceil(film.length / X) * H; const g = out.getContext("2d")!;
const L = Math.max(...film.map((f) => f.length));
const save = async (name: string) => fetch(`/shot?name=${name}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
for (let i = 0; i < L; i++) { film.forEach((f, k) => { const b = f[Math.min(i, f.length - 1)]; if (b) g.drawImage(b, (k % X) * W, Math.floor(k / X) * H, W, H); }); if (q.get("to")) await save(`film/${q.get("to")}/${String(i).padStart(4, "0")}`); }
if (q.get("sheet")) { const K = 9; out.width = K * W; out.height = film.length * H; film.forEach((f, k) => { for (let i = 0; i < K; i++) { const b = f[Math.min(f.length - 1, 11 + Math.round(i * num("gap", 3)))]; if (b) g.drawImage(b, i * W, k * H); } }); await save(`work/${q.get("sheet")}`); }
document.title = `done ${names.join(" ")} | ${(ms / frames).toFixed(2)} ms a frame`;
