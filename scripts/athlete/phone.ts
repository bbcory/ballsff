// The real game as a phone shows it: the game's own camera at 844x390 (or &port=1, 390x844), computer against computer.
// phone.html?from=300&gap=6&n=8&to=name lays out n pictures (2 across) and saves work/<to>. &film=<name>&len=600 saves 30 a second.
// &who=3&crop=170&n=24&gap=3 cuts one man out of that (0-4 home, 5-9 away, -1 whoever has the ball, -2 his man, him = whoever &ev is about) at three times the size.
// &big=3 draws it three times as fine, to look closely. &new=0 leaves the modelled players out.
// &rules=1 plays by the arcade rules, as the real screens do. &ev=make|gather|move&k=2 starts at the k-th of those. &arcade=1 the arcade moves (0 turns them off again).
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { Vector3 } from "three";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { Finishes } from "@/components/rebuild/nba/gameday/finishes";
import { HoopSim, type PPlayer } from "@/lib/rebuild/nba/play/sim";
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const port = q.has("port"), big = num("big", 1), W = (port ? 390 : 844) * big, H = (port ? 844 : 390) * big, n = num("n", 8), gap = num("gap", 6), across = num("x", port ? 4 : 2);
const POS = ["PG", "SG", "SF", "PF", "C"] as const, WT = [185, 205, 225, 245, 270];
const roster = (tag: string): PPlayer[] => [0, 1].flatMap((b) => POS.map((p, k) => { const v = 84 - b * 6, a = v + ((k * 7 + b * 3) % 9) - 3; return { id: `${tag}${b}${p}`, n: `P ${["Holloway", "Banks", "Reyes", "Whitlock", "Diallo", "Stone", "Vance", "Okoro", "Price", "Lund"][k + b * 5]}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, wt: WT[k]!, a: { ins: v, mid: v, tp: v, ft: v, hnd: v - k * 3, pas: v, orb: v, drb: v, idf: v - 8, pdf: v - 8, stl: v - 10, blk: v - 10, ath: a, iq: v }, td: { us: 50, t3: 50, rim: 60, fd: 40 } }; }));
const make = () => new HoopSim({ seed: num("seed", 3), off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: 3, human: [false, false], ...(q.get("rules") === "1" ? { arcade: {} } : {}) });
let from = num("from", 200), him = 0;
if (q.has("ev")) { const s = make(); let i = 0, k = num("k", 0); for (; s.phase !== "final" && k >= 0; s.step()) for (; i < s.events.length; i++) { const e = s.events[i]! as any; if (e.k === q.get("ev") && (!q.get("kind") || e.kind === q.get("kind") || e.move === q.get("kind")) && k-- === 0) { from = e.n + num("from", -20); him = e.by ?? e.e ?? 0; break; } } }
await Promise.all([arcadeReady(), loadAthletes("nba"), ...(q.get("new") === "0" ? [] : [loadHero(1), loadHero(2)])]);
// (The catalogue from the start, not five seconds in; &packs=0 leaves it out.)
if (q.get("packs") !== "0") await Promise.all((Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p)));
const cv = document.getElementById("c") as HTMLCanvasElement;
const A = { c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, B = { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" };
const court = new Court3D(cv, A, B); court.resize(W, H);
const s = make(), out = document.createElement("canvas"); const CR = num("crop", 0) * big, cols = CR ? num("x", 8) : across, cell = big > 1 ? CR : CR * 1.5; out.width = CR ? cols * cell : across * W; out.height = CR ? Math.ceil(n / cols) * cell : Math.ceil(n / across) * H; const g = out.getContext("2d")!;
const save = async (name: string, c: HTMLCanvasElement) => fetch(`/shot?name=${name}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((x) => ok(x!))) });
// (&finish=d_clutch: every one of that kind is that one. &st=two: as the sim's style asks. The ball's distance from each palm, in inches, goes in window.gaps.)
if (q.has("finish")) { const id = q.get("finish")!, see = Finishes.prototype.see; Finishes.prototype.see = function (...a) { const r = see.apply(this, a); return r && r.id[0] === id[0] ? { ...r, id: id as never, both: q.has("both") } : r; }; }
const gaps: string[] = ((globalThis as any).gaps = []);
let seen = 0, f = 0, k = 0; const len = q.has("film") ? num("len", 600) : gap * (n - 1);
while (s.n <= from + len && s.phase !== "final") {
  s.step(); const fresh = s.events.slice(seen); seen = s.events.length;
  // (&foot=hop|spin: the computer only ever does the Euro step; only a thumb asks for the others. They take as long.)
  if (q.has("foot")) for (const e of fresh as any[]) { const sh = e.k === "gather" ? (s.ents[e.e] as any).shot : null; if (sh?.foot) sh.foot = q.get("foot"); }
  // (Which finishes were chosen, for whoever looks in from outside.)
  for (const e of fresh as any[]) if (e.k === "gather") ((globalThis as any).chosen ??= []).push([e.n, e.kind, (s.ents[e.e] as any).shot?.foot, e.e]); court.events(s, fresh);
  if (s.n < from - 120) continue;
  const at = s.n - from, pic = at >= 0 && at % gap === 0 && k < n, film = q.has("film") && at >= 0 && at % 2 === 0;
  court.frame(s, [A, B], 1 / 60, s.handler()?.i ?? 0, pic || film);
  if (pic && CR) {
    const w = q.get("who") === "him" ? him : num("who", -1), h = s.handler(), e = w >= 0 ? w : w === -1 || !h ? (h?.i ?? 0) : s.ents.filter((x) => x.team !== h.team).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y))[0]!.i;
    const rig = (court as any).rigs[e], p = rig.root.getWorldPosition(new Vector3()); { const V = new Vector3(), b = (court as any).ball.position; gaps.push(`${rig.ath.playing} f${Math.round(rig.shotF)} ${[0, 1].map((h) => (rig.ath.palm(h, V).distanceTo(b) * 12 - 4.7).toFixed(0)).join("/")}`); }
    p.y += 3.3; p.project((court as any).cam);
    g.drawImage(cv, ((p.x + 1) / 2) * cv.width - (CR / 2) * (cv.width / W), ((1 - p.y) / 2) * cv.height - (CR / 2) * (cv.width / W), CR * (cv.width / W), CR * (cv.width / W), (k % cols) * cell, Math.floor(k / cols) * cell, cell, cell); k++;
  } else if (pic) { g.drawImage(cv, (k % across) * W, Math.floor(k / across) * H, W, H); k++; }
  if (film) await save(`film/${q.get("film")}/${String(f++).padStart(4, "0")}`, cv);
}
await save(`work/${q.get("to") ?? "phone"}`, out); document.title = "done";
