/* eslint-disable */
// Temporary: from a watched kick back into the career's own game (the real screen, a real game kept and opened again).
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import CareerGame from "@/components/career/nfl/engine/game";
import { Stage, stageReady } from "@/components/rebuild/gameday/stage3d";
import { autoDown } from "@/lib/career/nfl/engine/auto";
import { keepSession, openSession } from "@/lib/career/nfl/engine/open";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { KICKS } from "@/lib/career/nfl/engine/kicks";
import { KICK_HAND } from "@/lib/rebuild/play/kick-hand";
import { JumpInGame } from "@/components/rebuild/gameday/game";
import { answerCall, startCall } from "@/lib/rebuild/live";
import { newSave } from "@/lib/rebuild/season";
import { useState } from "react";
import { makeRng } from "@/lib/games/rng";
import { footAsk } from "./ask";
const W = window as any; W.errs = [];
for (const ev of ["error", "unhandledrejection"]) addEventListener(ev, (e: any) => W.errs.push(String(e.message ?? e.reason?.stack ?? e).slice(0, 300)));
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), next0 = CareerSession.prototype.next, frame0 = Stage.prototype.frame;
(CareerSession.prototype as any).next = function (this: any) { const b = next0.call(this); W.beat = b; W.sess = this; return b; };
(Stage.prototype as any).frame = function (this: any, ...x: any[]) { W.st = this; W.sim = x[0]; W.frames = (W.frames ?? 0) + 1; return frame0.apply(this, x as any); };
await stageReady();
let root: any = null;
W.ptr = []; for (const t of ['pointerdown','pointerup','pointercancel','click','touchstart','touchend']) addEventListener(t, (e: any) => W.ptr.push([t, e.pointerId ?? e.touches?.length, (e.target?.innerText ?? '').slice(0, 8) || e.target?.tagName]), true);
const step = async (ms = 1000 / 60) => { W.__T += ms; for (const f of W.__q.splice(0)) f(W.__T); await new Promise((o) => setTimeout(o, 0)); };
W.adv = async (n: number) => { for (let i = 0; i < n; i++) await step(); return W.look(); };
W.wait = async (ms: number) => { const t = W.__real(); while (W.__real() - t < ms) { await step(1000 / 60); await new Promise((o) => setTimeout(o, 10)); } return W.look(); };
W.close = () => { root?.unmount(); root = null; W.__on = false; };
W.open = async (c: any) => {
  W.close(); W.errs.length = 0; const keep = ["bb-arcade"]; for (const k of Object.keys(localStorage)) if (!keep.includes(k)) localStorage.removeItem(k);
  KICKS.kickoffs = !!c.kickoffs; KICK_HAND.on = !!c.hand;
  const ask = footAsk(pack, c.pos, c.seed, "full"), o = { arcade: true, rotate: true }, s: any = openSession(ask, o), rng = makeRng(c.seed + 1);
  if (!c.hand) for (let b = s.next(), i = 0; b && i < c.i; b = i < c.i ? s.next() : null, i++) s.done(autoDown(b.down, 0.6, rng));
  if (c.hand) {
    // (Until his coach sends out the kick we want: every other one is the kicker's.)
    s.wants = (k: string) => W.near && k === c.hand; W.near = false;
    for (let i = 0; i < 400; i++) { if (i >= (c.from ?? 5)) W.near = true; s.settle(); if (s.myKick?.kind === c.hand) break; const b = s.next(); if (!b) break; s.done(autoDown(b.down, 0.6, rng)); }
    W.ask1 = s.myKick; if (s.myKick?.kind !== c.hand) return { none: true, over: s.over };
  }
  keepSession(ask, o, s);
  W.st = W.sim = W.beat = null; W.__T = W.__real(); W.__on = true;
  root = createRoot(document.getElementById("root")!);
  root.render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: () => <CareerGame ask={ask} onDone={() => undefined} onQuit={() => undefined} /> }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as any} />);
  const t0 = W.__real(); while (!(W.st?.ready && (c.hand ? W.sess?.myKick && document.querySelectorAll("canvas").length && !document.querySelector('[aria-label*="Tap to skip"]') && !/Go on/i.test(document.body.innerText) : document.querySelector('[aria-label*="Tap to skip"]'))) && W.__real() - t0 < 60000) { await step(0); await new Promise((o) => setTimeout(o, 30)); const g = [...document.querySelectorAll("button")].find((x) => /^(go on|kick off)$/i.test(x.innerText.trim())); if (g && W.__real() - t0 > 1500) g.click(); }
  for (let i = 0; i < 20; i++) { await step(0); await new Promise((o) => setTimeout(o, 30)); }
  return W.look();
};
// (Which down of a watched game shows a long pass, or a field goal: the index to open it at.)
W.find = (c: any) => {
  KICKS.kickoffs = false; KICK_HAND.on = false;
  const ask = footAsk(pack, c.pos, c.seed, "full"), s: any = openSession(ask, { arcade: true, rotate: true }), rng = makeRng(c.seed + 1);
  for (let b = s.next(), i = 0; b && i < 250; i++) {
    const fg = b.kicks?.some((k: any) => k.kind === "fg"), was = s.game.plays.length;
    if (c.want === "fg" && fg) return { i, txt: JSON.stringify(b.kicks).slice(0, 120) };
    s.done(autoDown(b.down, 0.6, rng));
    const txt = String(s.game.plays.slice(was).map((x: any) => x.txt).join(" "));
    if (c.want === "deep" && !b.kicks?.length && /pass|catch|to /i.test(txt) && Number(/(\d+)[- ]y/i.exec(txt)?.[1] ?? 0) >= 30) return { i, txt: txt.slice(0, 120) };
    b = s.next();
  }
  return { none: true };
};
// Gameday's own screen: the coordinator plays until our fourth down.
W.gameday = async (c: any) => {
  W.close(); W.errs.length = 0; for (const k of Object.keys(localStorage)) if (k !== "bb-arcade") localStorage.removeItem(k);
  const save: any = (newSave as any)(pack, 6, 0, c.seed), sess: any = startCall(save, c.sides ?? "jump"); let n = 0;
  for (; n < 400 && sess.game.waiting; n++) { const w = sess.game.waiting; if (w.kind === "fourth" && (c.hand === "fg" ? 117 - w.yl <= 45 : w.yl < 60 && w.yl > 25)) break; answerCall(save, sess, null as any); }
  const w = sess.game.waiting; if (!w || w.kind !== "fourth") return { none: true, n };
  W.G = save; W.sess = null; W.beat = null; W.st = null; W.__T = W.__real(); W.__on = true;
  const App = () => { const [, r] = useState(0); return <JumpInGame save={save} update={(f: any) => { f(save); r((x: number) => x + 1); }} onClose={() => undefined} openBox={() => undefined} />; };
  root = createRoot(document.getElementById("root")!);
  root.render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: App }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as any} />);
  return W.wait(6000);
};
// (Its own count of it, made again from what the save has kept.)
W.gd = () => { const g = (startCall(structuredClone(W.G), 'jump') as any)?.game; return { score: g?.score, q: g?.q, clock: g?.clock, last: g?.plays.slice(-2).map((x: any) => x.txt), waiting: g?.waiting && { k: g.waiting.kind, yl: g.waiting.yl, down: g.waiting.down } }; };
W.ptrs = () => W.ptr.splice(0);
W.probe = () => { const st = W.st, r = (id: string) => { const h = st?.rigs.get(id)?.root.position; return h ? [+h.x.toFixed(2), +(-h.z).toFixed(2)] : null; }; return { K: r('K'), H: r('H'), ball: st ? [+st.ball.position.x.toFixed(2), +(-st.ball.position.z).toFixed(2), +st.ball.position.y.toFixed(2)] : null, cam: st ? [...st.camera.position.toArray().map((v: number) => +v.toFixed(2)), +st.cam.lift.toFixed(1), +st.cam.fy.toFixed(2)] : null, w: st && [st.w, st.h], ph: W.sim?.phase }; };
W.look = () => {
  const b = W.beat, q = b?.q, s = W.sess, k = document.querySelector('[aria-label*="Tap to skip"]'), R = W.st?.rigs?.get("R"), at = R?.hips ? R.hips({ x: 0, y: 0, z: 0, copy(o: any) { Object.assign(this, { x: o.x, y: o.y, z: o.z }); return this; }, setFromMatrixPosition(m: any) { this.x = m.elements[12]; this.y = m.elements[13]; this.z = m.elements[14]; return this; } }) : null;
  return {
    mine: s?.myKick ? { kind: s.myKick.kind, far: s.myKick.far, toGoal: s.myKick.toGoal, togo: s.myKick.togo } : null, shots: s?.shots?.slice(-2), last: s?.game.plays.slice(-3).map((x: any) => x.txt),
    kick: k ? k.getAttribute("aria-label") : null, text: (document.body.innerText ?? "").replace(/\s+/g, " ").slice(0, 420), kicks: b?.kicks?.map((x: any) => ({ k: x.kind, ours: x.ours, yl: x.yl, far: x.far, back: x.back, to: x.to, tb: x.touchback, good: x.good, td: x.td })),
    truth: q && { q: q.q, clock: q.clock, down: q.down, togo: q.togo, yl: q.yl, score: q.score, off: q.off, side: s.side }, game: s && { score: s.game.score, q: s.game.q, clock: s.game.clock, plays: s.game.plays.length, downs: s.downs.length, reports: s.reports.length },
    same: !!b && W.sim === b.down.sim, los: W.sim?.o?.los, phase: W.sim?.phase, R: at && !!k ? +(-at.z).toFixed(1) : null, errs: [...W.errs],
    buttons: [...document.querySelectorAll("button")].filter((x) => x.offsetParent !== null).map((x) => { const r = x.getBoundingClientRect(); return [x.innerText.trim().slice(0, 20) || x.getAttribute("aria-label"), Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)]; }).slice(0, 14),
  };
};
document.title = "ready";

