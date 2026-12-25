// Football's half of off.ts: with the arcade look off, one number for every joint of every man over whole downs. On this code and on the
// code before it the numbers must be the same. hoops2/off-football.html (&arcade=1 instead counts which runs and stances turn up.)
const q = new URLSearchParams(location.search), arc = q.get("arcade") === "1" ? "1" : "0";
if (localStorage.getItem("bb-arcade") !== arc) { localStorage.setItem("bb-arcade", arc); location.reload(); await new Promise(() => undefined); }
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const { loadAthletes } = await import("@/components/rebuild/athlete/athlete");
const { loadHero } = await import("@/components/rebuild/athlete/hero");
const { makeRng } = await import("@/lib/games/rng");
const { FIELD_W, PASS_PLAYS, RUN_PLAYS } = await import("@/lib/rebuild/play/design");
const { autoDepth, lineupFrom } = await import("@/lib/rebuild/depth");
const { newSave, rosterOf } = await import("@/lib/rebuild/season");
const { botStep, cpuCarry, PlaySim } = await import("@/lib/rebuild/play/sim");
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), stageReady()]);
if (arc === "1") { const { want } = await import("@/components/rebuild/athlete/packs"); const { PACKS } = await import("@/components/rebuild/athlete/packs/index"); for (const p of Object.keys(PACKS)) if (p.startsWith("nfl")) await want(p as never); }
const save = (newSave as any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const st = new Stage(document.getElementById("g") as HTMLCanvasElement) as any; st.resize(320, 160, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "Los Angeles", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] } as any;
let h = 2166136261, poses = 0, clock = 0; const add = (x: number) => { h = Math.imul(h ^ Math.round(x * 1e4), 16777619) >>> 0; }, n: Record<string, number> = {}, lines: string[] = [], last = new Map<string, string>();
for (const [r, p, s, los] of [[1, 0, 7, 30], [1, 3, 11, 55], [0, 5, 8, 40], [1, 6, 21, 97], [0, 2, 31, 60], [1, 9, 5, 20]] as const) {
  const list = r ? RUN_PLAYS : PASS_PLAYS, sim = new PlaySim({ off: L(6), def: L(20), play: list[p % list.length]!, look: "zone", los, rng: makeRng(s) } as any) as any;
  const go = (ev: string[], snap = false) => {
    clock += 1 / 60; st.events(sim, ev); st.aim({ fx: FIELD_W / 2, fy: sim.ball.y, back: 13, height: 8, ahead: 9, speed: 4, flip: false, lift: 0 }, 1 / 60, snap); st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false }, 1 / 60);
    for (const [id, rig] of st.rigs as Map<string, any>) { if (!rig.ath) continue; poses++; for (const b of rig.ath.bones) b.quaternion.toArray().forEach(add); rig.ath.bones[0].position.toArray().forEach(add);
      if (arc === "1") { const x = [rig.held?.id, ...(rig.runs ? rig.ath.ways.filter((w: any) => w.k > 0.5).map((w: any) => w.id) : [])].filter(Boolean).join("+"); if (x && last.get(id) !== x) for (const y of x.split("+")) n[y] = (n[y] ?? 0) + 1; last.set(id, x); } }
  };
  for (let i = 0; i < 50; i++) go([], i === 0);
  if (q.has("line")) lines.push(sim.ents.filter((e: any) => e.role.startsWith("DL")).map((e: any) => { const g = st.rigs.get(e.id); return `${e.role} pose ${e.pose} going ${g.going} held ${g.held?.id} doing ${g.doing} ath ${!!g.ath} v ${Math.hypot(e.vx, e.vy).toFixed(1)}`; }).join(" | "));
  sim.snap(); let end = 0;
  for (let i = 0; i < 480 && end < 60; i++) { if (!sim.result) (sim.phase === "run" && sim.qb.id !== sim.ball.held && !r ? cpuCarry(sim) : botStep(sim)); else end++; sim.step(); go(sim.events.splice(0)); }
}
document.body.append(Object.assign(document.createElement("pre"), { textContent: arc === "1" ? `${lines.join("\n")}\n${JSON.stringify(n)} FOOTBALL DONE` : `${poses} poses ${h.toString(16)} FOOTBALL DONE` }));
