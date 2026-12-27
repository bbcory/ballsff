// Who is brought down how in the Lot's games, by whole games of a made-up thumb: brought.html?arcade=1&game=two|lot|career&n=20&from=0 (away.ts runs it on GitHub). window.lot: every tackle and every beaten
// man as he was SEEN (the move, never what was asked for), how often the same came twice running, who went farther in one picture than he ran, and who lay off the field or past a line he didn't reach.
// &only=tkFront1,tkHit &every=0.2: only these, so often. &sheet=8: the first so many tackles as rows of pictures from the game's camera, shots/tk/<save>.png
import * as THREE from "three";
import { BI } from "@/components/rebuild/athlete/athlete";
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
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d), school = q.get("game") === "career", two = !school && q.get("game") !== "lot", g = 1 / 60;
if (!school) setParkField("lot");
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d"), { L, play } = await import("../../air/feel"), { down } = await import("../../air/two"), { coverDown } = await import("../../air/two-cover");
// (All the moves at once: the games are played without a pause, nothing could come meanwhile.)
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|duel)$/.test(p)).map((p) => want(p as PackId))]); await stageReady();
const sheet = N("sheet", 0), [W, H] = q.get("tall") ? [390, 844] : sheet || q.get("film") ? [844, 390] : [422, 195], st = new Stage(document.getElementById("c") as HTMLCanvasElement) as Any; st.resize(W, H, 1); st.career = school; /* (&off=1: without the step aside in the crowd, as it was.) */ st.twoPhones = !!q.get("off"); /* (&stay=1: the camera stays where it was after a tackle.) */ if (q.get("stay")) st.spyPile = () => undefined;
const eye = st.look ?? st.composer, draw = eye.render.bind(eye); if (!q.get("draw")) eye.render = () => undefined;
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "LOT" } as Any, v = new THREE.Vector3();
const said: Record<string, number> = {}, seen: Record<string, number> = {}, beaten: Record<string, number> = {}, order: string[] = [], leaps: string[] = [], off: string[] = [], why: Record<string, number> = {}; let twice = 0, clock = 0, downs = 0, pictures = 0;
const add = (o: Record<string, number>, k: string) => void (o[k] = (o[k] ?? 0) + 1), hips = new Map<string, THREE.Vector3>(), was = new Map<string, string>();
const TACKLE = /^(ly|tk(?!Wh|Ready|Low|Square)|sack|ko(?!U|Flex|Stare|Truck)|rbDrag)/, BEATEN = /^(ls|adStumble|tkWh|miss|lnShed|dbLost|pkUnder|koTruck)/;
const cols = 9, CW = 220, CH = 170, pic = Object.assign(document.createElement("canvas"), { width: cols * CW, height: Math.max(1, sheet) * CH }), x2 = pic.getContext("2d")!; const runs: Record<string, number> = {}; let had: { he: string; by: string; name: string; near: number } | null = null; const rooms: Record<string, number[]> = {}; const parts = new Map<string, THREE.Vector3[]>(), quick: Record<string, number[]> = {}; let fence: { id: string; name: string; x: number; out: number } | null = null; const fences: { name: string; x: number; out: number }[] = []; let toGo = 10, row = 0, shot: { id: string; name: string; at: number; n: number } | null = null;
// (&apart=1: after a tackle, does anybody else stand or walk in somebody? From the drawn poses, Football catch animations' measure (zz-film.ts): a third man's foot nearer than 0.35 yards, or his
// hips nearer than 0.45, to the line from head to feet of a man who is down; or two who stand with their hips nearer than 0.6. One picture of it is enough for a tackle to count.)
const LYING = /^(ly|tk(?!Wh|Ready|Low|Square)|ls|ko(?!Flex|Stare)|sack|up|clFlat)/, crowd = { tackles: 0, bad: 0, frames: 0, badFrames: 0, held: 0, /** Tackles with more than a tenth of a second of it. */ seen: 0, first: [] as number[], kinds: {} as Record<string, number>, at: {} as Record<string, number>, who: {} as Record<string, number>, off: {} as Record<string, number>, say: [] as string[] };
// (&crowd={"lying":1.3}: other widths and speeds, to try.)
if (q.get("crowd")) Object.assign((await import("@/components/rebuild/gameday/crowd")).CROWD, JSON.parse(q.get("crowd")!));
let pile: { two: Set<string>; at: number; bad: boolean; of: Any; n: number } | null = null;
function apart(s: Any) {
  if (!pile || pile.of !== s) return;
  const t = clock - pile.at, men: Any[] = [];
  for (const e of s.ents) { const r = st.rigs.get(e.id); if (!r?.ath) continue; const at = (i: number) => (r.ath.bones[i].getWorldPosition(v), { x: v.x, y: -v.z }), f1 = at(BI.footp), f2 = at(BI.footn); men.push({ e, r, down: LYING.test(r.doing), hips: at(0), head: at(BI.head), feet: [f1, f2], mid: { x: (f1.x + f2.x) / 2, y: (f1.y + f2.y) / 2 } }); }
  const seg = (p: Any, a: Any, b: Any) => { const vx = b.x - a.x, vy = b.y - a.y, q1 = vx * vx + vy * vy || 1, k = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / q1)); return Math.hypot(p.x - a.x - vx * k, p.y - a.y - vy * k); };
  let bad = false;
  for (const u of men) {
    if (pile.two.has(u.e.id)) continue;
    // (&who=ring: who stands nearer than 1.6 yards to the two, once there has been time to step out.)
    if (q.get("who") === "ring" && !u.down && t > 0.6 && t < 1.3) for (const d of men) if (pile.two.has(d.e.id) && d.down) { const f1 = seg(u.hips, d.head, d.mid); if (f1 < 1.6) { add(crowd.who, `${(u.r.lock ? `[${u.r.lock.id}]` : "") + (u.r.doing || "-").replace(/\d+[LR]?$/, "")}${u.r.rooted ? "*" : ""}`); if (!crowd.say.some((x) => x.startsWith(`${crowd.tackles} ${u.e.id}`))) crowd.say.push(`${crowd.tackles} ${u.e.id} t${t.toFixed(2)} ${u.r.doing || "-"}${u.r.rooted ? "*" : ""} far ${f1.toFixed(2)} step ${(u.r.step1 as number[]).map((x) => x.toFixed(1))} v ${Math.hypot(u.e.vx, u.e.vy).toFixed(1)} lock ${u.r.lock?.foe ?? "-"} from side ${Math.min(u.hips.x + FIELD_W / 2, FIELD_W / 2 - u.hips.x).toFixed(1)}`); } }
    for (const d of men) {
      if (d === u) continue;
      const is = d.down ? u.feet.some((f: Any) => seg(f, d.head, d.mid) < 0.35) || seg(u.hips, d.head, d.mid) < 0.45 : !u.down && Math.hypot(d.hips.x - u.hips.x, d.hips.y - u.hips.y) < 0.6;
      if (!is) continue;
      // (Two who have hold of each other are meant to touch: a block, a pancake, hands on a man at the line. Counted by itself.)
      const n9 = [u.r.doing, d.r.doing].sort((a: string, b: string) => a.length - b.length), held = u.e.blk === d.e.id || d.e.blk === u.e.id || u.r.lock?.foe === d.e.id || d.r.lock?.foe === u.e.id || (!!n9[0] && n9[1] === `${n9[0]}b`) || (/^(bx|rx)/.test(u.r.doing) && /^(bx|rx)/.test(d.r.doing));
      if (held) { crowd.held++; continue; }
      bad = true;
      const mate = u.e.side === d.e.side ? "own" : "other", lock = u.e.blk === d.e.id || d.e.blk === u.e.id || u.r.lock?.foe === d.e.id || d.r.lock?.foe === u.e.id ? " locked" : "";
      add(crowd.kinds, `${u.down ? "down" : "up"} on ${pile.two.has(d.e.id) ? "pile" : d.down ? "down" : "up"} ${mate}${lock}`), add(crowd.at, `${Math.floor(t / 0.2) / 5}`);
      if (q.get("who") && q.get("who") !== "ring" && t < N("until", 9) && t >= N("since", 0)) { const n1 = (m: Any) => (m.r.lock ? `[${m.r.lock.id}]` : "") + (m.r.doing || "-").replace(/\d+[LR]?$/, "") + (m.r.rooted ? "*" : "") + (Math.hypot(...(m.r.step1 as [number, number])) > 0.1 ? "~" : ""); const st1 = u.r.step1 as [number, number], sp = [u.hips.x + FIELD_W / 2, u.hips.y], dd = seg(u.hips, d.head, d.mid); add(crowd.who, `${n1(u)} on ${n1(d)}`); if (!crowd.say.some((x) => x.startsWith(`${crowd.tackles} `))) crowd.say.push(`${crowd.tackles} t${t.toFixed(2)} ${n1(u)} on ${n1(d)}: hips ${dd.toFixed(2)} step ${Math.hypot(...st1).toFixed(1)} v ${Math.hypot(u.e.vx, u.e.vy).toFixed(1)} ${u.e.role}/${d.e.role} rule ${Math.hypot(sp[0]! - u.e.x, sp[1]! - u.e.y).toFixed(1)}${u.r.rooted ? "" : ` ${st1.map((x) => x.toFixed(1))}`}`); const far = Math.round(Math.hypot(u.r.spot[0] - (u.hips.x + FIELD_W / 2), u.r.spot[1] - u.hips.y) * 4) / 4; add(crowd.off, `${far}`); }
    }
  }
  crowd.frames++; if (bad && ++pile.n === 6) crowd.seen++; if (bad) { crowd.badFrames++; if (!pile.bad) (pile.bad = true), crowd.bad++, crowd.first.push(+t.toFixed(2)); }
}
// (&steps=1: how far does any man go in one picture, as he is drawn, beyond his running by the rules; and is anybody drawn over a line who isn't by the rules. Not in the first pictures of a down: there is a cut.)
const jumps = { pictures: 0, over30: 0, over50: 0, plays: {} as Record<string, number>, most: 0, top: [] as { d: number; say: string }[], outMen: 0, outMost: 0, outSay: [] as string[], tackler: [] as number[] }, wasAt = new Map<string, { x: number; y: number }>(); const hits9 = { of: null as Any, way: new Map<string, number[]>(), now: new Map<string, number>(), gap: new Map<string, number>(), far: [] as number[] }; let stepOf: Any = null, stepN = 0, counted9: Any = null;
function steps(s: Any) {
  if (stepOf !== s) (stepOf = s), (stepN = 0), wasAt.clear(), hits9.now.clear(), hits9.gap.clear();
  stepN++;
  if (s.result && counted9 !== s) (counted9 = s), add(jumps.plays, s.result.td ? "touchdown" : s.result.kind);
  const run = s.ball.held && hits9.of !== s ? st.rigs.get(s.ball.held)?.hipsAt?.() : null;
  const front = 100 - s.o.los + 10, behind = -s.o.los - 10;
  for (const e of s.ents) {
    const r = st.rigs.get(e.id); if (!r?.ath) continue; r.ath.bones[0].getWorldPosition(v); const p = { x: v.x + FIELD_W / 2, y: -v.z }, o = wasAt.get(e.id); wasAt.set(e.id, p);
    // (The one who brings him down: his way in each of the last pictures before and the first ones of it, all of it, and how far off he was when it began.)
    if (o) { const h = hits9.way.get(e.id) ?? []; h.push(Math.hypot(p.x - o.x, p.y - o.y)); if (h.length > 14) h.shift(); hits9.way.set(e.id, h); }
    if (stepN < 4) hits9.way.delete(e.id);
    if (/^(ly|tk|sack|ko)/.test(r.doing || "") && /[bc]$/.test(r.doing) && !hits9.now.has(e.id) && stepN > 4) { hits9.now.set(e.id, 0); hits9.far.push(hits9.gap.get(e.id) ?? 0); }
    else if (hits9.now.has(e.id) && hits9.now.get(e.id)! < 14) { const n = hits9.now.get(e.id)! + 1; hits9.now.set(e.id, n); if (n === 10) jumps.tackler.push(+Math.max(...hits9.way.get(e.id)!).toFixed(2)); }
    if (run) hits9.gap.set(e.id, Math.hypot(p.x - run.x, p.y - run.y));
    if (stepN < 4 || s.phase === "pre" || s.phase === "motion") continue;
    if (o) { const d = Math.hypot(p.x - o.x, p.y - o.y) - Math.hypot(e.vx, e.vy) * g; jumps.pictures++; if (d > 0.3) jumps.over30++; if (d > 0.5) jumps.over50++; if (d > jumps.most) jumps.most = +d.toFixed(2);
      if (d > 0.3) { jumps.top.push({ d, say: `${d.toFixed(2)} ${s.phase}${s.result?.td ? " td" : ""} ${e.role} ${was.get(e.id) || "-"} > ${r.doing || "-"} step ${Math.hypot(...(r.step1 as [number, number])).toFixed(1)}` }); jumps.top.sort((a, b) => b.d - a.d); jumps.top.length = Math.min(jumps.top.length, 14); } }
    const out = Math.max(-p.x, p.x - FIELD_W, p.y - front, behind - p.y), rule = Math.max(-e.x, e.x - FIELD_W, e.y - front, behind - e.y); if (out > 0.1 && rule < 0 && !r.doing) { jumps.outMen++; if (out > jumps.outMost) jumps.outMost = +out.toFixed(2); if (jumps.outSay.length < 6 && jumps.outMen % 9 === 1) jumps.outSay.push(`${e.role} ${s.phase} out ${out.toFixed(1)} rule ${rule.toFixed(1)} step ${Math.hypot(...(r.step1 as [number, number])).toFixed(1)}`); }
  }
}
// (&cam=1: the game's own camera, the phone on its side; &sheet= then shows the whole picture, from half a second before the hit. And how much of the two is hidden by others from the hit on: joints
//  of theirs with a limb or a trunk of another man before them, or outside the picture. Finer than what the camera itself goes by.)
const cam = q.get("cam") ? ((await import(/* @vite-ignore */ `${location.origin}/play-cam.virtual.ts`)) as Any).camFor : null, blind = { tackles: 0, pictures: 0, half: 0, sum: 0, bad: 0, by: {} as Record<string, number>, turn: 0, up: 0, moved: 0, quick: 0 }; let blindOf: Any = null, camOf: Any = null, wasYaw: number | null = null;
const { gap2 } = await import("@/components/rebuild/gameday/pile-view"), LIMBS: [number, number, number][] = [[0, 2, 0.3], [2, 3, 0.32], [3, 4, 0.2], [7, 8, 0.12], [8, 9, 0.1], [13, 14, 0.12], [14, 15, 0.1], [17, 18, 0.17], [18, 19, 0.12], [21, 22, 0.17], [22, 23, 0.12]];
function sees(s: Any) {
  if (!s.result || s.result.td || s.phase !== "done" || !st.inPile.size) return;
  if (blindOf?.of !== s) { if (blindOf) blindOf.half / blindOf.n > 0.25 && blind.bad++; blindOf = { of: s, n: 0, half: 0, at: clock }; blind.tackles++; }
  if (clock - blindOf.at > 1.6) return;
  const eye = st.camera.position, J = (r: Any) => r.ath.bones.map((b: Any) => b.getWorldPosition(new THREE.Vector3())), two9: Any[] = [], rest: [Any, Any, number][] = [];
  for (const [id, r] of st.rigs) if (r.ath) { const j = J(r); if (st.inPile.has(id)) two9.push(...j); else for (const [a, b, w] of LIMBS) if (j[a] && j[b]) rest.push([j[a], j[b], w]); }
  let n = 0, outside = 0; for (const p of two9) { v.copy(p).project(st.camera); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) outside++; if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || rest.some(([a, b, w]) => gap2(eye, p, a, b) < w * w)) n++; }
  const h = n / two9.length; blind.pictures++; blind.sum += h; blindOf.n++; if (h > 0.5) { blind.half++; blindOf.half++; add(blind.by, ((clock - blindOf.at) * 5 | 0) / 5 + ""); }
  if (h > 0.5 && blindOf.half === 6) { const m = two9[0], who = [...st.rigs].filter(([id, r]: Any) => r.ath && !st.inPile.has(id)).map(([id, r]: Any) => { const j = J(r), k = two9.filter((p: Any) => LIMBS.some(([a, b, w]) => gap2(eye, p, j[a], j[b]) < w * w)).length; return { k, say: `${s.byId.get(id)?.role} ${r.doing || "-"} hides ${k} at ${Math.hypot(j[0].x - m.x, j[0].z - m.z).toFixed(1)} yd${r.lock ? " locked" : ""}` }; }).filter((x: Any) => x.k > 3).sort((a: Any, b: Any) => b.k - a.k); (blind as Any).say ??= []; (blind as Any).say.push(`#${blind.tackles} t${(clock - blindOf.at).toFixed(2)} of ${two9.length} outside ${outside} pile ${st.inPile.size} ${s.result.kind} los ${s.o.los.toFixed(0)} ball ${s.ball.y.toFixed(1)} he ${(-m.z).toFixed(1)} rule ${s.byId.get([...st.inPile][0])?.y.toFixed(1)} fy ${st.cam.fy.toFixed(1)} back ${st.cam.back.toFixed(1)} ${st.rigs.get([...st.inPile][0]).doing} eye ${(eye.x - m.x).toFixed(1)},${eye.y.toFixed(1)},${(eye.z - m.z).toFixed(1)} spy ${st.spy ? `${st.spy.turn.toFixed(2)}/${st.spy.up.toFixed(1)}>${st.spy.to.turn}/${st.spy.to.up}` : "none"} | ${who.slice(0, 3).map((x: Any) => x.say).join("; ")}`); }
  if (st.spy) { blind.turn = Math.max(blind.turn, Math.abs(st.spy.turn)); blind.up = Math.max(blind.up, st.spy.up); }
}
// (&cam=1&film=13,22: these tackles of the count as rows, three pictures before the hit and eight after it, a fifth of a second apart.)
const [FW, FH] = q.get("tall") ? [195, 422] : [338, 156], films = (q.get("film") ?? "").split(",").filter(Boolean).map(Number), strip = Object.assign(document.createElement("canvas"), { width: FW * 6, height: Math.max(1, films.length) * FH * 2 }), sx = strip.getContext("2d")!, ring3: HTMLCanvasElement[] = []; let due = 0, filming: { row: number; n: number } | null = null;
function film(s: Any) {
  if (blindOf?.of === s && blindOf.at === clock && films.includes(blind.tackles)) { filming = { row: films.indexOf(blind.tackles), n: 0 }; for (const c of ring3) put(c, "before"); }
  if (clock < due) return; due = clock + N("fstep", 0.2) - 0.005; const c = Object.assign(document.createElement("canvas"), { width: FW, height: FH }); c.getContext("2d")!.drawImage(st.renderer.domElement, ...(q.get("near") ? near9(s) : [0, 0, W, H]) as [number, number, number, number], 0, 0, FW, FH); ring3.push(c); if (ring3.length > 3) ring3.shift();
  if (filming && blindOf?.of === s) put(c, (clock - blindOf.at).toFixed(1));
}
/** (&near=1: only what is round the ball; &fstep=0.05: closer together.) */
function near9(s: Any) { v.set(s.ball.x - FIELD_W / 2, 1, -s.ball.y).project(st.camera); const w = 200, h = (w * FH) / FW; return [Math.max(0, Math.min(W - w, ((v.x + 1) / 2) * W - w / 2)), Math.max(0, Math.min(H - h, ((1 - v.y) / 2) * H - h / 2)), w, h]; }
function put(c: HTMLCanvasElement, say: string) { if (!filming || filming.n > 11) return; const n = filming.n++, x = (n % 6) * FW, y = (filming.row * 2 + (n > 5 ? 1 : 0)) * FH; sx.drawImage(c, x, y); sx.fillStyle = "#fff"; sx.font = "13px sans-serif"; sx.fillText(`#${films[filming.row]} ${say}`, x + 4, y + 14); }
/** One step of a game: what it says, and what is seen. */
function look(s: Any, ev: string[]) {
  // (&qb=1: the quarterback instead, from the snap on.)
  if (q.get("qb") && !shot && row < sheet && s.phase === "live" && s.t < 0.05 && s.o.play.kind !== "run") shot = { id: s.qb.id, name: "qb", at: clock, n: 0 };
  for (const e of ev) { const m = /^(air:(tackle|cut|lunge|td)|beat|broken|run$|pass$|sack|ko)/.exec(e); if (m) add(said, m[0] + (e.endsWith(":low") ? ":low" : "")); }
  st.events(s, two ? ev.filter((e) => /^air:(lunge|cut|tackle|ran|td):/.test(e)) : ev);
  const f = s.byId.get(s.ball.held) ?? s.qb; if (!cam) st.aim({ fx: f.x, fy: f.y + 3, back: 11, height: 5, ahead: 2, flip: false, lift: 0, speed: 99, orbit: 0, lookUp: 1.4 }, g, clock === 0);
  if (cam) { const onD = !!s.userDef; st.aim(cam(s, onD, 0, H, !q.get("tall")), g, camOf !== s); camOf = s; }
  if (films.length) eye.render = clock + g >= due && films.some((f) => f - blind.tackles <= 1 && f >= blind.tackles) ? draw : () => undefined;
  const take = shot && clock - shot.at >= shot.n * N("every", 0.14); if (take) eye.render = draw;
  st.frame(s, kit, { clock: (clock += g), shake: 0, toGo: two ? 0 : school ? toGo : 75 - s.o.los > 0 ? 75 - s.o.los : 0, side: "o", me: s.me?.id ?? s.qb.id, plain: true }, g); pictures++;
  if (cam) { sees(s); if (films.length) film(s); const d = st.camera.getWorldDirection(v), yaw = Math.atan2(d.x, d.z); if (wasYaw !== null && s.phase === "done" && s.result && blindOf?.of === s) { const t = Math.abs(Math.atan2(Math.sin(yaw - wasYaw), Math.cos(yaw - wasYaw))) / g * 57.3; blind.quick = Math.max(blind.quick, +t.toFixed(0)); } wasYaw = yaw; }
  if (q.get("steps")) steps(s);
  if (q.get("apart")) {
    if (pile?.of !== s && s.result && !s.result.td && /^(run|pass|sack)$/.test(s.result.kind)) {
      const he = [...st.rigs].find(([id, r]: Any) => TACKLE.test(r.doing) && !/[bcd]$/.test(r.doing) && s.byId.get(id)?.side === (s.result.defTd ? "d" : "o")) as Any;
      if (he) { const name = he[1].doing; pile = { two: new Set([he[0], ...[...st.rigs].filter(([, r]: Any) => new RegExp(`^${name}[bcd]$`).test(r.doing)).map(([id]: Any) => id)]), at: clock, bad: false, of: s, n: 0 }; crowd.tackles++; }
    }
    apart(s);
  }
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
    // (&only may name any other move as well: whoever makes it.)
    if (sheet && !shot && row < sheet && !TACKLE.test(r.doing) && q.get("only")?.split(",").includes(r.doing)) shot = { id: e.id, name: r.doing, at: clock, n: 0 };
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
  const line = two ? s.goal : 100 - s.o.los, mid = two ? 99 : school ? toGo : 75 - s.o.los, td = two ? s.carry?.over === "touchdown" : s.result?.td, hd = st.rigs.get(who!).ath.bones[4].getWorldPosition(new THREE.Vector3()), bad = [h.x < 0.2 || h.x > FIELD_W - 0.2 ? "off the field" : "", !td && e.y < line - 0.2 && Math.max(h.y, -hd.z) > line ? `over the goal, he was ${(line - e.y).toFixed(1)} short` : !td && e.y > line - 6 && e.y < line ? "near the goal, short of it" : "", !two && e.y < mid - 0.2 && h.y > mid + 0.3 ? school ? "past the marker" : "past the middle" : ""].filter(Boolean).join(" ");
  if (bad) add(why, `${id}: ${bad}`); add(why, `lies ${Math.round(h.y - e.y)} yd past`);
}
if (two) for (let k = N("from", 0); k < N("from", 0) + N("n", 20); k++) {
  let d: Drive = { ...newDrive(), n: k, tds: k % 5 };
  for (let i = 0; !d.over && i < 6; i++) {
    // (&cover=1: he is one of the two corners.)
    const s = q.get("cover") ? (coverDown(twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(k * 97 + d.down * 13 + 3) } as Any, d, "B", "cover") as Any, (["average", "good", "random"] as const)[k % 3]!, k * 7 + d.down, (x) => look(x, x.events.splice(0))) as Any) : down(twoOnTwo({ off: L[0]!, def: L[1]!, play, rng: makeRng(k * 97 + d.down * 13 + 3) } as Any, d, "B"), (["average", "good", "random"] as const)[k % 3]!, k * 7 + d.down, (x) => look(x, x.events.splice(0))) as Any;
    lies(s); downs++; const a = driveAfter(d, s); if (!a) break; d = a;
  }
} else if (school) for (let k = N("from", 0); k < N("from", 0) + N("n", 1); k++) {
  // (A career game: high school unless &level says otherwise, as &pos=RB. The thumb is career's own scripted one.)
  const { CareerSession } = await import("@/lib/career/nfl/engine/session"), { autoStep } = await import("@/lib/career/nfl/engine/auto"), { tables } = await import("@/lib/career/nfl/engine/tables"), { newSave, rosterOf } = await import("@/lib/rebuild/season");
  const save = (newSave as Any)(JSON.parse((globalThis as Any).__FILE), 6, 0, 3), pos = q.get("pos") ?? "RB", b = (tables() as Any)[pos].starters[0].build, age = q.get("level") === "college" ? 20 : 16;
  const side = (t: number) => ({ name: save.teams[t].nick, ab: save.teams[t].ab, c: "#111", c2: "#eee", ovr: 60, roster: rosterOf(save, t) });
  const player: Any = { id: "me-1", first: "T", last: "P", num: "7", town: "", origin: "", sport: "nfl", pos, age, body: b.body, ceil: b.ceil, now: (tables() as Any)[pos].start(b, 24), part: {}, points: 0, breaks: 0, look: { skin: "#8d5524", hair: { style: "", color: "" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[], []], loadout: 0, anims: q.get("juke") ? { juke: q.get("juke") } : {}, persona: { me: 0, loud: 0, brand: 0 }, wear: 10 };
  const g5 = new CareerSession({ sport: "nfl", mode: "full", level: q.get("level") ?? "hs", seed: 100 + k, player, us: side(k % 32), them: side((k * 7 + 5) % 32), home: true, role: { starter: true, share: 1 }, trust: 70, chem: 70 } as Any) as Any; g5.arcade = [0, 0];
  const thumb = makeRng(k + 9); let n = 0;
  for (let d = g5.next(); d && n < N("downs", 60); d = g5.next(), n++) {
    const D = d.down, sim = D.sim; toGo = d.q.togo;
    for (let i = 0; i < 60 * 40 && !sim.result; i++) { autoStep(D, 0.6, thumb); D.step(); look(sim, sim.events.splice(0)); }
    for (let i = 0; i < (q.get("apart") ? 156 : 75); i++) { if (i === 66) lies(sim); D.step(); look(sim, sim.events.splice(0)); }
    downs++; g5.done(D.report());
  }
} else for (let k = N("from", 0); k < N("from", 0) + N("n", 4); k++) {
  const team = FOOTBALL_TEAMS[k % FOOTBALL_TEAMS.length]!.id, game = new LotGame(team, mixSeed(41, `${team}${k}`), undefined, (k & 1) as 0 | 1) as Any, person = new Person("average", makeRng(mixSeed(k, "person"))), rng = makeRng(mixSeed(k, "thumb")), calls = makeRng(mixSeed(k, "calls"));
  for (let n = 0; !game.over && n < N("downs", 30); n++) {
    if (game.choosing) game.tryFor(1);
    const d = game.start(game.ours ? { play: (["cross", "deep", "flood", "pitch"] as const)[calls.int(4)]!, mine: n % 2 === 0 } : undefined), sim = d.down.sim; person.newDown(); sim.snap();
    for (let i = 0; i < 60 * 20 && !sim.result; i++) { lotThumb(game, person, rng); game.step(); look(sim, sim.events.splice(0)); }
    for (let i = 0; i < (q.get("apart") ? 102 : 75); i++) { if (i === 66) lies(sim); game.step(); look(sim, sim.events.splice(0)); }
    downs++; if (!sim.result) break; game.finish();
  }
}
if (films.length) await fetch(`/shot?name=tk/${q.get("save") ?? "brought"}`, { method: "POST", body: await new Promise<Blob>((ok) => strip.toBlob((b) => ok(b!), "image/png")) });
if (sheet) await fetch(`/shot?name=tk/${q.get("save") ?? "brought"}`, { method: "POST", body: await new Promise<Blob>((ok) => pic.toBlob((b) => ok(b!), "image/png")) });
const top = (o: Record<string, number>) => Object.fromEntries(Object.entries(o).sort((a, b) => b[1] - a[1]));
(window as Any).lot = cam ? { ...blind, half: `${((100 * blind.half) / blind.pictures).toFixed(1)}%`, sum: `${((100 * blind.sum) / blind.pictures).toFixed(1)}%` } : q.get("steps") ? { tk: { n: jumps.tackler.length, over30: jumps.tackler.filter((x) => x > 0.3).length, most: Math.max(0, ...jumps.tackler), mid: [...jumps.tackler].sort((a, b) => a - b)[jumps.tackler.length >> 1], gap: [0.5, 0.9].map((k) => +([...hits9.far].sort((a, b) => a - b)[Math.floor(hits9.far.length * k)] ?? 0).toFixed(2)) }, ...jumps, tackler: 0, top: jumps.top.map((x) => x.say) } : ["say", "ring"].includes(q.get("who") ?? "") ? { tackles: crowd.tackles, bad: crowd.bad, seen: crowd.seen, frames: crowd.badFrames, say: crowd.say, who: top(crowd.who) } : q.get("apart") ? { ...crowd, first: crowd.first.sort((a, b) => a - b).filter((_, i, a) => i % Math.ceil(a.length / 12) === 0), kinds: top(crowd.kinds), who: Object.fromEntries(Object.entries(top(crowd.who)).slice(0, 28)) } : { game: school ? "career" : two ? "two" : "lot", downs, pictures, said, tackles: order.length, twice, seen: top(seen), beaten: top(beaten), runs: top(runs), why: top(why), edge: fences.filter((f) => Math.min(f.x, FIELD_W - f.x) < 3).map((f) => `${f.name} at ${Math.min(f.x, FIELD_W - f.x).toFixed(1)}: ${f.out.toFixed(2)} over`), rooms, heads: Object.fromEntries(Object.entries(quick).filter(([, v1]) => v1[0]! > 0.35 || v1[1]! > 0.7)), leaps: leaps.length, far: leaps.sort().reverse().slice(0, 3) }; document.title = "done";
