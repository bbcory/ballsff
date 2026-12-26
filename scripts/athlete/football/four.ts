// CATCH.md, slice A: the four balls that have to be perfect, by the rules themselves (play/air-practice.ts FOUR), from the game's camera and from the side, real speed.
// four.html?arcade=1&only=shoulder,high,dive,over&film=1 : pictures 30 a second into shots/four/<ball>-<cam>/ (four.py makes the film), and one sheet a ball: shots/four/<ball>.png
// window.lot: which moves came, the contact, and the numbers of the meters. &seed= another passer's hand.
import * as THREE from "three";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { AirCam } from "@/components/rebuild/gameday/air-shot";
import { makeRng } from "@/lib/games/rng";
import { fightsOf } from "@/components/rebuild/gameday/air-pair";
import { FIGHTS } from "@/components/rebuild/gameday/two-up";
import { AirPractice, FOUR } from "@/lib/rebuild/play/air-practice";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
(globalThis as Any).__KEEP = true;
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|park|duel)$/.test(p)).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)) as Any;
const [W, H] = [844, 390], g = 1 / 60, st = new Stage(document.getElementById("c") as HTMLCanvasElement) as Any; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any, eye = st.look ?? st.composer, draw = eye.render.bind(eye);
const BALLS = Object.fromEntries((["shoulder", "high", "dive", "over"] as const).map((n, i) => [n, FOUR[i]!]));
const post = (c: HTMLCanvasElement, name: string) => new Promise<void>((ok) => c.toBlob(async (b) => (await fetch(`/shot?name=${name}`, { method: "POST", body: b! }), ok()), "image/png"));
const said: Any[] = [], use = Object.keys(BALLS).filter((k) => !q.get("only") || q.get("only")!.split(",").includes(k)); let clock = 0;
/** One ball, the computer's thumb. The same seed is the same ball. */
async function ball(name: string, seed: number, see?: (s: Any, i: number, before: () => void) => Promise<void> | void) {
  const [kind, mode] = BALLS[name]!, s = new AirPractice({ off: L(6), def: L(20), play: PASS_PLAYS[0]!, los: N("los", 25), rng: makeRng(500 + Object.keys(BALLS).indexOf(name) + (seed - 1) * 10) } as Any, mode, kind, N("side", 1) as 1, 0.5) as Any; if (q.get("feel")) s.feel = q.get("feel"); s.snap();
  let c: Any = null, went = false, moss = false, told = false, cutAt = 0, lungeAt = 0, where = "", yard = false; const all: string[] = [];
  // (&fight=twOne : that one of the fights for one ball, as if all the others had just been.)
  if (q.get("fight")) fightsOf(s.free).last = Object.values(FIGHTS).flatMap((k) => Object.values(k).flat()).map((x: Any) => x.join()).filter((x: string) => !x.startsWith(q.get("fight")!));
  for (let i = 0; i < 700 && !(s.endAt > 0 && s.t > (s.carry ? (s.carry.over ? s.carry.overAt : 1e9) : s.endAt) + 1.9); i++) {
    // (A right thumb, the same as scripts/air/four.ts.)
    const b = s.free.ball, m = s.wr;
    if (!s.end && b && !b.loose && !s.free.held) {
      const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 * s.way - m.y, d = Math.hypot(dx, dy), k = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
      if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * k, d < 0.12 ? 0 : (dy / d) * k);
      if (s.kind !== "shoulder" && left <= 0.27 && !went) (went = true), s.press(s.kind === "wide" ? "dive" : "jump");
    } else if (!s.end) s.thumb(0, 1); else if (q.get("cut") && s.carry && !s.carry.over && (cutAt > 0 || (lungeAt > 0 && s.free.t - lungeAt > 0.2))) (cutAt ||= s.free.t), s.thumb(s.free.t - cutAt < 0.7 ? -1 : -0.3, s.free.t - cutAt < 0.7 ? 0.1 : 1); else s.wr.stick = [0, s.wr.vy < 0 ? -0.8 : 0.8];
    s.step(g); const ev = s.events.splice(0) as string[]; if (!lungeAt && ev.some((e) => e.startsWith("air:lunge"))) lungeAt = s.free.t; for (const e of ev) if (/^air:(tackle|td):/.test(e) && s.cb) { const a = Math.abs(Math.atan2(Math.sin(Math.atan2(s.cb.x - s.wr.x, s.cb.y - s.wr.y) - s.wr.dir), Math.cos(Math.atan2(s.cb.x - s.wr.x, s.cb.y - s.wr.y) - s.wr.dir))); where = a > 2.2 ? "behind" : a < 0.8 ? "front" : "side"; yard = e.startsWith("air:td") && !s.wr.leap && Math.hypot(s.cb.x - s.wr.x, s.cb.y - s.wr.y) < 1.2; } if (N("lie", 0) && ev.some((e) => e.startsWith("air:tackle:"))) for (const m of [s.wr, s.cb, s.stops]) if (m?.ground) m.ground.at += N("lie", 0);
    // (&moss=1: as if the rules laid the beaten corner down, 1.5 seconds. &then=tackle or td: 0.7 seconds after the catch that word is said.)
    const cb = s.cb, won = s.wr.contact?.ends === "caught" || s.free.held === s.wr.id;
    if (q.get("moss") && cb?.contact && won) { cb.contact.after = "down"; if (cb.leap) moss = true; else if (moss) (moss = false), (cb.down = 1.5); }
    if (q.get("then") && s.end && !told && s.t > s.endAt + 0.35) { const m = s.wr, back = q.get("from") !== "side"; told = true; if (q.get("then") === "tackle") { Object.assign(cb, back ? { x: m.x + 0.2, y: m.y - 1.2 * s.way } : { x: m.x - 1.2, y: m.y + 0.2 }); ev.push(`air:tackle:${cb.id}:${m.id}`); } else { if (q.get("dance")) (st.rigs.get(m.id) as Any)?.show(q.get("dance"), { in: 0.12, out: 0.25, secs: 1.45 }); else ev.push(`air:ran:${m.id}:touchdown`); } }
    if (told) for (const m of [s.wr, ...(q.get("then") === "tackle" ? [cb] : [])]) Object.assign(m, { vx: 0, vy: 0, stick: [0, 0] }); clock += g; all.push(...ev.filter((e: string) => /^air:(hands|land|bump|up|tackle|ran|rise|cut|td|lunge)/.test(e)).map((e: string) => e.slice(4).replace(s.wr.id, "me").replace(s.cb?.id ?? "-", "him")));
    if (s.wr.contact) c = s.wr.contact;
    if (see) await see(s, i, () => st.events(s, ev));
  }
  return { s, c, all, cutAt, lungeAt, where, yard, end: s.end?.kind };
}
for (const name of use) {
  // The first ball of its kind that he catches.
  let seed = N("seed", 1), hit = await ball(name, seed); for (; seed < N("seed", 1) + N("tries", 40) && (hit.end !== "caught" || (q.get("yard") && !hit.yard) || (q.get("where") && hit.where !== q.get("where")) || (q.get("lunge") && !hit.lungeAt) || (q.get("cut") && !hit.all.some((e) => e.startsWith("cut"))) || (q.get("over") && !q.get("over")!.split(",").includes(hit.s.carry?.over))); ) hit = await ball(name, ++seed);
  const T0 = q.get("lunge") ? hit.lungeAt : q.get("cut") ? hit.cutAt : q.get("over") && hit.s.carry?.over ? hit.s.free.t - (hit.s.t - hit.s.carry.overAt) : (hit.c?.t ?? hit.s.endAt), sheet = Object.assign(document.createElement("canvas"), { width: 6 * W * 0.4, height: 4 * H * 0.4 }), x2 = sheet.getContext("2d")!;
  for (const [ci, cam] of (["game", "side"] as const).entries()) {
    st.airMen.clear(); const cams = new AirCam(); let n = 0, sn = 0, snap = 0, where = "", palm = [9, 9], bs = 0; const shown: string[] = [], was: (THREE.Vector3 | null)[] = BONES.map(() => null), v = new THREE.Vector3(); let bw: THREE.Vector3 | null = null;
    const then = await ball(name, seed, async (s, i, words) => {
      const m = s.wr, w = s.free, film = w.t >= T0 - N("before", 1.2) && w.t <= T0 + N("after", 1.6), take = film && i % 2 === 0, cell = Math.floor((w.t - (T0 - N("lead", 0.45))) / N("every", 0.12));
      words(); eye.render = take ? draw : () => undefined;
      if (cam === "game") st.aim(cams.shot(s, g, i === 0), g, i === 0);
      else st.aim({ fx: m.x, fy: m.y, back: N("back", 7.5), height: 1.9, ahead: 0, flip: false, lift: 0, speed: 99, orbit: (m.x > 26 ? 1 : -1) * N("orbit", Math.PI / 2), lookUp: 1.9 }, g, true);
      st.frame(s, kit, { clock, shake: 0, toGo: 0, side: "o", me: m.id, plain: true }, g); const r = st.rigs.get(m.id), T = r.tall; if (r.doing && shown.at(-1) !== r.doing) shown.push(r.doing);
      if (take) { if (q.get("film")) await post(st.renderer.domElement, `four/${name}-${cam}/${String(n).padStart(3, "0")}`); n++; }
      if (take && cell >= sn && sn < 12) { const X = (sn % 6) * W * 0.4, Y = (ci * 2 + Math.floor(sn / 6)) * H * 0.4; x2.drawImage(st.renderer.domElement, X, Y, W * 0.4, H * 0.4); x2.fillStyle = "#fff"; x2.font = "12px sans-serif"; x2.fillText(`${cam} ${(w.t - T0).toFixed(2)} ${r.doing || "-"}`, X + 4, Y + 13); sn++; }
      // THE METERS. How far the fastest joint gets in one picture beyond where he himself went (heights), the ball too; and both palms from the ball at the contact.
      BONES.forEach((b, bi) => { r.ath.bones[bi].getWorldPosition(v).sub(r.root.position).divideScalar(T); const o = was[bi]; if (o && film) { const d = v.distanceTo(o); if (d > snap) (snap = d), (where = `${b} ${(w.t - T0).toFixed(2)} ${r.doing}`); } was[bi] = v.clone(); });
      if (w.ball && film) { const p = st.ball.position.clone(); if (bw) { const d = p.distanceTo(bw) - Math.hypot(w.ball.vx, w.ball.vy, w.ball.vz) * g; if (d > bs) bs = d; } bw = p; }
      if (Math.abs(w.t - T0) < g * 0.6) palm = [0, 1].map((h) => { r.ath.palm(h, v); return +v.distanceTo(st.ball.position).toFixed(3); });
    });
    const c = hit.c; said.push({ ball: name, seed, cam, end: then.end, words: then.all, shown, contact: c && { stance: c.stance, way: c.way, height: c.height, side: c.side, at3: [c.at3.ahead, c.at3.right, c.at3.high].map((x: number) => +x.toFixed(2)), before: +(c.t - c.at).toFixed(2), hands: c.hands }, "palms to the ball's middle at the contact, yards": palm, "fastest joint in one picture": +snap.toFixed(3), where, "ball jumps, yards": +bs.toFixed(2), pictures: n });
  }
  await post(sheet, `four/${name}`);
}
(window as Any).lot = said; document.title = "done";
