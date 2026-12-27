// Park football's throws (and catches) in real downs at the Lot, in street clothes: lot-film.html?arcade=1&tag=a&only=sling,leap
// Each row: a down where the passer does what a thumb would do (rolls out, waits for the rusher, dumps it short); on top close by, below the game's own camera.
// -> shots/lot/<tag>-<name>.png ; window.lot says which throw came up, how near his hand the ball was as it left, and how long that took.
import * as THREE from "three";
import { kitFor } from "@/components/rebuild/gameday/draw";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { dressGame, loadStreet } from "@/components/park/clothes/wear";
import { FOOTBALL_OUTFITS, footballOutfits } from "@/components/park/clothes/football-outfits";
import { setParkField } from "@/lib/park/field";
import { LotGame } from "@/lib/park/football/lot/game";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
(globalThis as Any).__KEEP = true;
setParkField("lot");
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d), tag = q.get("tag") ?? "a", team = q.get("team") ?? "night";
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), loadStreet(1), loadStreet(2), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && p !== "nfl-pregame").map((p) => want(p as PackId))]);
await stageReady();
const [W, H] = [844, 390], g = 1 / 60, st = new Stage(document.getElementById("g") as HTMLCanvasElement) as Any;
st.resize(W, H, 2);
const US = { name: "Your five", nick: "You", ab: "YOU", c: "#1d5fd0", c2: "#f4f5f7" } as Any;
const eye = st.look ?? st.composer, draw = eye.render.bind(eye);
const far = (a: Any, b: Any) => Math.hypot(a.x - b.x, a.y - b.y);
/** What the thumb does, each sixtieth: true once it has thrown. */
type Thumb = (sim: Any, t: number) => boolean;
const to = (sim: Any, f: (m: Any) => boolean, kind = "bullet") => { const m = sim.targets.filter(f).sort((a: Any, b: Any) => far(b, sim.qb) - far(a, sim.qb))[0]; if (!m) return false; sim.throwTo(m.id, kind === "touch" ? 0.3 : 0.1); return !!sim.ball.air; };
const front = (sim: Any) => Math.min(9, ...sim.ents.filter((e: Any) => e.side === "d" && e.pose !== "down" && Math.abs(e.x - sim.qb.x) < Math.abs(e.y - sim.qb.y)).map((e: Any) => far(e, sim.qb)));
/** Throws to one man after another, sooner and later: `seed` says to whom and when. */
let turnOf = 0;
const any = (plays: string): { play: string; do: Thumb } => ({ play: plays, do: (s, t) => { const m = s.targets[turnOf % s.targets.length]; return t > 0.9 + (turnOf % 5) * 0.3 && !!m && (s.throwTo(m.id, [0.1, 0.3, 0.6][turnOf % 3]), !!s.ball.air); } });
const CASES: Record<string, { play: string; id: string; do: Thumb }> = {
  over: { ...any("deep"), id: "ctLotOver" }, fence: { ...any("flood"), id: "ctLotFence" }, pop: { ...any("cross"), id: "ctLotPop" }, here: { ...any("deep"), id: "clLotHere" }, dust: { ...any("deep"), id: "clLotDust" },
  sling: { play: "flood", id: "thRunSling", do: (s, t) => (s.moveQb(t > 0.35 ? 1 : 0, 0), t > 1.25 && to(s, (m) => m.x > s.qb.x - 2)) },
  across: { play: "cross", id: "thRunAcross", do: (s, t) => (s.moveQb(t > 0.35 ? 1 : 0, 0), t > 1.35 && to(s, (m) => m.x < s.qb.x - 4)) },
  left: { play: "cross", id: "thRunAcross", do: (s, t) => (s.moveQb(t > 0.35 ? -1 : 0, 0), t > 1.35 && to(s, (m) => m.x > s.qb.x - 6)) },
  leap: { play: "cross", id: "thLeap", do: (s, t) => { const d = front(s); return ((d < 2.5 && d > 1.3) || t > 4) && to(s, (m) => far(m, s.qb) > 9); } },
  peekR: { play: "flood", id: "thPeekR", do: (s, t) => t > 0.55 && to(s, (m) => m.x > s.qb.x + 3 && far(m, s.qb) < 12.5) },
  peekL: { play: "flood", id: "thPeekL", do: (s, t) => t > 0.8 && to(s, (m) => m.x < s.qb.x - 3 && far(m, s.qb) < 12.8) },
  // (On fire, and he goes over the first man who stands before him. The word is said by hand 8 frames after the jump, if the rules don't.)
  head: { play: "pitch", id: "pkOver", do: (s) => { s.lit.o = true; return false; } },
  pitch: { play: "pitch", id: "qbPitchLot", do: () => false }, pitchOld: { play: "pitch", id: "qbPitch", do: () => false },
};
let clock = 0, sprung = -1, whom = "";
function leap(s: Any, k: number) {
  if (k === 0) (sprung = -1), (whom = ""); s.lit.o = true; const c = s.phase === "run" && !s.result ? s.carrier() : null; if (!c) return;
  if (sprung < 0) { const f = s.ents.filter((e: Any) => e.side === "d" && e.pose !== "down" && e.stun <= 0 && !e.blk).map((e: Any) => [far(e, c), e]).sort((a: Any, b: Any) => a[0] - b[0])[0]; if (f && f[0] < 3.4 && (f[1].y - c.y) > 0.5 && c.pose !== "down") (sprung = k), (whom = f[1].id), s.events.push("hurdle"); }
  const f = whom && s.byId.get(whom); if (f && k - sprung < 60) { f.stun = 1.3; f.vx = f.vy = 0; }
  if (f && k === sprung + 16) s.events.push(`beat:hurdle:${c.id}:${whom}:2`);
}
/** (The game plays the ordinary pitch at the Lot. `pitch` films the Lot's own in its place, `pitchOld` the ordinary one.) */
let swap = false;
const aim = (c: Any, snap: boolean) => st.aim({ flip: false, lift: 0, speed: 6, orbit: 0, ...c }, g, snap);
const wide = (s: Any) => (s.phase === "air" ? { fx: s.ball.x + (s.ball.air.x1 - s.ball.x) * 0.5, fy: s.ball.y + (s.ball.air.y1 - s.ball.y) * 0.5 - 3, back: 12.5, height: 8.6, ahead: 8 } : s.phase === "run" ? { fx: s.ball.x, fy: s.ball.y, back: 10, height: 6.4, ahead: 7 } : { fx: s.qb.x, fy: s.qb.y, back: 13.5, height: 9.4, ahead: 9 });
const said: Any[] = [], v = new THREE.Vector3();
const his = (s: Any, id: string) => s.ents.map((e: Any) => st.rigs.get(e.id)).find((r: Any) => r?.doing === id);
/** One down; `see` gets every frame. The same seed is the same down. */
function down(c: (typeof CASES)[string], seed: number, see: (s: Any, t: number, over: Any, kit: Any) => boolean | void) {
  const game = new LotGame(team, seed); let guard = 0; turnOf = seed;
  while (!game.ours && guard++ < 40) { const d = game.start(); d.down.sim.snap(); for (let k = 0; k < 1500 && !d.down.sim.result; k++) game.step(); game.finish(); }
  const d = game.start({ play: c.play, mine: true } as Any), s = d.down.sim as Any, over = () => ({ clock, shake: 0, toGo: 10, side: "o", plain: false });
  const them = { name: game.team.name, nick: game.team.name, ab: game.team.ab, c: game.team.c, c2: game.team.c2 } as Any, kit = kitFor(US, them);
  const dress = dressGame(footballOutfits(team, s.ents.filter((e: Any) => e.side === "o").map((e: Any) => ({ id: e.id })), FOOTBALL_OUTFITS[team === "keys" ? "night" : "keys"]![0]!)); dress.on(); swap = c.id === "qbPitchLot";
 
  let t = 0, thrown = c.play === "pitch";
  const mine = () => {
    for (const r of st.rigs.values()) if (!(r as Any).swaps) { const show = (r as Any).show.bind(r); (r as Any).swaps = true; (r as Any).show = (id: string, o: Any) => show(swap && id === "qbPitch" ? "qbPitchLot" : id, o); }
  };
  const frame = () => { clock += g; mine(); st.events(s, s.events.splice(0)); aim(wide(s), t === 0); st.frame(s, kit, over(), g); };
  for (let k = 0; k < 50; k++) frame();
  s.snap();
  for (let k = 0, over2 = 0; k < 700 && over2 < N("after", 200); k++) { if (s.result) over2++; if (!thrown && s.phase === "live") thrown = c.do(s, t); if (c.id === "pkOver") leap(s, k); game.step(); frame(); t += g; if (see(s, t, over(), kit) === true) break; }
  dress.off();
}
for (const [name, c] of Object.entries(CASES)) {
  if (q.get("only") && !q.get("only")!.split(",").includes(name)) continue;
  // (What a man does after a catch goes by what else he has done: the second time round it may not come. Then the next down is filmed.)
  let hit = -1, filmed = 0; const came: string[] = [];
  for (let seed = N("seed", 1); seed < N("seed", 1) + N("tries", 14) && !filmed; seed++) { hit = -1;
    let id = ""; eye.render = () => undefined;
    down(c, seed, (s) => { if (/^(c[tl]|pk)/.test(c.id)) { const r = his(s, c.id); if (r) id = c.id; return !!r; } const r = st.rigs.get(s.qb.id); if (/^(th|qbPitch)/.test(r?.doing ?? "")) { id = r.doing; return true; } return s.phase === "run" && c.play !== "pitch"; });
    came.push(id || "-"); if (id === c.id) hit = seed;
    await new Promise((ok) => setTimeout(ok));
    if (hit < 0) continue;
  const cols = 10, sheet = Object.assign(document.createElement("canvas"), { width: cols * 190, height: 2 * 230 }), x = sheet.getContext("2d")!;
  const gaps: number[] = []; let man: Any = null, t0 = -1, n = 0, m = 0, left = -1, gap = 9; const every = N("every", c.id.startsWith("cl") ? 0.17 : c.id.startsWith("ct") ? 0.115 : 0.055);
  down(c, hit, (s, t, over, kit) => {
    const r = /^(c[tl]|pk)/.test(c.id) ? (man ??= his(s, c.id)) : st.rigs.get(s.qb.id); if (t0 < 0 && r && /^(th|qbPitch|c[tl]Lot|pkOver)/.test(r.doing)) t0 = t;
    if (t0 < 0) return;
    // (When it has left his hand, and how far from it it was the frame before.)
    const d = Math.min(...[0, 1].map((i) => r.ath.palm(i, v).distanceTo(st.ball.position)));
    if (t - t0 < 0.4) gaps.push(+d.toFixed(2));
    if (left < 0) { if (d > 0.75) left = t - t0; else gap = d; }
    if (n < cols && t >= t0 + n * every - 1e-6) {
      eye.render = draw; aim({ fx: r.spot[0], fy: r.spot[1], back: N("back", 5.4), height: 2.6, ahead: 0, lookUp: 1.3, speed: 99, orbit: N("orbit", Math.PI - 0.7) }, true); st.frame(s, kit, over, 0);
      x.drawImage(st.renderer.domElement, (W * 2 - 2 * 323) / 2, 0, 646, 780, n * 190, 0, 190, 229); x.fillStyle = "#fff"; x.font = "12px sans-serif"; x.fillText(`${(t - t0).toFixed(2)} ${r.doing}`, n * 190 + 4, 14); n++; eye.render = () => undefined; aim(wide(s), true);
    }
    if (m < 4 && t >= t0 + m * 0.28 - 1e-6) { eye.render = draw; aim(wide(s), true); st.frame(s, kit, over, 0); x.drawImage(st.renderer.domElement, 0, 0, W * 2, H * 2, m * 475, 232, 473, 219); m++; eye.render = () => undefined; }
    return n >= cols && m >= 4;
  });
  if (!n) continue;
  await fetch(`/shot?name=lot/${tag}-${name}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!), "image/png")) });
  said.push({ name, seed: hit, came, ...(c.play === "pitch" ? { "each sixtieth": gaps } : {}), "leaves after": +left.toFixed(2), "ball from his palm then, yards": +gap.toFixed(2) });
    filmed = n;
  }
  if (!filmed) said.push({ name, "never filmed": true, came });
}
(window as Any).lot = said; document.title = "lot done";
