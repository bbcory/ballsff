// The quarterback in real pass downs: which of his moves turn up, how far the ball is from his throwing hand while he has it, and pictures.
// hoops2/qb.html?downs=60 counts. &show=thHit,qbDodge films the first of each (n=10 pictures, every g=4 frames) to source/shots/hoops2/<to>.
// This tree's sim knows no dodge yet, so one is played as the gameplay chat's does it: the event, and half his speed sideways for 0.34 s.
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); await new Promise(() => undefined); }
const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const { loadAthletes } = await import("@/components/rebuild/athlete/athlete");
const { loadHero } = await import("@/components/rebuild/athlete/hero");
const { makeRng } = await import("@/lib/games/rng");
const { FIELD_W, PASS_PLAYS } = await import("@/lib/rebuild/play/design");
const { autoDepth, lineupFrom } = await import("@/lib/rebuild/depth");
const { newSave, rosterOf } = await import("@/lib/rebuild/season");
const { botStep, cpuCarry, PlaySim } = await import("@/lib/rebuild/play/sim");
const { want } = await import("@/components/rebuild/athlete/packs");
const { PACKS } = await import("@/components/rebuild/athlete/packs/index");
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), stageReady()]);
for (const p of Object.keys(PACKS)) if (p.startsWith("nfl")) await want(p as never);
const cv = document.getElementById("g") as HTMLCanvasElement, st = new Stage(cv) as any, W = 300, H = 260; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "Los Angeles", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] } as any;
const show = (q.get("show") ?? "").split(",").filter(Boolean), rows: { id: string; pics: ImageBitmap[] }[] = [], n: Record<string, number> = {}, errs: string[] = [];
let clock = 0, film: (typeof rows)[number] | null = null, fi = 0;
for (let d = 0; d < num("downs", 60); d++) {
  const team = 1 + (d * 5) % 28, save = (newSave as any)(pack, team, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
  const sim = new PlaySim({ off: L(team), def: L((team + 14) % 30), play: PASS_PLAYS[d % PASS_PLAYS.length]!, look: d % 3 ? "blitz" : "zone", los: 20 + ((d * 13) % 55), rng: makeRng(d + 5) } as any) as any;
  let was = "", side = 0, left = 0, foe: any = null, slipped = false, kept = "", end = 0, t0 = 0; const aimFor = d % 4 === 1;
  const go = (ev: string[], snap = false, aim: any = null) => {
    clock += 1 / 60; st.events(sim, ev);
    const at = sim.qb; st.aim({ fx: at.x, fy: at.y, back: num("back", 6.5), height: num("up", 3.6), ahead: 1.5, speed: 30, flip: false, lift: 0 }, 1 / 60, snap);
    st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: true, aim }, 1 / 60);
    const r = st.rigs.get(sim.qb.id); if (!r) return;
    const now = r.doing || (sim.phase === "live" && sim.ball.held === sim.qb.id ? (r.pocket?.hold ?? "") : "");
    if (now && now !== was) { n[now] = (n[now] ?? 0) + 1; if (!film && show.some((x) => now.startsWith(x)) && !rows.some((x) => x.id.startsWith(show.find((y) => now.startsWith(y))!))) { rows.push((film = { id: `${now} down ${d}`, pics: [] })); fi = 0; } }
    was = now;
    for (const [w, g] of st.rigs as Map<string, any>) if (/^wh/.test(g.doing) && kept !== w) { kept = w; n[g.doing] = (n[g.doing] ?? 0) + 1; }
    if (sim.ball.held === sim.qb.id && !sim.ball.air && sim.phase === "live") { const gap = st.ball.position.distanceTo(r.hand); if (gap > 0.35 && sim.t > 0.35) errs.push(`${d} ${now} ${sim.t.toFixed(2)}: ball ${gap.toFixed(2)} yd off`); }
  };
  for (let i = 0; i < 30; i++) go([], i === 0);
  sim.snap();
  for (let i = 0; i < 540 && end < 50; i++) {
    if (!sim.result) (sim.phase === "run" && sim.qb.id !== sim.ball.held ? cpuCarry(sim) : botStep(sim)); else end++;
    sim.step(); const ev = sim.events.splice(0) as string[], live = sim.phase === "live" && sim.ball.held === sim.qb.id;
    if (live && !slipped) { let near = 9; for (const e of sim.ents) { const x = Math.hypot(e.x - sim.qb.x, e.y - sim.qb.y); if (e.side === "d" && x < near && !e.blk) { near = x; foe = e; } } if (near < 3) { slipped = true; side = foe.x > sim.qb.x ? -1 : 1; sim.dodgeDir = side; left = 0.34; ev.push("dodge"); } }
    if (left > 0) { left -= 1 / 60; sim.qb.x += side * 3.7 / 60; if (left <= 0.12 && foe) { foe.stun = 1.1; ev.push(`beat:dodge:${sim.qb.id}:${foe.id}:${1 + (d % 2)}`); foe = null; } }
    if (d % 3 === 2 && live) sim.eyes = sim.t < 1.1 ? "WR1" : "WR2"; if (live && !t0) t0 = sim.t;
    const aim = aimFor && live && sim.t > 0.8 && sim.t < (d % 8 === 1 ? 1.2 : 1.8) ? { x: sim.qb.x + 4, y: 14, kind: "bullet", on: null } : null;
    go(ev, false, aim);
    if (film) { if (fi++ % num("g", 4) === 0) film.pics.push(await createImageBitmap(cv)); if (film.pics.length >= num("n", 10)) film = null; }
  }
  document.title = `down ${d}`; if (d % 5 === 4) await new Promise((r) => setTimeout(r));
}
if (rows.length) { const o = document.createElement("canvas"); o.width = W * num("n", 10); o.height = (H + 14) * rows.length; const x = o.getContext("2d")!; x.fillStyle = "#fff"; rows.forEach((r, i) => { x.fillText(r.id, 4, i * (H + 14) + 10); r.pics.forEach((p, j) => x.drawImage(p, j * W, i * (H + 14) + 14)); }); await fetch(`/shot?name=hoops2/${q.get("to") ?? "qb"}`, { method: "POST", body: await new Promise<Blob>((ok) => o.toBlob((b) => ok(b!))) }); }
document.body.append(Object.assign(document.createElement("pre"), { style: "white-space:pre-wrap", textContent: `${JSON.stringify(n)}\nball away from his hand: ${errs.length} ${errs.slice(0, 12).join(" | ")}\nQB DONE` }));
