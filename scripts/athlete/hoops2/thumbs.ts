// A thumb for the real football game on the phone page: presses its real buttons and drags on its real field, down after down, and films
// what the quarterback does. In the page (?go=playnfl, in a practice): (await import("/@fs/<repo>/scripts/athlete/hoops2/thumbs.ts")).run(["dodge", "look", …])
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
Element.prototype.setPointerCapture = () => undefined;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms)), tick = () => new Promise<number>((r) => requestAnimationFrame(r));
// (A page nobody is looking at draws a few frames a second. Its clock is taken over: every frame is a sixtieth, and drawn, however long it takes.)
let vt = performance.now(), queue: FrameRequestCallback[] = [], held = false;
// (Whoever asked for a frame before that is still waiting on the page's own clock, which may never come: they are remembered, and handed over.)
const real = window.requestAnimationFrame.bind(window), owed = new Set<FrameRequestCallback>();
const ids = new Map<number, FrameRequestCallback>(), drop = window.cancelAnimationFrame.bind(window);
window.requestAnimationFrame = (f) => { owed.add(f); const id = real((t) => { ids.delete(id); if (owed.delete(f)) f(t); }); ids.set(id, f); return id; };
// (Called off is called off: handed over all the same, the game would run twice at once.)
window.cancelAnimationFrame = (id) => { const f = ids.get(id); if (f) { owed.delete(f); ids.delete(id); queue = queue.filter((x) => x !== f); } drop(id); };
export function clock() {
  if (held) return; held = true; vt = performance.now(); // (from now, or the game waits for its clock to catch up)
  const ch = new MessageChannel(); performance.now = () => vt; window.requestAnimationFrame = (f) => queue.push(f); queue.push(...owed); owed.clear();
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

/** On defense (?go=playnba, Practice, Defense): watches the man with the ball. Every wind-up is filmed from its first frame at the size a phone shows it, with
 * what it was and which way he then went; `answer` = push the real stick with the arrow (a wall), "against" = the other way, null = hands off. */
export async function guard(o: { every?: number; n?: number; to?: string; secs?: number; wide?: number; answer?: "with" | "against" | null; want?: RegExp; steal?: boolean; gold?: boolean; fake?: boolean; trace?: RegExp; most?: number } = {}) {
  // (The packs come down one after another in real time: not a second of the game goes by until they are here.)
  if (button(/Practice first/) || !button(/^Defense/)) {
    const all = () => [...document.querySelectorAll("button")]; all()[1]!.click(); await wait(300); all()[4]!.click(); await wait(300); button(/Practice first/)?.click();
  }
  for (let w = 0; w < 160 && !button(/^Defense/); w++) await wait(250);
  await wait(1500); button(o.fake ? /^Offense/ : /^Defense/)?.click(); await wait(1500); button(/^Got it/)?.click();
  const { cueFor } = await import("@/lib/rebuild/nba/play/arcade");
  const { ready } = await import("@/components/rebuild/athlete/packs");
  for (let w = 0; w < 120 && ready("t_left", "nba") !== "t_left"; w++) await wait(250);
  await wait(800);
  const n = o.n ?? 12, rows: { id: string; pics: HTMLCanvasElement[] }[] = [], log: string[] = [], count: Record<string, number> = {}, gaps: string[] = [];
  let sim: Any, court: Any, film: { row: (typeof rows)[number]; i: number; f: number } | null = null, was: string[] = [], seen = -1, told = -1, reached = 0, last = "", up = -1; const trail: number[] = []; const want = o.want ?? /^t_/;
  const refsOf = () => { const b = button(/^\s*(STEAL|SWITCH)/) ?? document.querySelector("button")!, key = Object.keys(b).find((k) => k.startsWith("__reactFiber"))!; let C: Any, S: Any; for (let g = (b as Any)[key]; g; g = g.return) for (let h = g.memoizedState; h && typeof h === "object" && "next" in h; h = h.next) { const c = h.memoizedState?.current; if (c?.rigs && c.cam) C ??= c; if (c?.ents && c.ball && c.ctrl) S ??= c; } void S; if (C && !live.on) { live.on = true; const P = Object.getPrototypeOf(C), was = P.frame; P.frame = function (this: Any, m: Any, ...r: Any[]) { [live.sim, live.court] = [m, this]; return was.call(this, m, ...r); }; } };
  const live: Any = ((globalThis as Any).__live ??= {});
  let down = false; const pad = () => document.querySelector<HTMLElement>("div.absolute.inset-y-0.left-0")!;
  const stick = (dx: number, dy: number) => { const P = pad(), a = P.getBoundingClientRect(), x = a.x + 120, y = a.y + a.height * 0.7, k = Math.hypot(dx, dy) || 1, ev = (t: string, X: number, Y: number) => P.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 3, clientX: X, clientY: Y })); if (!dx && !dy) { if (down) ev("pointerup", x, y); down = false; return; } if (!down) ev("pointerdown", x, y); down = true; ev("pointermove", x + (dx / k) * 50, y + (dy / k) * 50); };
  // (And the floor itself, found and running.)
  for (let w = 0; w < 160 && !live.sim; w++) { refsOf(); await wait(250); }
  if (!live.sim) throw new Error("never found the game: " + [...document.querySelectorAll("button")].map((b) => b.textContent).join(" | "));
  clock();
  for (let f = 0; f < (o.secs ?? 40) * 60 && rows.length < (o.most ?? 14); f++) {
    await tick(); if (!live.sim) { refsOf(); continue; } [sim, court] = [live.sim, live.court];
    const tell = sim.arc?.tell;
    if (tell && tell.n !== told) { told = tell.n; const T = tell; log.push(`${T.k} ${T.k === "move" ? T.move : ""} ${T.T} steps${T.fake ? " FAKE" : ""} way ${T.dx.toFixed(2)},${T.dy.toFixed(2)}`); }
    if (tell?.k === "move" && o.answer && tell.t > 14) stick(o.answer === "with" ? tell.dx : -tell.dx, o.answer === "with" ? tell.dy : -tell.dy); else if (!tell && down && f % 20 === 0) stick(0, 0);
    const me = sim.ents[sim.ctrl[o.fake ? 0 : 1]], big = document.querySelector('[aria-label="Shoot"],[aria-label="Contest"]')!, hold = (type: string) => { const b = big.getBoundingClientRect(); send(big, type, b.x + b.width / 2, b.y + b.height / 2); };
    // (Whatever lights gold, he presses. Between times he changes man, so that he is off the ball for the passes too.)
    if (o.gold && me) { const c = cueFor(sim, me), id = String(c.id); if (c.steal === 2 && id !== last) { last = id; press(button(/STEAL/)); } else if (c.big === 2 && id !== last) { last = id; hold("pointerdown"); up = f + 6; } else if (f % 200 === 0) press(button(/SWITCH/)); }
    // (With the ball: the shot shown and brought down again.)
    if (o.fake && me && up < f - 50 && sim.phase === "live" && sim.ball.state === "held" && sim.ball.holder === me.i && !me.shot && me.act === "idle") { hold("pointerdown"); up = f + 7; }
    if (f === up) hold("pointerup");
    if (o.steal && tell && !tell.fake && tell.T - tell.t === 8 && told !== reached) { reached = told; press(button(/STEAL/)); }
    for (const e of sim.events.filter((x: Any) => x.n > seen && /^(wall|steal|tip|block|reach|show|fire|move)$/.test(x.k))) { seen = Math.max(seen, e.n); log.push(`  ${e.k} ${JSON.stringify(e).slice(0, 90)}`); }
    court.rigs.forEach((r: Any, i: number) => {
      const now = r.ath?.playing ?? "";
      if (now && now !== was[i] && want.test(now)) { count[now] = (count[now] ?? 0) + 1; if (!film && rows.filter((x) => x.id.startsWith(now)).length < 2) { const a = r.ath, T = sim.arc?.tell; rows.push({ id: `${now}${a.one?.mirror ? " mirrored" : ""} ${T ? `${T.T} steps${T.fake ? " FAKE" : ""}, going ${T.dx > 0.3 ? "right" : T.dx < -0.3 ? "left" : ""} ${T.dy < -0.5 ? "in" : T.dy > 0.5 ? "out" : ""}` : ""}`, pics: [] }); film = { row: rows.at(-1)!, i, f: 0 }; } }
      if (o.trace?.test(now) || (o.trace && trail[i]! > 0)) { trail[i] = o.trace.test(now) ? 14 : trail[i]! - 1; const e = sim.ents[i]; gaps.push(`${sim.n} man${i} ${now || "-"} u${(r.ath.inMove ?? 0).toFixed(2)} jump${e.jump} z${e.z.toFixed(1)} hips${r.ath.bones[0].getWorldPosition(new r.root.position.constructor()).y.toFixed(2)} ${sim.phase}/${sim.ball.state}`); }
      was[i] = now;
      if (/^t_/.test(now) && r.ath.holding()) { const g = r.ath.holding(), V = r.root.position.constructor, d = Math.min(...[0, 1].filter((k) => g[k] > 0.5).map((k) => r.ath.palm(k, new V()).distanceTo(r.ballPos))); if (!o.trace && sim.arc?.tell && gaps.length < 90) gaps.push(`${now} t${sim.arc.tell.t} ${d.toFixed(2)} g${g.map((x: number) => x.toFixed(1))} K${r.ballK.toFixed(2)} on${r.onBallK.map((x: number) => x.toFixed(2))} y${r.ballPos.y.toFixed(1)}`); }
    });
    if (film && film.f++ % (o.every ?? 4) === 0) { const r = court.rigs[film.i], src = court.renderer.domElement as HTMLCanvasElement, V = r.root.position.constructor, p = new V(); r.ath.bones[0].getWorldPosition(p); p.project(court.cam); const x = ((p.x + 1) / 2) * src.width, y = ((1 - p.y) / 2) * src.height, S = ((o.wide ?? 130) * src.width) / src.clientWidth, c = document.createElement("canvas"); c.width = c.height = 200; c.getContext("2d")!.drawImage(src, x - S / 2, y - S / 2, S, S, 0, 0, 200, 200); film.row.pics.push(c); if (film.row.pics.length >= n) film = null; }
  }
  stick(0, 0);
  const c = document.createElement("canvas"), x = c.getContext("2d")!; c.width = 200 * n; c.height = 216 * Math.max(1, rows.length); x.fillStyle = "#fff"; x.font = "13px monospace";
  rows.forEach((r, i) => { x.fillText(r.id, 4, i * 216 + 12); r.pics.forEach((p, j) => x.drawImage(p, j * 200, i * 216 + 16)); });
  await fetch(`/shot?name=hoops2/${o.to ?? "guard"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
  return { count, gaps, log };
}

/** The scene before a real one-off basketball game (?go=playnba, a team picked, on the way to a game): the screen as it is, every `every` frames,
 * and what a tap does while it is on. `go` presses whatever starts the game. `tap` = seconds in, where SHOOT is. */
export async function before(o: { go: RegExp[]; every?: number; secs?: number; tap?: number; to?: string; w?: number; cols?: number }) {
  const w = o.w ?? 420, h = Math.round((w * innerHeight) / innerWidth);
  for (const re of o.go) { for (let w = 0; w < 80 && !button(re); w++) await wait(100); (button(re) as HTMLElement | undefined)?.click(); await wait(300); }
  for (let w = 0; w < 200 && !document.querySelector("[data-opening]"); w++) await wait(50);
  const root = document.querySelector<HTMLElement>("[data-opening]"); if (!root) return { on: false, buttons: [...document.querySelectorAll("button")].map((b) => b.textContent) };
  clock(); const host = [...root.children].find((c) => c.querySelector("canvas"))!, cv = host.querySelector("canvas")!, seen: string[] = [], pics: HTMLCanvasElement[] = [], t0 = performance.now(); let tapped = "", ended = -1, up = -1;
  const shown = () => [...root.querySelectorAll<HTMLElement>("button")].filter((b) => getComputedStyle(b).visibility !== "hidden").map((b) => b.getAttribute("aria-label") ?? b.textContent ?? "").join("|");
  for (let f = 0; f < (o.secs ?? 8) * 60; f++) {
    await tick(); const t = (performance.now() - t0) / 1000;
    if (!root.hasAttribute("data-opening") && ended < 0) { ended = t; seen.push(`over at ${t.toFixed(2)}`); }
    if (f % 30 === 0) seen.push(`${t.toFixed(2)} buttons: ${shown()}`);
    if (o.tap !== undefined && !tapped && t >= o.tap) { const x = innerWidth - 60, y = innerHeight - 60, el = document.elementFromPoint(x, y)!; tapped = `${el.getAttribute("aria-label") ?? el.tagName}`; send(el, "pointerdown", x, y); up = f + 5; }
    if (f === up) { const x = innerWidth - 60, y = innerHeight - 60, el = document.elementFromPoint(x, y)!; tapped += ` then ${el.getAttribute("aria-label") ?? el.tagName}`; send(el, "pointerup", x, y); (el as HTMLElement).click(); }
    if (f % (o.every ?? 20) === (o.every ?? 20) >> 1 && (ended < 0 || !o.cols)) { const c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d")!.drawImage(cv, 0, 0, w, h); pics.push(c); }
  }
  let sim: Any; for (const b of root.querySelectorAll("button")) { const key = Object.keys(b).find((k) => k.startsWith("__reactFiber")); for (let g = key && (b as Any)[key]; g; g = g.return) for (let h = g.memoizedState; h && typeof h === "object" && "next" in h; h = h.next) { const c = h.memoizedState?.current; if (c?.ents && c.ball && c.inputs) sim ??= c; } }
  const c = document.createElement("canvas"), x = c.getContext("2d")!, cols = o.cols ?? 5; c.width = (w + 4) * cols; c.height = (h + 4) * Math.ceil(pics.length / cols); pics.forEach((p, i) => x.drawImage(p, (i % cols) * (w + 4), Math.floor(i / cols) * (h + 4)));
  await fetch(`/shot?name=hoops2/${o.to ?? "before"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
  return { on: true, ended, tapped, seen, steps: sim?.n, inputs: sim?.inputs?.length, phase: sim?.phase };
}