// Gameday's kickoff by hand (next-10): the game is played up to a kickoff of ours.
W.gko = async (c: any) => {
  W.close(); W.errs.length = 0; for (const k of Object.keys(localStorage)) if (k !== "bb-arcade") localStorage.removeItem(k);
  const save: any = (newSave as any)(pack, 6, 0, c.seed), sess: any = (startCall as any)(save, "jump", true, true, true); let n = 0;
  for (; n < 500 && sess.game.waiting && sess.game.waiting.kind !== "kick"; n++) answerCall(save, sess, null as any);
  const w = sess.game.waiting; if (!w || w.kind !== "kick") return { none: true, n, last: w?.kind ?? null };
  W.G = save; W.sess = null; W.beat = null; W.st = null; W.__T = W.__real(); W.__on = true;
  const App = () => { const [, r] = useState(0); return <JumpInGame save={save} update={(f: any) => { f(save); r((x: number) => x + 1); }} onClose={() => undefined} openBox={() => undefined} />; };
  root = createRoot(document.getElementById("root")!);
  root.render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: App }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as any} />);
  return { at: n, ...(await W.wait(6000)) };
};
W.gkoAfter = () => { const g = (startCall as any)(structuredClone(W.G), "jump", true, true, true)?.game; return { q: g?.q, clock: g?.clock, score: g?.score, last: g?.plays.slice(-2).map((x: any) => x.txt), waiting: g?.waiting?.kind ?? null }; };

// An ordinary Gameday down, as the game opens (for the same pictures-per-frame count on live).
W.gplay = async (c: any) => {
  W.close(); W.errs.length = 0; for (const k of Object.keys(localStorage)) if (k !== "bb-arcade") localStorage.removeItem(k);
  const save: any = (newSave as any)(pack, 6, 0, c.seed); (startCall as any)(save, "jump", true, true);
  W.G = save; W.sess = null; W.beat = null; W.st = null; W.__T = W.__real(); W.__on = true;
  const App = () => { const [, r] = useState(0); return <JumpInGame save={save} update={(f: any) => { f(save); r((x: number) => x + 1); }} onClose={() => undefined} openBox={() => undefined} />; };
  root = createRoot(document.getElementById("root")!);
  root.render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: App }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as any} />);
  return W.wait(8000);
};
