// The game that never stops, and the ways men run in it: every time somebody starts one of them (runs.ts), eight pictures of him.
// &re=^(bk|pf) only those (the falls are in here too).
// flow.html?s=60&seed=3&each=2&gap=6&save=x : `each` of every kind, one row each. Then the counts in window.runs. Cut out of what the phone shows, &big=2 times as fine.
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
await Promise.all(["lobs", "falls", "runs", "defense", "reads", "offball", "cheer", "dunks", "layups", "jumpers", "passes", "dribble", "handle"].map((p) => want(`nba-${p}` as never)));
const kits = [{ c: "#8a1538", c2: "#f4f4f2", ab: "MOR", city: "Morrow", name: "Rams" }, { c: "#1d4f91", c2: "#f4f4f2", ab: "BAY", city: "Bay", name: "Pilots" }] as const;
const cv = document.getElementById("c") as HTMLCanvasElement, court = new Court3D(cv, kits[0], kits[1]);
court.resize(PW * BIG, PH * BIG);
const c3 = court as any;
// &lays=1: the lay-ups the game picks by itself, one row for each kind. The first team finishes at 92, the other at 48; every one he does -> window.lays.
const lays = q.has("lays"), laid: Record<string, number>[] = [{}, {}];
const team = (tag: string, v: number) => (lays ? roster(tag).map((p) => ({ ...p, a: { ...p.a, ins: v, hnd: v } })) : roster(tag));
const game = (seed: number) => new HoopSim({ seed, off: [], teams: [team("h", 92), team("a", 48)], mode: "game", quarter: num("q", 4), human: [false, false], arcade: { flow: true, plays: true, stunts: true } } as never);
// &find=20: looks through that many games without drawing them for somebody put on the floor -> window.found (seed, second, how).
if (q.has("find")) {
  const found: string[] = [];
  // (&lays=1&find=20: where the game picks each lay-up, and how often each team does it -> window.lays. Then &seed=&at=second films only that.)
  const { Finishes } = await import("@/components/rebuild/nba/gameday/finishes");
  for (let seed = num("seed", 1); seed < num("seed", 1) + num("find", 20); seed++) {
    const g = game(seed);
    const fin = new Finishes();
    let saw = 0;
    while (g.n < num("s", 300) * 60 && g.phase !== "final") {
      g.step();
      if (!lays) continue;
      for (const e of g.events.slice(saw)) {
        const f = fin.see(e, g.ents, () => true, true), by = f && laid[g.ents[(e as { e: number }).e]!.pl.a.ins > 70 ? 0 : 1]!;
        if (f && by && f.id.startsWith("l_")) (by[f.id] = (by[f.id] ?? 0) + 1), found.push(`${seed}:${Math.round(e.n / 60)}:${f.id}`);
      }
      saw = g.events.length;
    }
    if (lays) { await new Promise((ok) => setTimeout(ok)); continue; }
    for (const e of g.events as { k: string; n: number; how?: string }[]) if (e.k === "glass" || e.k === "lob" || e.k === "charge" || (e.k === "down" && e.how !== "stumble")) found.push(`${seed}:${Math.round(e.n / 60)}:${e.k === "down" ? "" : e.k}${e.how ?? ""}`);
    await new Promise((ok) => setTimeout(ok));
  }
  (window as any).found = found;
  (window as any).lays = laid;
  document.title = "done";
  throw new Error("only looking");
}
// &charge=1: a charge, set up (nobody ever runs one over by himself): the first seed from &seed on that ends in one. A man goes up from 14 ft, another
// stands in his way, everybody else is off to the sides. With &pair=charge, films both from &pre=24 steps before they meet.
const staged = q.has("charge");
const setUp = (g: HoopSim) => {
  const h = g.ents[g.ball.holder]! as any, d = g.ents[h.man]! as any;
  h.pl = { ...h.pl, ht: Math.max(h.pl.ht, 79), a: { ...h.pl.a, ins: 92, ath: 94 } };
  for (const e of g.ents) if (e !== h && e !== d) [e.x, e.y] = [e.side ? 3 : 47, 50 + e.i];
  [h.x, h.y, h.vx, h.vy] = [CT.rimX, 14, 0, -16];
  (g as any).stick(0, 0, -1);
  (g as any).shootDown(0);
  let done = false;
  return () => { done ||= g.events.some((e: any) => e.k === "charge" || e.k === "make"); if (!done) [d.x, d.y, d.vx, d.vy, d.still] = [CT.rimX, 8.5, 0, 0, 60]; };
};
const mine = (seed: number) => new HoopSim({ seed, off: [], teams: [roster("h"), roster("a")], mode: "game", quarter: 3, human: [true, false], arcade: { flow: true, plays: true, stunts: true } } as never);
let chosen = num("seed", 3);
if (staged) for (let k = 0; k < 80; k++, chosen++) { const g = mine(chosen), stand = setUp(g); for (let i = 0; i < 90; i++) { stand(); g.step(); } if (g.events.some((e: any) => e.k === "charge")) break; }
const s = staged ? mine(chosen) : game(chosen), stand = staged ? setUp(s) : null;
const pin: Record<number, [number, number]> = {};
// &pair=flat|sat|spun|carried: looks ahead for those, and films both men from &pre=24 steps before he goes down.
const pairs: { n: number; e: number; by: number; how: string }[] = [];
if (q.has("pair")) {
  const g = staged ? mine(chosen) : game(chosen), stand = staged ? setUp(g) : null;
  while (g.n < num("s", 60) * 60 && g.phase !== "final") { stand?.(); g.step(); }
  for (const e of g.events as unknown as { k: string; n: number; e: number; by: number; how: string }[]) {
    // (&pair=glass, or lob-slam, lob-lay, lob-blown, lob-tipped: one man, whoever takes it.)
    const how = e.k === "down" ? String(e.how) : e.k === "glass" ? "glass" : e.k === "lob" ? `lob-${e.how}` : e.k === "charge" ? "charge" : "";
    if (how && new RegExp(`^(${q.get("pair")!})$`).test(how)) pairs.push({ n: e.n, e: e.e, by: e.k === "down" || e.k === "charge" ? e.by : e.e, how });
  }
}
interface Row { by?: number; k: string; i: number; f0: number; shots: ImageBitmap[]; say: string; on?: string[] }
const made: { f: number; i: number; kind: string; bit: string; fast: number; did: string }[] = [], ends: Record<string, number> = {}, rows: Row[] = [], count: Record<string, number> = {}, secs: Record<string, number> = {}, was: string[] = [];
let seen = 0;
for (let f = 0; f < num("s", 60) * 60 && s.phase !== "final"; f++) {
  stand?.();
  s.step();
  // (&hold=1: the man who did it stays where he is for a moment, as a person might. Only the first of them is the real game after that.)
  if (q.has("hold")) for (const p of pairs) if (s.n >= p.n && s.n < p.n + 45) { const e = s.ents[p.by]!; [e.x, e.y] = pin[p.n] ??= [e.x, e.y]; e.vx = e.vy = 0; }
  const fresh = s.events.slice(seen); seen = s.events.length;
  court.events(s, fresh);
  for (const ev of fresh) if (ev.k === "make") made.push({ f, i: ev.e, kind: ev.kind, bit: c3.rigs[ev.e].bit?.k ?? "none", fast: -1, did: "" });
  for (const m of made) if (f - m.f < 130) { const r = c3.rigs[m.i], on: string = r.ath?.playing ?? ""; if (m.fast < 0 && f - m.f > 5 && r.going > 7) m.fast = f - m.f; if (/^er?_/.test(on) && !m.did.includes(on)) m.did += `${on}@${f - m.f} `; }
  for (const p of pairs) if (s.n === p.n - num("pre", 24)) rows.push({ k: "pair", i: p.e, by: p.by, f0: f, shots: [], say: `${p.how} at ${(p.n / 60).toFixed(1)}s: man ${p.by} over man ${p.e}` });
  if (q.has("at") && f > 5 && !q.get("at")!.split(",").some((t) => Math.abs(s.n / 60 - Number(t) - 0.5) < 3.5)) continue;
  const due = rows.filter((r) => r.shots.length < N && (f - r.f0) % GAP === 0);
  court.frame(s, kits as never, 1 / 60, s.handler()?.i ?? 0, due.length > 0);
  for (const r of due) {
    (r.on ??= []).push(`${c3.rigs[r.i].ath?.playing ?? "-"}${r.by !== undefined && r.by !== r.i ? ` / ${c3.rigs[r.by].ath?.playing ?? "-"} ${Math.hypot(s.ents[r.i]!.x - s.ents[r.by]!.x, s.ents[r.i]!.y - s.ents[r.by]!.y).toFixed(1)}ft` : ` ${s.ball.state} ${s.ball.z.toFixed(1)}`}`);
    // (Cut out of what the phone shows, round him.)
    const v = new THREE.Vector3().copy(c3.rigs[r.i].root.position).setY(lays ? 5 : 3.3).lerp(new THREE.Vector3().copy(c3.rigs[r.by ?? r.i].root.position).setY(4.5), r.by === undefined ? 0 : 0.5).project(c3.cam);
    r.shots.push(await createImageBitmap(cv, Math.round((v.x + 1) / 2 * PW * BIG - W / 2), Math.round((1 - v.y) / 2 * PH * BIG - H / 2), W, H));
  }
  s.ents.forEach((e, i) => {
    const r = c3.rigs[i], on: string = r.ath?.playing ?? "", k: string = lays ? (/^l_/.test(on) ? on : "") : r.fell ? r.fell.own : on.startsWith("er_") ? on : r.why?.why ?? "";
    if (k) secs[k] = (secs[k] ?? 0) + 1 / 60;
    if (k && k !== was[i] && !pairs.length) {
      if (lays) { const by = laid[e.pl.a.ins > 70 ? 0 : 1]!; by[k] = (by[k] ?? 0) + 1; }
      count[k] = (count[k] ?? 0) + 1;
      if (f > num("from", 5) * 60 && new RegExp(q.get("re") ?? ".").test(k) && rows.filter((x) => x.k === k).length < EACH) rows.push({ k, i, f0: f, shots: [], say: `${k} ${(f / 60).toFixed(1)}s man ${i} ${r.going.toFixed(0)} ft/s ${r.fell ? (fresh.filter((v) => v.k === "down").map((v: any) => `${v.how} by ${v.by} ${c3.rigs[v.by].now?.id ?? ""}`)[0] ?? "") : ""}` });
    }
    if (was[i] && !k) { const b = r.toLocal(c3.ctx.ball, new THREE.Vector3()); const why = r.going < 10.5 ? "slow" : e.shot || e.jump > 0 || e.stun > 0 ? "busy" : Math.abs(Math.atan2(b.x, b.z)) < 0.6 ? "faces it" : s.ball.holder === i ? "has it" : c3.ctx.dead ? "dead" : s.ball.state !== "held" ? s.ball.state : "other"; ends[why] = (ends[why] ?? 0) + 1; }
    was[i] = k;
  });
}
const out = document.createElement("canvas"); out.width = N * W; out.height = rows.length * H; const g = out.getContext("2d")!; g.font = "14px sans-serif"; g.fillStyle = "#fff";
rows.forEach((r, k) => { r.shots.forEach((b, i) => g.drawImage(b, i * W, k * H)); g.fillText(r.say, 6, k * H + 16); if (pairs.length) r.on?.forEach((t, i) => g.fillText(t, i * W + 4, (k + 1) * H - 6)); });
if (q.get("save")) await fetch(`/shot?name=work/${q.get("save")}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
(window as any).chosen = chosen;
(window as any).lays = laid;
(window as any).made = made.map((m) => `${(m.f / 60).toFixed(0)}s ${m.kind} ${m.bit} fast@${m.fast} ${m.did}`);
(window as any).runs = { ends, count, secs: Object.fromEntries(Object.entries(secs).map(([k, v]) => [k, +v.toFixed(1)])) };
document.title = "done";
