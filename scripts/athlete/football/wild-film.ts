// Up the fence and a flip off it, at the Lot (pack nfl-wild): football/wild-film.html?arcade=1&gap=3&side=1&tag=a . A real down of a real game; once he runs with the
// ball he is put five yards short of the line, `gap` yards from the fence on that side, his team on fire. Everything after that is the game's own.
// &lit=0 not on fire, &who=0 somebody else's man: then it may not come. -> shots/lot/wild-<tag>.png ; window.wild says when it began and how it ended.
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
let clock = 0;
const GAP = N("gap", 3), SIDE = N("side", 1), lit = N("lit", 1) > 0, game = new LotGame(team, N("seed", 1)); let guard = 0;
while (!game.ours && guard++ < 40) { const d = game.start(); d.down.sim.snap(); for (let k = 0; k < 1500 && !d.down.sim.result; k++) game.step(); game.finish(); }
const d = game.start({ play: "pitch", mine: true } as Any), s = d.down.sim as Any;
const them = { name: game.team.name, nick: game.team.name, ab: game.team.ab, c: game.team.c, c2: game.team.c2 } as Any, kit = kitFor(US, them);
dressGame(footballOutfits(team, s.ents.filter((e: Any) => e.side === "o").map((e: Any) => ({ id: e.id })), FOOTBALL_OUTFITS[team === "keys" ? "night" : "keys"]![0]!)).on();
const aim = (c: Any, snap: boolean) => st.aim({ flip: false, lift: 0, speed: 6, orbit: 0, ...c }, g, snap);
let man: Any = null, said = "", began = -1, over = 0, worst = 0;
// (&game=1: the pictures are the game's own camera after a score, as play-field.tsx asks for it, whole and uncut, with the score bar's place marked.)
// (&game=2: the Lot's own shot after a score instead, park/football/game.tsx `did`: that is what a Lot game shows.)
const LOT = N("game", 0) > 1, GAME = N("game", 0) > 0, CW = GAME ? 422 : 190;
const cols = N("n", GAME ? 8 : 14), sheet = Object.assign(document.createElement("canvas"), { width: cols * CW, height: 460 }), x = sheet.getContext("2d")!; let n = 0;
const log: string[] = [], bone = new THREE.Vector3();
const frame = (show = false) => { clock += g; st.events(s, s.events.splice(0)); const f = man ?? s.qb, r = st.rigs.get(f.id); aim(LOT && s.result?.td && man ? { orbit: (man.x < 20 ? 1 : -1) * 1.1, fx: man.x, fy: man.y, back: 6.5, height: 4.4, ahead: 0, lookUp: 1, pan: 1, lift: 0, speed: 9 } : GAME && s.result?.td ? { fx: s.ball.x, fy: s.ball.y, back: 10.5, height: 2.4, ahead: 0, lift: 20, speed: 4, lookUp: 2.4, orbit: Math.PI + Math.sin((clock * 1000) / 1400) * 0.9 } : { fx: r?.spot[0] ?? f.x, fy: r?.spot[1] ?? f.y, back: 10, height: 6.4, ahead: 5 }, clock < 0.05); eye.render = show ? draw : () => undefined; st.frame(s, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false, me: N("who", 1) ? man?.id : "nobody" }, g); };
for (let k = 0; k < 50; k++) frame();
s.snap();
for (let k = 0; k < 900 && over < N("after", 175); k++) {
  if (!man && s.phase === "run" && s.ball.held && s.ball.held !== s.qb.id && s.carrier()?.id === s.ball.held) { man = s.byId.get(s.ball.held); man.x = SIDE > 0 ? 40.5 - GAP : GAP - 0.5; man.y = 100 - s.o.los - 5; man.vx = 0; man.vy = 6.5; s.lit.o = lit; for (const e of s.ents) if (e.side === "d") { e.x = SIDE > 0 ? 8 : 32; e.y = -30; e.vx = e.vy = 0; e.stun = 6; } }
  if (man && !s.result) { man.vy = Math.max(man.vy, 6.2); }
  if (!s.result) game.step(); else over++;
  frame();
  if (s.result && !said) said = `${s.result.target === man?.id ? "he scored" : "SOMEBODY ELSE scored"}, los ${s.o.los} ${s.result.note} td ${s.result.td}`;
  const r = man && st.rigs.get(man.id);
  if (r && r.doing === "clFence") { if (began < 0) began = over; for (const b of r.ath.bones) worst = Math.max(worst, Math.abs(b.getWorldPosition(bone).x) - 20.5); }
  if (r && s.result && over % 5 === 0) log.push(`${over} ${r.doing || "-"} at ${r.spot.map((v: number) => v.toFixed(1))} gap ${(SIDE > 0 ? 40.5 - r.spot[0] : r.spot[0] + 0.5).toFixed(1)} v ${Math.hypot(man.vx, man.vy).toFixed(1)} lit ${s.lit.o ? 1 : 0} wild ${r.wild ? 1 : 0} mood ${r.mood ?? "-"}`);
  if (GAME && r && s.result && over % Math.round(170 / cols) === 1 && n < cols) {
    frame(true); clock -= g;
    x.drawImage(st.renderer.domElement, 0, 0, W * 2, H * 2, n * CW, 0, CW, 195); x.fillStyle = "rgba(255,0,0,0.35)"; x.fillRect(n * CW + 150, 2, 122, 18); x.fillStyle = "#fff"; x.font = "12px sans-serif"; x.fillText(`${(over / 60).toFixed(2)} ${r.doing}`, n * CW + 4, 210);
    // (Each one whole as well, the size of the phone: wild-<tag>-<n>.png.)
    const one = Object.assign(document.createElement("canvas"), { width: W, height: H }); one.getContext("2d")!.drawImage(st.renderer.domElement, 0, 0, W, H);
    await fetch(`/shot?name=lot/wild-${tag}-${n}`, { method: "POST", body: await new Promise<Blob>((ok) => one.toBlob((b) => ok(b!), "image/jpeg", 0.8)) }); n++;
  } else if (r && s.result && over % Math.round(170 / cols) === 1 && n < cols) {
    eye.render = draw; aim({ fx: r.spot[0] + SIDE * 0.8, fy: r.spot[1], back: 8, height: 2.6, ahead: 0, lookUp: 1.5, speed: 99, orbit: N("orbit", 0.25) }, true); st.frame(s, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false, me: man.id }, 0);
    x.drawImage(st.renderer.domElement, (W * 2 - 646) / 2, 0, 646, 780, n * 190, 0, 190, 229); x.fillStyle = "#fff"; x.font = "12px sans-serif"; x.fillText(`${(over / 60).toFixed(2)} ${r.doing}`, n * 190 + 4, 14);
    aim({ fx: r.spot[0] + SIDE * 0.5, fy: r.spot[1], back: 7, height: 3, ahead: 0, lookUp: 1.5, speed: 99, orbit: -SIDE * 0.9 }, true); st.frame(s, kit, { clock, shake: 0, toGo: 10, side: "o", plain: false, me: man.id }, 0); x.drawImage(st.renderer.domElement, (W * 2 - 646) / 2, 0, 646, 780, n * 190, 231, 190, 229); n++;
  }
}
x.fillStyle = "#ff0"; x.fillText(`${said} | began ${began < 0 ? "never" : (began / 60).toFixed(2)} s after | deepest through the fence ${worst.toFixed(2)} yd | ${log.filter((_, i) => i % 4 === 0).join(" ; ")}`, 4, 452);
await fetch(`/shot?name=lot/wild-${tag}`, { method: "POST", body: await new Promise<Blob>((ok) => sheet.toBlob((b) => ok(b!), "image/png")) });
(window as Any).wild = { said, began: began < 0 ? "never" : `${(began / 60).toFixed(2)} s after`, "through the fence, yards": +worst.toFixed(2), log }; document.title = "done";
