// A thumb for the real football game on the phone page: presses its real buttons and drags on its real field, down after down, and films
// what the quarterback does. In the page (?go=playnfl, in a practice): (await import("/@fs/<repo>/scripts/athlete/hoops2/thumbs.ts")).run(["dodge", "look", …])
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
Element.prototype.setPointerCapture = () => undefined;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), tick = () => new Promise<number>((r) => requestAnimationFrame(r));
// (A page nobody is looking at draws a few frames a second. Its clock is taken over: every frame is a sixtieth, and drawn, however long it takes.)
let vt = performance.now(), queue: FrameRequestCallback[] = [], held = false;
export function clock() {
  if (held) return; held = true;
  const ch = new MessageChannel(); performance.now = () => vt; window.requestAnimationFrame = (f) => queue.push(f); 
  ch.port1.onmessage = () => { vt += 1000 / 60; const q = queue; queue = []; for (const f of q) try { f(vt); } catch (e) { console.error(e); } ch.port2.postMessage(0); };
  ch.port2.postMessage(0);
}
/** The screen's own refs: the play being run and the 3D stage. */
function refs(): { sim: Any; stage: Any } {
  const out: Any = {}, cv = document.querySelector("canvas")!, key = Object.keys(cv).find((k) => k.startsWith("__reactFiber"))!;
  for (let f = (cv as Any)[key]; f; f = f.return) for (let h = f.memoizedState; h && typeof h === "object" && "next" in h; h = h.next) {
    const c = h.memoizedState?.current;
    if (c?.rigs && c.frame) out.stage ??= c;
    if (c?.ents && c.phase) out.sim ??= c;
  }
  return out;
}
const button = (re: RegExp) => [...document.querySelectorAll("button")].find((b) => re.test(b.textContent ?? "") && !b.disabled && b.offsetParent !== null);
const send = (el: Element, type: string, x: number, y: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, isPrimary: true, clientX: x, clientY: y }));
const press = (b?: Element) => { if (!b) return false; const r = b.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; send(b, "pointerdown", x, y); send(b, "pointerup", x, y); (b as HTMLElement).click(); return true; };
const field = () => { const c = [...document.querySelectorAll("canvas")].at(-1)!, r = c.getBoundingClientRect(); return { el: c, x: r.x + r.width / 2, y: r.y + r.height * 0.42 }; };
export async function run(what: string[], o: { every?: number; n?: number; to?: string; tries?: number; wide?: number } = {}) {
  clock();
  const log: string[] = [], rows: { id: string; pics: HTMLCanvasElement[] }[] = [], n = o.n ?? 10;
  let film: (typeof rows)[number] | null = null, f = 0, was = "", on = true, job = "", slow = 0, frames = 0;
  const hands: Any[] = [], near: string[] = [];
  const eye = async () => { let last = performance.now(); while (on) {
    const t = await tick(); frames++; if (t - last > 40) slow++; last = t;
    const { sim, stage } = refs(); if (!sim || !stage) continue;
    const r = stage.rigs.get(sim.qb.id), now = r?.doing ?? "";
    if (now !== was && now) { log.push(`${job} ${sim.t.toFixed(2)} ${sim.phase} ${now}${r.own.flip ? " flipped" : ""}`); if (/^(qb(Dodge|Duck|Spin|Step|Pump|Look)|th|slide)/.test(now) && !film && rows.filter((x) => x.id.endsWith(": " + now)).length < 1) rows.push((film = { id: `${job}: ${now}`, pics: [] })), (f = 0); }
    was = now;
    if (r?.ath && sim.phase === "live") { const y = (b: string) => r.ath.bones.find((x: Any) => x.name === b), H = stage.ball.position; const [a, b] = [0, 1].map((k) => r.ath.palm(k, H.clone())); hands.push([+sim.t.toFixed(3), now, +a.distanceTo(b).toFixed(2), +H.y.toFixed(2), +H.distanceTo(a.clone().lerp(b, 0.5)).toFixed(2)]); void y;
      const foe = sim.ents.filter((e: Any) => e.side === "d").map((e: Any) => [stage.rigs.get(e.id), e]).filter(([g]: Any) => /^wh/.test(g?.doing ?? "")).map(([g, e]: Any) => `${g.doing} ${g.through.toFixed(2)} ${Math.hypot(e.x - sim.qb.x, e.y - sim.qb.y).toFixed(2)}`)[0]; if (foe) near.push(foe); }
    if (film && f++ % (o.every ?? 4) === 0) {
      const src = stage.renderer.domElement as HTMLCanvasElement, [px, py] = stage.project(sim.qb.x, sim.qb.y, 1), k = src.width / src.clientWidth, S = (o.wide ?? 150) * k, c = document.createElement("canvas"); c.width = c.height = 220;
      c.getContext("2d")!.drawImage(src, px * k - S / 2, py * k - S / 2, S, S, 0, 0, 220, 220); film.pics.push(c); if (film.pics.length >= n) film = null;
    }
  } };
  void eye();
  for (job of what) for (let i = 0; i < (o.tries ?? 1); i++) {
    for (let k = 0; k < 60 && !button(/pass/i); k++) { press(button(/^(Next|Continue|Skip|Again|Next play)/i)); await wait(250); }
    press([...document.querySelectorAll("button")].filter((b) => /(Deep|Medium) pass/i.test(b.textContent ?? "") && !/PA /.test(b.textContent ?? ""))[i % 2] ?? button(/pass/i)); await wait(900);
    let F = field(); press(button(/^\s*SNAP/i)); await wait(60); if (/pre|motion/.test(refs().sim?.phase ?? "")) log.push("  did not snap");
    const t0 = performance.now(), T = () => (performance.now() - t0) / 1000; let down = false, step = 0, side = i % 2 ? 1 : -1;
    const drag = (dx: number, dy: number) => { F = field(); if (!down) { send(F.el, "pointerdown", F.x, F.y); down = true; } send(F.el, "pointermove", F.x + dx, F.y + dy); }, up = (dx = 0, dy = 0) => { if (down) send(F.el, "pointerup", F.x + dx, F.y + dy); down = false; };
    while (T() < 9) {
      await tick(); const { sim } = refs(); if (!sim || sim.result) break;
      const live = sim.phase === "live", t = sim.t; if (!live && sim.phase !== "run") continue;
      if (job === "dodge") { const b = button(/DODGE/); if (b && step === 0 && (sim.rusher?.eta ?? 9) < 0.17) { step = 1; press(b); log.push(`  pressed DODGE at ${t.toFixed(2)}, rusher ${sim.rusher?.eta.toFixed(2)} s away`); } if (t > 5) press(button(/AWAY/)); }
      if (job === "quick") { if (t > 1 && t < 1.5) drag(0, 90); else if (t >= 1.5 && down) up(0, 90); }
      if (job === "look") { if (t > 0.8 && t < 2.6) drag(t < 1.7 ? 60 * side : -60 * side, 70); else if (t >= 2.6 && down) { up(-60 * side, 70); } }
      if (job === "pump") { if (t > 0.7 && t < 1.7) drag(20, 80); else if (t >= 1.7 && down) { drag(2, 2); up(2, 2); } if (t > 3.4) press(button(/AWAY/)); }
      if (job === "roll") { if (t > 0.4 && t < 2.2) sim.moveQb(side, 0); if (t > 1.3 && t < 1.8) drag(-40 * side, 80); else if (t >= 1.8 && down) { log.push(`  thrown at ${sim.qb.vx.toFixed(1)} yd/s across`); up(-40 * side, 80); } }
      if (job === "away") { if (t > 1.4 && step === 0) { step = 1; press(button(/AWAY/)); } }
      if (job === "step") { if (t > 1.6 && live) sim.moveQb(0, 1); }
      if (job === "slide") { if (live && t > 0.35) sim.moveQb(side * 0.75, t > 1 ? 0.66 : 0); if (!live) { if (sim.runT > 0.75) press(button(/SLIDE/)) || press(button(/DIVE/)); } }
    }
    up(); await wait(700); const { sim } = refs(); log.push(`  = ${sim?.result?.kind} ${sim?.result?.note ?? ""}`);
  }
  on = false; await wait(60);
  const c = document.createElement("canvas"), x = c.getContext("2d")!; c.width = 220 * n; c.height = 236 * Math.max(1, rows.length); x.fillStyle = "#fff"; x.font = "13px monospace";
  rows.forEach((r, i) => { x.fillText(r.id, 4, i * 236 + 12); r.pics.forEach((p, j) => x.drawImage(p, j * 220, i * 236 + 16)); });
  await fetch(`/shot?name=hoops2/${o.to ?? "thumbs"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
  return { log, hands, near, slow: `${slow} of ${frames} frames slow` };
}

/** The same for basketball (?go=playnba): the real MOVE button, tapped and flicked, with the real stick pushed every way. Each is tried until
 * his game has him with the ball, on his feet, and every dribble move that comes of it is filmed once. */
export async function hoops(o: { every?: number; n?: number; to?: string; rounds?: number; wide?: number; only?: RegExp; space?: number } = {}) {
  clock();
  const n = o.n ?? 12, log: string[] = [], rows: { id: string; pics: HTMLCanvasElement[] }[] = [], count: Record<string, Record<string, number>> = {}, bad: string[] = [];
  let sim: Any, court: Any, film: (typeof rows)[number] | null = null, f = 0, was = "", on = true, job = "";
  const MOVE = () => [...document.querySelectorAll("button")].find((b) => /^\s*MOVE/.test(b.textContent ?? "") && b.offsetParent);
  const look = () => { if (sim && court && !court.dead) { const m = MOVE(); if (!m) return; } for (const cv of [MOVE(), document.querySelector("canvas")].filter(Boolean) as Element[]) { const key = Object.keys(cv).find((k) => k.startsWith("__reactFiber")); if (!key) continue;
    for (let g = (cv as Any)[key]; g; g = g.return) for (let h = g.memoizedState; h && typeof h === "object" && "next" in h; h = h.next) { const c = h.memoizedState?.current; if (c?.rigs && c.cam) court = c; if (c?.ents && c.ball && c.ctrl) sim = c; } } };
  const me = () => { const b = sim?.ball; return b && b.state === "held" && sim.ents[b.holder]?.side === 0 && sim.ents[b.holder]?.i === sim.ctrl[0] ? b.holder : -1; };
  const eye = async () => { while (on) { await tick(); look(); if (!sim || !court) continue; const i = me(), r = i >= 0 ? court.rigs[i] : null, now = r?.ath?.playing ?? "";
    if (now !== was && /^m_/.test(now)) { (count[job] ??= {})[now] = (count[job]![now] ?? 0) + 1; if (!film && !rows.some((x) => x.id.endsWith(" " + now))) { rows.push((film = { id: `${job}: ${now}`, pics: [] })); f = 0; } }
    was = now;
    if (r && /^m_/.test(now) && r.ath.holding()) { const g = r.ath.holding(), V = r.root.position.constructor, h = g[1] > 0.5 ? 1 : g[0] > 0.5 ? 0 : -1; if (h >= 0) { const d = r.ath.palm(h, new V()).distanceTo(r.ballPos); if (d > 0.75 && bad.length < 40) bad.push(`${now} ${r.ath.through.toFixed(2)} ball ${d.toFixed(2)} ft from his hand`); } }
    if (film) { if (f++ % (o.every ?? 4) === 0 && r) { const src = court.renderer.domElement as HTMLCanvasElement, V = r.root.position.constructor, p = new V(); r.ath.bones[0].getWorldPosition(p); p.project(court.cam); const x = (p.x + 1) / 2 * src.width, y = (1 - p.y) / 2 * src.height, S = (o.wide ?? 130) * src.width / src.clientWidth, c = document.createElement("canvas"); c.width = c.height = 200; c.getContext("2d")!.drawImage(src, x - S / 2, y - S / 2, S, S, 0, 0, 200, 200); film.pics.push(c); } if (film.pics.length >= n || f > 90) film = null; } } };
  void eye();
  const pad = () => document.querySelector<HTMLElement>('div.absolute.inset-y-0.left-0')!;
  const jobs: [string, [number, number], [number, number]][] = [["tap, stick still", [0, 0], [0, 0]], ["tap, stick at the rim", [0, -1], [0, 0]], ["tap, stick back", [0, 1], [0, 0]], ["tap, stick left", [-1, 0], [0, 0]], ["tap, stick right", [1, 0], [0, 0]], ["flick up", [0, 0], [0, -1]], ["flick left", [0, 0], [-1, 0]], ["flick right", [0, 0], [1, 0]], ["flick down", [0, 0], [0, 1]]];
  for (let r = 0; r < (o.rounds ?? 4); r++) for (const [name, [sx, sy], [fx, fy]] of jobs.filter((j) => !o.only || o.only.test(j[0]))) {
    job = name; let ok = false;
    for (let w = 0; w < 2400 && !ok; w++) { await tick(); const i = me(); ok = i >= 0 && !!MOVE() && sim.ents[i].cd <= 0 && !sim.ents[i].shot && !sim.ents[i].dead && !court.rigs[i].ath.playing && (!/rim/.test(name) || Math.min(...sim.ents.filter((e: Any) => e.side === 1).map((e: Any) => Math.hypot(e.x - sim.ents[i].x, e.y - sim.ents[i].y))) > (o.space ?? 0)); }
    if (!ok) { log.push(`${name}: never had the ball`); continue; }
    const P = pad(), a = P.getBoundingClientRect(), x = a.x + 120, y = a.y + a.height * 0.7;
    if (sx || sy) { P.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, pointerId: 3, clientX: x, clientY: y })); P.dispatchEvent(new PointerEvent("pointermove", { bubbles: true, pointerId: 3, clientX: x + sx * 50, clientY: y + sy * 50 })); for (let k = 0; k < 5; k++) await tick(); }
    const B = MOVE()!, b = B.getBoundingClientRect(), bx = b.x + b.width / 2, by = b.y + b.height / 2;
    send(B, "pointerdown", bx, by); if (fx || fy) send(B, "pointermove", bx + fx * 30, by + fy * 30); send(B, "pointerup", bx + fx * 30, by + fy * 30);
    for (let k = 0; k < 55; k++) await tick();
    if (sx || sy) P.dispatchEvent(new PointerEvent("pointerup", { bubbles: true, pointerId: 3, clientX: x, clientY: y }));
    for (let k = 0; k < 20; k++) await tick();
  }
  on = false; await wait(60);
  const c = document.createElement("canvas"), x = c.getContext("2d")!; c.width = 200 * n; c.height = 216 * Math.max(1, rows.length); x.fillStyle = "#fff"; x.font = "13px monospace";
  rows.forEach((r, i) => { x.fillText(r.id, 4, i * 216 + 12); r.pics.forEach((p, j) => x.drawImage(p, j * 200, i * 216 + 16)); });
  await fetch(`/shot?name=hoops2/${o.to ?? "thumbs"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
  return { count, bad, log };
}
