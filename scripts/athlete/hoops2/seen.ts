// Which of the catalogue's moves really turn up: whole games, computer against computer, nothing drawn. hoops2/seen.html?seeds=3,4&s=150
// Says how often each move of packs passes, defense, offball, cheer, dribble and handle was shown, which never were, when two men celebrated together
// (seed : step, for phone.html), and whether two teammates near each other ever stood alike.
import { arcadeReady, Court3D } from "@/components/rebuild/nba/gameday/court3d";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { HoopSim, type PPlayer } from "@/lib/rebuild/nba/play/sim";
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
localStorage.setItem("bb-arcade", "1");
await Promise.all([loadAthletes("nba"), arcadeReady(), loadHero(1), loadHero(2), ...(Object.keys(PACKS) as (keyof typeof PACKS)[]).filter((p) => p.startsWith("nba-")).map((p) => want(p))]);
// (The same teams as phone.html, so a step found here is the same picture there.)
const POS = ["PG", "SG", "SF", "PF", "C"] as const, WT = [185, 205, 225, 245, 270];
const roster = (tag: string): PPlayer[] => [0, 1].flatMap((b) => POS.map((p, k) => { const v = 84 - b * 6, a = v + ((k * 7 + b * 3) % 9) - 3; return { id: `${tag}${b}${p}`, n: `P ${["Holloway", "Banks", "Reyes", "Whitlock", "Diallo", "Stone", "Vance", "Okoro", "Price", "Lund"][k + b * 5]}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, wt: WT[k]!, a: { ins: v, mid: v, tp: v, ft: v, hnd: v - k * 3, pas: v, orb: v, drb: v, idf: v - 8, pdf: v - 8, stl: v - 10, blk: v - 10, ath: a, iq: v }, td: { us: 50, t3: 50, rim: 60, fd: 40 } }; }));
const A = { c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, B = { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" };
const n: Record<string, number> = {}, duos: string[] = [], big: string[] = []; const trail: { to: number; i: number; t: string; last: string }[] = []; let alike = 0, twice = 0;
for (const seed of (q.get("seeds") ?? "3,4").split(",").map(Number)) {
  const court = new Court3D(document.createElement("canvas"), A, B) as any; court.resize(320, 180);
  const s = new HoopSim({ seed, off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: 3, human: [false, false] }) as any;
  const was: string[] = [], stood: string[] = [], last: Record<string, string>[] = []; let seen = 0;
  for (let f = 0; f < num("s", 150) * 60 && s.phase !== "final"; f++) {
    s.step(); const fresh = s.events.slice(seen); seen = s.events.length; court.events(s, fresh); for (const e of fresh) if (e.k === "make" && e.kind !== "ft") trail.push({ to: s.n + 230, i: e.e, t: `${seed}:${e.n}:${e.e} ${e.kind} ${e.pts}${court.duo.wanted ? " (two)" : ""}:`, last: "" });
    for (const t of trail) if (s.n < t.to) { const r = court.rigs[t.i], x = `${r.ath.playing ?? "-"}/${r.bit?.k ?? ""}${r.bit?.went ? "!" : ""}/${s.phase}${r.pace > 7 ? "/runs" : ""}`; if (x !== t.last) t.t += ` +${s.n - (t.to - 230)} ${x}`; t.last = x; } court.frame(s, [A, B], 1 / 60, 0, false);
    court.rigs.forEach((r: any, i: number) => {
      const on = r.ath.playing ?? "", st = r.ath.strides?.stood ?? "";
      if (on && on !== was[i]) { n[on] = (n[on] ?? 0) + 1; const k = on[0]; if (/^[egrxsp]/.test(on)) { const l = (last[i] ??= {}); if (l[k] === on) twice++; l[k] = on; } if (/^e_(five|low|fore|fists|shake|bump)$/.test(on)) duos.push(`${seed}:${s.n}:${i} ${on}`); else if (/^e_/.test(on) && !/down|sad|what|shrug|argh/.test(on)) big.push(`${seed}:${s.n}:${i} ${on}`); }
      if (st && st !== stood[i]) n[st] = (n[st] ?? 0) + 1;
      const sl = r.stood?.slide; if (sl && r.ath.strides?.low > 0.8 && r.pace > 4 && Math.abs(r.ath.strides.vl) > 0.8) n[sl] = (n[sl] ?? 0) + 1 / 60;
      was[i] = on; stood[i] = st;
    });
    if (f % 30 === 0) for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) if (s.ents[i].team === s.ents[j].team && stood[i] && stood[i] === stood[j] && !was[i] && !was[j] && court.rigs[i].pace < 1 && court.rigs[j].pace < 1 && s.ball.holder !== i && s.ball.holder !== j && court.rigs[i].root.position.distanceTo(court.rigs[j].root.position) < 15) alike++;
  }
}
const mine = ["nba-passes", "nba-defense", "nba-offball", "nba-cheer", "nba-dribble", "nba-handle"].flatMap((p) => Object.keys(PACKS[p as keyof typeof PACKS].like));
(window as any).seen = { shown: Object.fromEntries(mine.filter((m) => n[m]).map((m) => [m, n[m]])), never: mine.filter((m) => !n[m]), duos, big: big.filter((x) => !/clap|point/.test(x)).slice(0, 40), alike, twice, after: trail.map((t) => t.t) };
document.body.append(Object.assign(document.createElement("pre"), { textContent: JSON.stringify((window as any).seen, null, 1) + "\nSEEN DONE" }));
