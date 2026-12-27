// Every fall from the phone's own camera and at its own size: falls.html?arcade=1&only=bk_,x_trip&big=1&save=x. One row a fall, eight moments; the game
// stands still but for him, who slides as the game slides him. &crop=100. &t=5 seconds into the game.
import * as THREE from "three";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { CT } from "@/lib/rebuild/nba/play/court";
import { HoopSim, type PPlayer } from "@/lib/rebuild/nba/play/sim";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const W = num("w", 200), H = num("h", 200), N = num("n", 8), GAP = num("gap", 6), EACH = num("each", 2), PW = 844, PH = 390, BIG = num("big", 2);
const POS = ["PG", "SG", "SF", "PF", "C"] as const, WT = [185, 205, 225, 245, 270];
const roster = (tag: string): PPlayer[] => [0, 1].flatMap((b) => POS.map((p, k) => { const v = 84 - b * 6, a = v + ((k * 7 + b * 3) % 9) - 3; return { id: `${tag}${b}${p}`, n: `${["Marcus", "Dre", "Theo", "Cal", "Omar"][k]} ${["Holloway", "Banks", "Reyes", "Whitlock", "Diallo", "Stone", "Vance", "Okoro", "Price", "Lund"][k + b * 5]}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, wt: WT[k]!, a: { ins: v, mid: v, tp: v - 10, ft: v, hnd: v - k * 3, pas: v, orb: v, drb: v, idf: v - 8, pdf: v - 8, stl: v - 10, blk: v - 10, ath: a, iq: v }, td: { us: 50, t3: 20, rim: 90, fd: 50 } }; }));
const { loadHero } = await import("@/components/rebuild/athlete/hero");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2)]);
const { want } = await import("@/components/rebuild/athlete/packs");
await Promise.all(["falls", "falls2", "runs", "defense", "reads", "offball", "cheer", "dunks", "layups", "jumpers", "passes", "dribble", "handle"].map((p) => want(`nba-${p}` as never)));
const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" }] as const;
const cv = document.getElementById("c") as HTMLCanvasElement, court = new Court3D(cv, kits[0], kits[1]);
court.resize(PW * BIG, PH * BIG);
const c3 = court as any;
const s = new HoopSim({ seed: num("seed", 3), off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: num("q", 4), human: [false, false], arcade: {} } as never);

const { infoOf } = await import("@/components/rebuild/athlete/athlete");
const { packNames } = await import("@/components/rebuild/athlete/packs");
while (s.n < num("t", 5) * 60 || !s.handler()) s.step();
court.events(s, []);
for (let i = 0; i < 40; i++) court.frame(s, kits as never, 1 / 60, s.handler()?.i ?? 0, false);
const ids = [...(q.get("only") ?? "x_trip,x_spill,x_plant,x_slip,bk_,pf_").split(",")].flatMap((p) => (p.endsWith("_") ? [...packNames("nba-falls"), ...packNames("nba-falls2")].map(([id]) => id).filter((id) => id.startsWith(p)) : [p]));
const e = s.ents[s.handler()!.man]!, r = c3.rigs[e.i], T0: Record<string, number> = { x: 74, bk: 84, pf: 80 };
const C = num("crop", 100) * BIG, K = 8, out = document.createElement("canvas"); out.width = (K * C + 70) * 2; out.height = Math.ceil(ids.length / 2) * C;
const g = out.getContext("2d")!; g.fillStyle = "#111"; g.fillRect(0, 0, out.width, out.height); g.font = "11px sans-serif"; g.fillStyle = "#fff";
const at0 = [e.x, e.y], h = s.handler()!;
for (const [k, id] of ids.entries()) {
  [e.x, e.y] = at0 as [number, number];
  const m = infoOf(id as never), n = m.n, short = n < 25, T = short ? n * 2 : T0[id.split("_")[0]!]!;
  // (To his own right, or for a poster straight back from the man with the ball.)
  const back = id.startsWith("pf"), ax = back ? e.x - h.x : -(e.y - h.y), ay = back ? e.y - h.y : e.x - h.x, l = Math.hypot(ax, ay) || 1;
  if (back) e.x += 5;
  let v = back ? 10 : 16;
  r.fell = { id, k: 0, T, marks: m.marks, n, mirror: false };
  for (let f = 0; f < T; f++) {
    e.stun = 5; e.x += (ax / l) * v / 60; e.y += (ay / l) * v / 60; v *= 0.94;
    const snap = Array.from({ length: K }, (_, j) => Math.round(((j + 0.6) / K) * (T - 2))).indexOf(f);
    court.frame(s, kits as never, 1 / 60, h.i, snap >= 0);
    if (snap < 0) continue;
    const p = new THREE.Vector3().copy(r.root.position).setY(2.4).project(c3.cam);
    const b = await createImageBitmap(cv, Math.round((p.x + 1) / 2 * PW * BIG - C / 2), Math.round((1 - p.y) / 2 * PH * BIG - C / 2), C, C);
    g.drawImage(b, (k % 2) * (K * C + 70) + 70 + snap * C, Math.floor(k / 2) * C);
  }
  e.stun = 0; r.fell = null; r.ath.stop();
  for (let f = 0; f < 20; f++) court.frame(s, kits as never, 1 / 60, h.i, false);
  g.fillText(id, (k % 2) * (K * C + 70) + 6, Math.floor(k / 2) * C + 14);
}
await fetch(`/shot?name=work/${q.get("save") ?? "falls"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
document.title = "done";
