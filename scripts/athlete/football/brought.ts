// Who is brought down how in the Lot's games, by whole games of a made-up thumb: brought.html?arcade=1&game=two|lot&n=20&from=0 (away.ts runs it on GitHub). window.lot: every tackle and every beaten
// man as he was SEEN (the move, never what was asked for), how often the same came twice running, who went farther in one picture than he ran, and who lay off the field or past a line he didn't reach.
// &only=tkFront1,tkHit &every=0.2: only these, so often. &sheet=8: the first so many tackles as rows of pictures from the game's camera, shots/tk/<save>.png
import * as THREE from "three";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import { LotGame } from "@/lib/park/football/lot/game";
import { lotThumb } from "@/lib/park/football/lot/thumb";
import { newDrive, driveAfter, twoOnTwo, type Drive } from "@/lib/park/football/two/drive";
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { Person } from "@/lib/rebuild/play/people";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
let luck = 7; Math.random = () => (luck = (luck * 16807) % 2147483647) / 2147483647;
(globalThis as Any).__KEEP = true; (globalThis as Any).__FILE = await (await fetch("/rebuild-data/nfl.v7.json")).text();
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d), two = q.get("game") !== "lot", g = 1 / 60;
setParkField("lot");
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d"), { L, play } = await import("../../air/feel"), { down } = await import("../../air/two");
// (All the moves at once: the games are played without a pause, nothing could come meanwhile.)
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|duel)$/.test(p)).map((p) => want(p as PackId))]); await stageReady();
const sheet = N("sheet", 0), [W, H] = sheet ? [844, 390] : [422, 195], st = new Stage(document.getElementById("c") as HTMLCanvasElement) as Any; st.resize(W, H, 1);
const eye = st.look ?? st.composer, draw = eye.render.bind(eye); if (!q.get("draw")) eye.render = () => undefined;
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "LOT" } as Any, v = new THREE.Vector3();
const said: Record<string, number> = {}, seen: Record<string, number> = {}, beaten: Record<string, number> = {}, order: string[] = [], leaps: string[] = [], off: string[] = [], why: Record<string, number> = {}; let twice = 0, clock = 0, downs = 0, pictures = 0;
const add = (o: Record<string, number>, k: string) => void (o[k] = (o[k] ?? 0) + 1), hips = new Map<string, THREE.Vector3>(), was = new Map<string, string>();
const TACKLE = /^(ly|tk(?!Wh|Ready|Low|Square)|sack|ko(?!U|Flex|Stare|Truck)|rbDrag)/, BEATEN = /^(ls|adStumble|tkWh|miss|lnShed|dbLost|pkUnder|koTruck)/;
const cols = 9, CW = 220, CH = 170, pic = Object.assign(document.createElement("canvas"), { width: cols * CW, height: Math.max(1, sheet) * CH }), x2 = pic.getContext("2d")!; const runs: Record<string, number> = {}; let had: { he: string; by: string; name: string; near: number } | null = null; const rooms: Record<string, number[]> = {}; const parts = new Map<string, THREE.Vector3[]>(), quick: Record<string, number[]> = {}; let fence: { id: string; name: string; x: number; out: number } | null = null; const fences: { name: string; x: number; out: number }[] = []; let row = 0, shot: { id: string; name: string; at: number; n: number } | null = null;
/** One step of a game: what it says, and what is seen. */
function look(s: Any, ev: string[]) {
  // (&qb=1: the quarterback instead, from the snap on.)
  if (q.get("qb") && !shot && row < sheet && s.phase === "live" && s.t < 0.05 && s.o.play.kind !== "run") shot = { id: s.qb.id, name: "qb", at: clock, n: 0 };
  for (const e of ev) { const m = /^(air:(tackle|cut|lunge|td)|beat|broken|run$|pass$|sack|ko)/.exec(e); if (m) add(said, m[0] + (e.endsWith(":low") ? ":low" : "")); }
  st.events(s, two ? ev.filter((e) => /^air:(lunge|cut|tackle|ran|td):/.test(e)) : ev);
  const f = s.byId.get(s.ball.held) ?? s.qb; st.aim({ fx: f.x, fy: f.y + 3, back: 11, height: 5, ahead: 2, flip: false, lift: 0, speed: 99, orbit: 0, lookUp: 1.4 }, g, clock === 0);
  const take = shot && clock - shot.at >= shot.n * N("every", 0.14); if (take) eye.render = draw;
  st.frame(s, kit, { clock: (clock += g), shake: 0, toGo: two ? 0 : 75 - s.o.los > 0 ? 75 - s.o.los : 0, side: "o", me: s.me?.id ?? s.qb.id, plain: true }, g); pictures++;
  if (take && shot) {
    const r = st.rigs.get(shot.id); r.ath.bones[0].getWorldPosition(v); st.camera.updateMatrixWorld(); v.project(st.camera); const cx = ((v.x + 1) / 2) * W, cy = ((1 - v.y) / 2) * H;
    x2.drawImage(st.renderer.domElement, Math.max(0, Math.min(W - CW, cx - CW / 2)), Math.max(0, Math.min(H - CH, cy - CH / 2)), CW, CH, shot.n * CW, row * CH, CW, CH); x2.fillStyle = "#fff"; x2.font = "12px sans-serif"; x2.fillText(`${shot.name} ${(clock - shot.at).toFixed(2)}`, shot.n * CW + 4, row * CH + 13);
    eye.render = () => undefined; if (++shot.n >= cols) (shot = null), row++;
  }
  // (How far any joint of the man who goes down is over the side line, at the worst.)
  if (fence && st.rigs.get(fence.id)?.doing === fence.name) for (const b of st.rigs.get(fence.id).ath.bones) { b.getWorldPosition(v); const x = v.x + FIELD_W / 2; fence.out = Math.max(fence.out, -x, x - FIELD_W); } else fence = null;
  // (Getting up: how near his chest comes to the chest of the man who had him, once he is off the grass. `had` = that man, by the move.)
  if (fence && !had) { const f1 = fence; for (const [id, r] of st.rigs) if (id !== f1.id && r.doing === `${f1.name}b`) had = { he: f1.id, by: id, name: f1.name, near: 9 }; }
  if (had && !(st.rigs.get(had.he)?.ath && st.rigs.get(had.by)?.ath)) had = null;
  if (had) { const [r1, r2] = [st.rigs.get(had.he), st.rigs.get(had.by)]; if (/^up/.test(r1.doing) && r1.upright) had.near = Math.min(had.near, r1.chest(new THREE.Vector3()).distanceTo(r2.chest(new THREE.Vector3()))); if (!/^(up|ly|tk)/.test(r1.doing) || s.phase === "pre") { if (had.near < 9) (rooms[had.name] ??= []).push(+had.near.toFixed(1)); had = null; } }
  for (const e of s.ents) {
    const r = st.rigs.get(e.id); if (!r?.ath) continue;
    const p = r.ath.bones[0].getWorldPosition(new THREE.Vector3()), o = hips.get(e.id), d = o ? Math.hypot(p.x - o.x, p.z - o.z) - Math.hypot(e.vx, e.vy) * g : 0, had = was.get(e.id) ?? ""; hips.set(e.id, p); was.set(e.id, r.doing);
    // (His head, and the quickest hand or foot, as a tackle begins and while it lasts: yards in one picture, his running taken off.)
    { const hs = [4, 9, 15, 19, 23].map((b) => r.ath.bones[b].getWorldPosition(new THREE.Vector3())), w = parts.get(e.id), run = Math.hypot(e.vx, e.vy) * g; parts.set(e.id, hs);
      if (w && s.t > 0.3 && /^(ly|tk|up)/.test(r.doing)) { const t1 = hs.map((h, k) => h.distanceTo(w[k]!) - run), o1 = (quick[r.doing] ??= [0, 0]); o1[0] = Math.max(o1[0]!, +t1[0]!.toFixed(2)); o1[1] = Math.max(o1[1]!, +Math.max(...t1.slice(1)).toFixed(2)); } }
    if (d > 0.45 && r.doing && s.t > 0.3) leaps.push(`${d.toFixed(2)} ${r.doing || "-"} <${had || "-"} ${r.through.toFixed(2)}`);
    if (r.doing === had || !r.doing) continue;
    if (BEATEN.test(r.doing)) add(beaten, r.doing);
    if (/^(juke|spin|hurdle|truck|stiff|pkOver)/.test(r.doing)) add(runs, r.doing);
    // (The runner's own: …b, …c, …d are the men who have him.)
    if (TACKLE.test(r.doing) && !/[a-z0-9][bcd]$/.test(r.doing)) {
      add(seen, r.doing + ([...st.rigs.values()].some((x: Any) => x.doing === `${r.doing}c`) ? "+c" : "")); if (order.at(-1) === r.doing) twice++; order.push(r.doing);
      fence = { id: e.id, name: r.doing, x: e.x, out: 0 }; fences.push(fence);
      // (&edge=1: only the ones beside the fence.)
      if (sheet && !q.get("qb") && !shot && row < sheet && (!q.get("only") || q.get("only")!.split(",").includes(r.doing)) && (!q.get("edge") || Math.min(e.x, FIELD_W - e.x) < 3)) shot = { id: e.id, name: r.doing, at: clock, n: 0 };
      off.push(`${r.doing}|${e.id}|${s.o.los}|${downs}`);
    }
  }
}
/** Where the last one lies now that it is over. */
function lies(s: Any) {
  const o = off.at(-1); if (!o || !o.endsWith(`|${downs}`)) return; const [id, who] = o.split("|"), h = st.rigs.get(who!)?.hipsAt(), e = s.byId.get(who); if (!h || !e) return;
  const line = two ? s.goal : 100 - s.o.los, mid = two ? 99 : 75 - s.o.los, td = two ? s.carry?.over === "touchdown" : s.result?.td, hd = st.rigs.get(who!).ath.bones[4].getWorldPosition(new THREE.Vector3()), bad = [h.x < 0.2 || h.x > FIELD_W - 0.2 ? "off the field" : "", !td && e.y < line - 0.2 && Math.max(h.y, -hd.z) > line ? `over the goal, he was ${(line - e.y).toFixed(1)} short` : !td && e.y > line - 6 && e.y < line ? "near the goal, short of it" : "", !two && e.y < mid - 0.2 && h.y > mid + 0.3 ? "past the middle" : ""].filter(Boolean).join(" ");
  if (bad) add(why, `${id}: ${bad}`); add(why, `lies ${Math.round(h.y - e.y)} yd past`);
}
if (two) for (let k = N("from", 0); k < N("from", 0) + N("n", 20); k++) {
  let d: Drive = { ...newDrive(), n: k, tds: k % 5 };
  for (let i = 0; !d.over && i < 6; i++) {
    const s = down(twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(k * 97 + d.down * 13 + 3) } as Any, d, "B"), (["average", "good", "random"] as const)[k % 3]!, k * 7 + d.down, (x) => look(x, x.events.splice(0))) as Any;
    lies(s); downs++; const a = driveAfter(d, s); if (!a) break; d = a;
  }
} else for (let k = N("from", 0); k < N("from", 0) + N("n", 4); k++) {
  const team = FOOTBALL_TEAMS[k % FOOTBALL_TEAMS.length]!.id, game = new LotGame(team, mixSeed(41, `${team}${k}`), undefined, (k & 1) as 0 | 1) as Any, person = new Person("average", makeRng(mixSeed(k, "person"))), rng = makeRng(mixSeed(k, "thumb")), calls = makeRng(mixSeed(k, "calls"));
  for (let n = 0; !game.over && n < N("downs", 30); n++) {
    if (game.choosing) game.tryFor(1);
    const d = game.start(game.ours ? { play: (["cross", "deep", "flood", "pitch"] as const)[calls.int(4)]!, mine: n % 2 === 0 } : undefined), sim = d.down.sim; person.newDown(); sim.snap();
    for (let i = 0; i < 60 * 20 && !sim.result; i++) { lotThumb(game, person, rng); game.step(); look(sim, sim.events.splice(0)); }
    for (let i = 0; i < 75; i++) { if (i === 66) lies(sim); game.step(); look(sim, sim.events.splice(0)); }
    downs++; if (!sim.result) break; game.finish();
  }
}
if (sheet) await fetch(`/shot?name=tk/${q.get("save") ?? "brought"}`, { method: "POST", body: await new Promise<Blob>((ok) => pic.toBlob((b) => ok(b!), "image/png")) });
const top = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]));
(window as Any).lot = { game: two ? "two" : "lot", downs, pictures, said, tackles: order.length, twice, seen: top(seen), beaten: top(beaten), runs: top(runs), why: top(why), edge: fences.filter((f) => Math.min(f.x, FIELD_W - f.x) < 3).map((f) => `${f.name} at ${Math.min(f.x, FIELD_W - f.x).toFixed(1)}: ${f.out.toFixed(2)} over`), rooms, heads: Object.fromEntries(Object.entries(quick).filter(([, v1]) => v1[0]! > 0.35 || v1[1]! > 0.7)), leaps: leaps.length, far: leaps.sort().reverse().slice(0, 3) }; document.title = "done";
