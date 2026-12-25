// A real game drawn step by step and saved as pictures (frames go to FILM_DIR): /film.html?seed=3&from=40&s=30&every=6&flow=1
// Without `from` it finds the first stretch with two baskets and two defensive rebounds in it.
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { makeRng } from "@/lib/games/rng";
import { WholeThumb } from "@/lib/rebuild/nba/play/bot";
import { HoopSim, toPlayer } from "@/lib/rebuild/nba/play/sim";

const q = new URLSearchParams(location.search);
const num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
const pack = await (await fetch("/rebuild-data/nba.v1.json")).json();
const O = ["PG", "SG", "SF", "PF", "C"];
const ros = (t: number) => {
  const p = pack.players.filter((x: any) => x.t === t && x.r !== "tw" && !x.out).sort((a: any, b: any) => b.mpg - a.mpg);
  return [...p.slice(0, 5).sort((a: any, b: any) => O.indexOf(a.p) - O.indexOf(b.p) || a.ht - b.ht), ...p.slice(5, 10)].map(toPlayer);
};
const [H, A] = [num("home", 12), num("away", 7)];
const kit = (t: number) => ({ c: pack.teams[t].c, c2: pack.teams[t].c2, ab: pack.teams[t].ab, city: "Home", name: "Side" });
const kits: any = [kit(H), kit(A)];
const seed = num("seed", 3);
const game = () => {
  const sim = new HoopSim({ seed, off: [], teams: [ros(H), ros(A)] as any, mode: "game", quarter: 4, human: [true, false], ease: 0.3, arcade: q.get("flow") === "0" ? {} : { flow: true, plays: true, stunts: true } });
  const th = new WholeThumb(sim, 0, makeRng(seed + 1), "ordinary", "ordinary");
  return { sim, go: () => (th.press(), sim.step()) };
};
const secs = num("s", 30);
let from = num("from", -1);
// ?find=ankles (or flat, sat, spun, carried, chase, glass, dive, pin): the first of those, from two seconds before it. (Not a time from a bun run: a browser's sines differ in the last digit, and a long game drifts.)
const find = q.get("find");
if (find) {
  const { sim, go } = game();
  const hit = () => (sim.events as any[]).find((e) => e.how === find || e.k === find || (find === "chased" && e.k === "block" && e.chase));
  while (sim.phase !== "final" && !hit()) go();
  from = (hit()?.n ?? 300) / 60 - 2;
}
if (from < 0) {
  const { sim, go } = game();
  const at: { n: number; k: string }[] = [];
  while (sim.phase !== "final" && sim.n < 14000) go();
  for (const e of sim.events as any[]) if (e.k === "make") at.push({ n: e.n, k: "make" }); else if (e.k === "reb" && !e.off) at.push({ n: e.n, k: "reb" }); else if (e.k === "foul" || e.k === "period") at.push({ n: e.n, k: "stop" });
  for (let s = 5 * 60; s < 13000; s += 30) {
    const w = at.filter((x) => x.n >= s && x.n < s + (secs - 4) * 60);
    if (w.filter((x) => x.k === "make").length >= 2 && w.filter((x) => x.k === "reb").length >= 2 && !w.some((x) => x.k === "stop")) {
      from = s / 60 - 1;
      break;
    }
  }
}
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
const [w, h] = [num("w", 844), num("h", 390)];
const cv = document.createElement("canvas");
document.body.append(cv);
const court = new Court3D(cv, kits[0], kits[1]) as any;
court.resize(w, h);
const { sim, go } = game();
const pic = document.createElement("canvas");
[pic.width, pic.height] = [w, h];
const g = pic.getContext("2d")!;
let seen = 0;
let k = 0;
const every = num("every", 6);
const log: string[] = [];
const words: Record<string, string> = {};
const all: Blob[] = [];
// Some of them on one sheet: sheet(from, to, step, across, width) → 9000.jpg
(window as any).sheet = async (a: number, b: number, st: number, cols: number, cw: number, name = 9000) => {
  const l = all.slice(a, b).filter((_, i) => i % st === 0);
  const ch = Math.round((h / w) * cw);
  const c = Object.assign(document.createElement("canvas"), { width: cols * cw, height: Math.ceil(l.length / cols) * ch });
  const x = c.getContext("2d")!;
  for (const [i, m] of l.entries()) x.drawImage(await createImageBitmap(m), (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch);
  await fetch(`/save?f=${name}.jpg`, { method: "POST", body: await new Promise<Blob>((r) => c.toBlob((y) => r(y!), "image/jpeg", 0.85)) });
  return [l.length, c.width, c.height];
};
const film = async () => {
  while (sim.n < (from + secs) * 60 && sim.phase !== "final") {
    go();
    const fresh = sim.events.slice(seen);
    seen = sim.events.length;
    if (sim.n < (from - 3) * 60) continue;
    court.events(sim, fresh);
    court.frame(sim, kits, 1 / 60, sim.ctrl[sim.offTeam === 0 ? 0 : 1], sim.n % 3 === 0);
    for (const e of fresh as any[]) if (["make", "reb", "flip", "steal", "block", "pass", "catch", "miss", "foul", "down", "charge", "dive", "chase", "lob"].includes(e.k)) (log.push(`${(sim.n / 60 - from).toFixed(2)} ${e.k}${e.k === "flip" ? "" : ` ${sim.ents[e.e]?.pl.n ?? ""}`}`), (words["last"] = e.k));
    if (sim.n >= from * 60 && sim.n % every === 0) {
      court.frame(sim, kits, 0, sim.ctrl[sim.offTeam === 0 ? 0 : 1], true);
      g.drawImage(cv, 0, 0, w, h);
      g.fillStyle = "#000a";
      g.fillRect(0, 0, 330, 22);
      g.fillStyle = "#fff";
      g.font = "14px sans-serif";
      g.fillText(`${(sim.n / 60 - from).toFixed(1)}s  ${sim.phase}  ${sim.score[0]}-${sim.score[1]}  ${log.at(-1) ?? ""}`, 6, 16);
      const shot = await new Promise<Blob>((r) => pic.toBlob((b) => r(b!), "image/jpeg", 0.85));
      all.push(shot);
      await fetch(`/save?f=${String(k++).padStart(4, "0")}.jpg`, { method: "POST", body: shot });
    }
  }
  (window as any).filmed = { from, frames: k, log };
};
void film();
