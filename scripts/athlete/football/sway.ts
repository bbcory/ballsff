// Cloth and hair that lag (athlete/sway.ts) in football, without and with, in one and the same down: two stages fed from one sim. (Basketball: hoops2/sway.ts)
// (Served by football/sway.config.ts, which serves the basketball one too. After a change to the code: GET /fresh, it does not see it by itself.)
//   football/sway.html?run=1&play=3&seed=7&sheet=6&who=ball   eleven against eleven; every so many steps, before over after, from near (who=ball|qb|<role>)
//   football/sway.html?lot=1&play=flood&seed=3&...            five on five at the Lot, in street clothes
//   &at=90,120    stills instead (steps after the snap): game's camera and near -> POST 5480/fb-still-<step>.jpg
//   &film=60&secs=3[&one=1]   a film from the game's camera, before left, after right (one: only after) -> 5480/f00001.jpg
//   &cost=1       what it costs with everybody on the field. &hair=dreads gives the men with the ball long hair (eleven only)
import { kitFor } from "@/components/rebuild/gameday/draw";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { SWAY } from "@/components/rebuild/athlete/sway";
import { FOOTBALL_OUTFITS, footballOutfits } from "@/components/park/clothes/football-outfits";
import { dressGame, loadStreet } from "@/components/park/clothes/wear";
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import { LotGame } from "@/lib/park/football/lot/game";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { PASS_PLAYS, RUN_PLAYS } from "@/lib/rebuild/play/design";
import { botStep, cpuCarry, PlaySim } from "@/lib/rebuild/play/sim";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
Object.assign(globalThis, { __KEEP: true, __LOOK: 0, ARCADE_STILL: true });
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d), lot = q.has("lot"), say = (s: string) => console.log(`says: ${s}`);
if (lot) setParkField("lot");
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...(lot ? [loadStreet(1), loadStreet(2)] : []), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|duel)$/.test(p)).map((p) => want(p as PackId))]);
await stageReady();
const [W, H] = [844, 390], g = 1 / 60;
const stage = (on: boolean) => { SWAY.value = on ? 1 : 0; const cv = document.createElement("canvas"), st = new Stage(cv) as Any; st.resize(W, H, 2); const eye = st.look ?? st.composer; return { on, cv, st, eye, draw: eye.render.bind(eye) }; };
const both = [stage(false), stage(true)];
let sim: Any, kit: Any, step: () => void;
if (lot) {
  const team = q.get("team") ?? "night", game = new LotGame(team, N("seed", 1));
  for (let n = 0; !game.ours && n < 40; n++) { const d = game.start() as Any; d.down.sim.snap(); for (let k = 0; k < 1500 && !d.down.sim.result; k++) game.step(); game.finish(); }
  sim = (game.start({ play: q.get("play") ?? "flood", mine: true } as Any) as Any).down.sim;
  kit = kitFor({ name: "Your five", nick: "You", ab: "YOU", c: "#1d5fd0", c2: "#f4f5f7" } as Any, { name: game.team.name, nick: game.team.name, ab: game.team.ab, c: game.team.c, c2: game.team.c2 } as Any);
  dressGame(footballOutfits(team, sim.ents.filter((e: Any) => e.side === "o").map((e: Any) => ({ id: e.id })), FOOTBALL_OUTFITS[team === "keys" ? "night" : "keys"]![0]!)).on();
  let thrown = false;
  step = () => { if (!thrown && sim.phase === "live" && sim.t > N("throw", 1.6)) { const m = sim.targets[N("to", 0) % sim.targets.length]; sim.throwTo(m.id, 0.1); thrown = !!sim.ball.air; } game.step(); };
} else {
  const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)), run = q.has("run"), list = run ? RUN_PLAYS : PASS_PLAYS;
  sim = new PlaySim({ off: L(6), def: L(20), play: list[N("play", 2) % list.length]!, look: "zone", los: N("los", 40), rng: makeRng(N("seed", 7)), arcade: { o: 0, d: 0 } } as Any);
  kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#7a1230", ezName: "Washington", own: { c: "#1d3f8f", name: "Los Angeles" }, mid: { c: "#1d3f8f", ab: "LA" }, abs: ["LA", "WAS"] };
  // (Who has it long is his own look; here whoever may get the ball does.)
  if (q.get("hair")) for (const o of both) for (const e of sim.ents) if (/^(RB|WR|TE|SLOT|CB|S)/.test(e.role)) o.st.looks[e.id] = { skin: "#7d4e34", hair: { style: q.get("hair"), color: "#17120f" }, face: { style: "none", color: "#17120f" } };
  step = () => { if (sim.phase === "run" && !run) cpuCarry(sim); else if (!sim.result) botStep(sim); sim.step(); };
}
let clock = 0;
const canvas = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });
const send = async (name: string, cv: HTMLCanvasElement) => void (await fetch(`http://127.0.0.1:5480/${name}.jpg`, { method: "POST", body: await new Promise<Blob>((ok) => cv.toBlob((b) => ok(b!), "image/jpeg", 0.93)) }));
const wide = (s: Any) => (s.phase === "air" && s.ball.air ? { fx: s.ball.x + (s.ball.air.x1 - s.ball.x) * 0.5, fy: s.ball.y + (s.ball.air.y1 - s.ball.y) * 0.5 - 3, back: 12.5, height: 8.6, ahead: 8 } : s.phase === "run" || s.result ? { fx: s.ball.x, fy: s.ball.y, back: 10, height: 6.4, ahead: 7 } : { fx: s.qb.x, fy: s.qb.y, back: 13.5, height: 9.4, ahead: 9 });
const him = (s: Any) => { const w = q.get("who") ?? "ball"; return (w === "ball" ? s.byId.get(s.ball.held ?? s.ball.air?.to) ?? s.qb : w === "qb" ? s.qb : s.ents.find((e: Any) => e.role === w || e.id === w)) ?? s.qb; };
type One = (typeof both)[number];
const frame = (o: One, ev: string[], dt: number, draw: boolean, snap = false) => {
  SWAY.value = o.on ? 1 : 0; o.eye.render = draw ? o.draw : () => undefined;
  if (ev.length) o.st.events(sim, [...ev]);
  o.st.aim({ flip: false, lift: 0, speed: 6, orbit: 0, ...wide(sim) }, dt || g, snap);
  o.st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: true }, dt);
};
/** The same moment from near him. The game's camera is put back where it was. */
const near = (o: One) => {
  SWAY.value = o.on ? 1 : 0; const r = o.st.rigs.get(him(sim).id), c = { ...o.st.cam }; o.eye.render = o.draw;
  o.st.aim({ flip: false, lift: 0, fx: r.spot[0], fy: r.spot[1], back: N("back", 4.6), height: N("high", 2.3), ahead: 0, lookUp: 1.1, speed: 99, orbit: N("orbit", 1.9) }, g, true);
  o.st.frame(sim, kit, { clock, shake: 0, toGo: 10, side: "o", plain: true }, 0); Object.assign(o.st.cam, c);
};
for (let k = 0; k < 40; k++) { clock += g; const ev = sim.events.splice(0); for (const o of both) frame(o, ev, g, false, k === 0); }
{ const w = (r: Any) => r.sway && r.ath.root.children.find((m: Any) => m.isSkinnedMesh)?.geometry.getAttribute("aSway"); say(`who has what hanging (corners on hips, arm or thigh right, left, head): ${[...both[1]!.st.rigs].map(([id, r]: Any) => { const a = w(r), n = [0, 0, 0, 0]; if (a) for (let i = 0; i < a.count; i++) for (let j = 0; j < 4; j++) n[j]! += a.array[i * 4 + j] > 20 ? 1 : 0; return `${id} ${n.join("/")}`; }).join(", ")}; without: ${[...both[0]!.st.rigs.values()].filter((r: Any) => r.sway).length}`); }
if (q.has("cost")) {
  const all: number[][] = [[], []], px = new Uint8Array(4), mid = (a: number[]) => [...a].sort((p, n) => p - n)[a.length >> 1]!;
  const go = async (o: One, n: number) => { const ms: number[] = [], G = o.st.renderer.getContext(); for (let k = 0; k < n; k++) { if (!sim.result) step(); clock += g; const ev = sim.events.splice(0), t = performance.now(); frame(o, ev, g, true); G.readPixels(0, 0, 1, 1, G.RGBA, G.UNSIGNED_BYTE, px); ms.push(performance.now() - t); if (k % 10 === 0) await new Promise((ok) => setTimeout(ok)); } return mid(ms); };
  // (Before the snap: twenty-two men, all in the picture, none of them doing anything the other stage hasn't seen.)
  step = () => undefined; for (const o of both) await go(o, 30);
  for (let r = 0; r < N("rounds", 11); r++) for (const i of r % 2 ? [1, 0] : [0, 1]) all[i]!.push(await go(both[i]!, 50));
  const men = [...both[1]!.st.rigs.values()] as Any[], t = performance.now(); SWAY.value = 1; for (let k = 0; k < 1000; k++) for (const m of men) m.sways(g, false);
  say(`${men.length} men, whole picture: before ${mid(all[0]!).toFixed(2)} ms, after ${mid(all[1]!).toFixed(2)} ms; the springs ${((performance.now() - t) / 1000).toFixed(3)} ms; rounds before ${all[0]!.map((n) => n.toFixed(1)).join(" ")} after ${all[1]!.map((n) => n.toFixed(1)).join(" ")}; programs ${both.map((o) => o.st.renderer.info.programs.length).join(" / ")}; draws ${both.map((o) => o.st.look?.cost?.draws).join(" / ")}`);
} else {
  sim.snap();
  const at = (q.get("at") ?? "").split(",").filter(Boolean).map(Number), film = N("film", -1), secs = N("secs", 3), every = N("sheet", 0), from = N("from", 0), end = film >= 0 ? film + secs * 60 : at.length ? Math.max(...at) : from + every * 23;
  const sheet = canvas(240 * 8, 300 * 6), x = sheet.getContext("2d")!; let n = 0, most = 0;
  for (let k = 1; k <= end; k++) {
    step(); clock += g; const ev = sim.events.splice(0), still = at.includes(k), shows = film >= 0 && k >= film && k % 2 === 0;
    for (const o of both) frame(o, ev, g, still || shows);
    for (const r of both[1]!.st.rigs.values()) if (r.sway) for (let i = 0; i < 4; i++) most = Math.max(most, r.sway.out[i * 4 + 1].length());
    if (every && k >= from && (k - from) % every === 0 && n < 24) { for (const [i, o] of both.entries()) { near(o); x.drawImage(o.cv, o.cv.width / 2 - 312, 0, 624, 780, (n % 8) * 240, (Math.floor(n / 8) * 2 + i) * 300, 240, 300); } x.fillStyle = "#fff"; x.font = "13px sans-serif"; x.fillText(`${k} ${sim.phase} ${him(sim).id} ${both[1]!.st.rigs.get(him(sim).id)?.doing ?? ""}`, (n % 8) * 240 + 4, Math.floor(n / 8) * 600 + 14); n++; }
    if (still) {
      const out = canvas(W * 2, H * 4), c = out.getContext("2d")!; c.font = "26px sans-serif"; c.fillStyle = "#fff";
      for (const [i, o] of both.entries()) {
        c.drawImage(o.cv, 0, 0, o.cv.width, o.cv.height, i * W, 0, W, H);
        const r = o.st.rigs.get(him(sim).id), v = r.root.position.clone().setY(1).project(o.st.camera), S = o.cv.width / W, cw = 260, ch = (cw * H) / W;
        c.drawImage(o.cv, (((v.x + 1) / 2) * W - cw / 2) * S, (((1 - v.y) / 2) * H - ch / 2) * S, cw * S, ch * S, i * W, H, W, H);
        near(o); c.drawImage(o.cv, o.cv.width / 4, 0, o.cv.width / 2, o.cv.height, i * W, H * 2, W, H * 2); c.fillText(i ? "after" : "before", i * W + 12, 30);
      }
      await send(`fb-still-${lot ? "lot-" : ""}${k}`, out);
    }
    if (shows) { const one = q.has("one"), out = canvas(W * 2, one ? H * 2 : H), c = out.getContext("2d")!; c.font = "22px sans-serif"; c.fillStyle = "#fff"; if (one) c.drawImage(both[1]!.cv, 0, 0, W * 2, H * 2); else for (const [i, o] of both.entries()) (c.drawImage(o.cv, i * W, 0, W, H), c.fillText(i ? "after" : "before", i * W + 12, 28)); await send(`f${String(n++).padStart(5, "0")}`, out); }
    if (k % 20 === 0) await new Promise((ok) => setTimeout(ok));
  }
  if (every) await send(`fb-sheet${lot ? "-lot" : ""}`, sheet);
  say(`${end} steps, the most anybody lagged ${most.toFixed(2)} heights a second; ends ${JSON.stringify(sim.result ?? sim.phase)?.slice(0, 160)}`);
}
document.title = "done";
