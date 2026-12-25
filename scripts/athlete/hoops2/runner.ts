// The runner in real run downs under the arcade rules: which of his moves turn up, how far the ball is from his arm, and pictures.
// hoops2/runner.html?downs=60 counts. &show=cueCut,cuePower,spin6 films the first of each (n=10 pictures, every g=3 frames) to source/shots/hoops2/<to>.
// &open=1: only films him with none of his own men in the camera's way. &user=1: a person has the middle linebacker and does nothing, so the runner shows him what is coming. &string=1: every move is followed by a spin.
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); await new Promise(() => undefined); }
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const { loadAthletes } = await import("@/components/rebuild/athlete/athlete");
const { loadHero } = await import("@/components/rebuild/athlete/hero");
const { makeRng } = await import("@/lib/games/rng");
const { RUN_PLAYS } = await import("@/lib/rebuild/play/design");
const { autoDepth, lineupFrom } = await import("@/lib/rebuild/depth");
const { newSave, rosterOf } = await import("@/lib/rebuild/season");
const { cpuCarry, PlaySim } = await import("@/lib/rebuild/play/sim");
const { want } = await import("@/components/rebuild/athlete/packs");
const { PACKS } = await import("@/components/rebuild/athlete/packs/index");
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), stageReady()]);
for (const p of Object.keys(PACKS)) if (p.startsWith("nfl")) await want(p as never);
const cv = document.getElementById("g") as HTMLCanvasElement, st = new Stage(cv) as any, W = num("w", 200), H = num("h", 200), S = num("s", 230); st.resize(844, 390, 2);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "Los Angeles", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] } as any;
const show = (q.get("show") ?? "").split(",").filter(Boolean), rows: { id: string; pics: ImageBitmap[] }[] = [], n: Record<string, number> = {}, errs: string[] = [], jumps: string[] = [], cues: Record<string, number> = {};
let clock = 0, film: (typeof rows)[number] | null = null, fi = 0;
for (let d = 0; d < num("downs", 60); d++) {
  const team = 1 + (d * 5) % 28, save = (newSave as any)(pack, team, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  const sim = new PlaySim({ off: L(team), def: L((team + 14) % 30), play: RUN_PLAYS[d % RUN_PLAYS.length]!, look: "zone", los: d % 6 === 5 ? 95 : 20 + ((d * 13) % 60), rng: makeRng(d + 5), arcade: { o: 0, d: 0 } } as any) as any;
  if (q.get("user")) sim.userDef = sim.ents.find((e: any) => e.role === "LB1")?.id ?? sim.ents.find((e: any) => /^LB/.test(e.role)).id;
  let was = "", end = 0, cue: string | null = null, spun = 0; const hand: number[][] = [];
  const go = (ev: string[], snap = false) => {
    clock += 1 / 60; st.events(sim, ev);
    const car = sim.carrier() ?? sim.qb, back = q.get("user") ? -num("back", 9) : num("back", 9);
    st.aim({ fx: car.x, fy: car.y, back: Math.abs(back), height: num("up", 4.2), ahead: 1.5, speed: 30, flip: !!q.get("user"), lift: 0 }, 1 / 60, snap);
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: true, aim: null }, 1 / 60);
    const r = st.rigs.get(car.id); if (!r || car === sim.qb) return;
    if (sim.cue !== cue) { cue = sim.cue; if (cue) cues[cue] = (cues[cue] ?? 0) + 1; }
    const now = r.doing || "";
    if (now && now !== was) { n[now] = (n[now] ?? 0) + 1; const s = show.find((x) => now.startsWith(x)); const clear = !q.get("open") || !sim.ents.some((e: any) => e !== car && e.side === "o" && e.y > car.y - 0.5 && Math.abs(e.x - car.x) < 1.8 && e.y < car.y + 7); if (!film && s && clear && !rows.some((x) => x.id.startsWith(s))) { rows.push((film = { id: `${now} down ${d} ${car.p.wt} lb`, pics: [] })); fi = 0; } }
    was = now;
    if (sim.ball.held === car.id && !sim.result) { const gap = st.ball.position.distanceTo(r.hand); if (gap > 0.35 && sim.t > 1) errs.push(`${d} ${now} ${sim.t.toFixed(2)}: ball ${gap.toFixed(2)} yd off`); }
    const p = r.ath?.bones ? ["handp", "handn", "footp", "footn"].flatMap((b) => { const o = r.ath.bones.find((x: any) => x.name === b)?.getWorldPosition(st.ball.position.clone()).sub(r.ath.root.position); return o ? [o.x, o.y, o.z] : []; }) : [];
    hand.push(p); if (hand.length > 3) hand.shift();
    if (hand.length === 3 && p.length) for (let k = 0; k < 4; k++) { const g = Math.hypot(...[0, 1, 2].map((a) => hand[2]![k * 3 + a]! - 2 * hand[1]![k * 3 + a]! + hand[0]![k * 3 + a]!)) * 3600 * 3; if (g > 2600 && !sim.result) jumps.push(`${d} ${sim.t.toFixed(2)} ${["left hand", "right hand", "left foot", "right foot"][k]} ${Math.round(g)} in ${now || "-"}`); }
  };
  for (let i = 0; i < 20; i++) go([], i === 0);
  sim.snap();
  for (let i = 0; i < 600 && end < 30; i++) {
    if (sim.result) end++; else if (sim.phase === "run") cpuCarry(sim);
    if (q.get("string") && !sim.result && sim.mv && sim.mv.kind !== "spin" && sim.t - sim.mv.at > 0.13 && sim.t - spun > 1) { spun = sim.t; sim.moveCd = 0; sim.spin(); }
    sim.step(); go(sim.events.splice(0) as string[]);
    if (film) { if (fi++ % num("g", 3) === 0) { const c = sim.carrier() ?? sim.qb, [px, py] = st.project(c.x, c.y, 1), k = cv.width / 844; film.pics.push(await createImageBitmap(cv, Math.round((px - S / 2) * k), Math.round((py - S / 2) * k), Math.round(S * k), Math.round(S * k))); } if (film.pics.length >= num("n", 10)) film = null; }
  }
  document.title = `down ${d}`; if (d % 5 === 4) await new Promise((r) => setTimeout(r));
}
if (rows.length) { const N = num("n", 10), o = document.createElement("canvas"); o.width = W * N; o.height = (H + 14) * rows.length; const x = o.getContext("2d")!; x.fillStyle = "#fff"; rows.forEach((r, i) => { x.fillText(r.id, 4, i * (H + 14) + 10); r.pics.forEach((p, j) => x.drawImage(p, j * W, i * (H + 14) + 14, W, H)); }); await fetch(`/shot?name=hoops2/${q.get("to") ?? "runner"}`, { method: "POST", body: await new Promise<Blob>((ok) => o.toBlob((b) => ok(b!))) }); }
const out = { moves: n, cues, away: [errs.length, errs.slice(0, 8)], jumps: [jumps.length, jumps.slice(0, 20)] }; (window as any).runner = out;
document.body.append(Object.assign(document.createElement("pre"), { style: "white-space:pre-wrap", textContent: `${JSON.stringify(out, null, 1)}\nRUN DONE` })); document.title = "done";
