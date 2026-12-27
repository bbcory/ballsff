/**
 * The forty men of the Lot, team by team as the phone shows them in TWO ON TWO (844 by 390, the game's own camera from behind you): running away, 20 to 30 yards off.
 *   lot-men.html?teams=night,moving [&front=1: coming at you, near] [&names=0: letters, to guess who] [&top=c22f2f: your color] [&shuffle=1]
 *   lot-men.html?pass=calm,loud,old,young: his quarterback, his mate and two corners just after the snap, each of the four quarterbacks [&foe=night] [&t=1: seconds after it]
 *   lot-men.html?faces=1: the forty faces of their cards (scripts/athlete/park/faces.ts), one picture each.
 * Taken by cage-men-shot.ts. Never shipped.
 */
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { lotOutfits } from "@/components/park/clothes/football-outfits";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { roundUp } from "@/components/park/clothes/wardrobes";
import { dressGame, loadStreet } from "@/components/park/clothes/wear";
import { AirCam } from "@/components/rebuild/gameday/air-shot";
import { kitFor } from "@/components/rebuild/gameday/draw";
import { borrowStage, stageReady } from "@/components/rebuild/gameday/stage3d";
import { makeRng } from "@/lib/games/rng";
import { setParkField } from "@/lib/park/field";
import { footballCrew } from "@/lib/park/football/brain/men";
import { lineupOf } from "@/lib/park/football/down";
import { MATE, type PasserId, passerOf } from "@/lib/park/football/lot-looks";
import { crew } from "@/lib/park/football/people";
import { footballTeam } from "@/lib/park/football/teams";
import { newDrive, twoOnTwo } from "@/lib/park/football/two/drive";
import { ALL_PLAYS } from "@/lib/rebuild/play/design";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
(globalThis as Any).__KEEP = true;
const q = new URLSearchParams(location.search), [W, H] = [844, 390], front = q.has("front"), names = q.get("names") !== "0";
if (q.has("faces")) {
  document.body.appendChild(Object.assign(document.createElement("div"), { id: "all" }));
  await import("../athlete/park/faces");
  await new Promise(() => undefined);
}
setParkField("lot", false);
await Promise.all([loadAthletes("nfl"), loadHero(1), loadHero(2), loadStreet(1), loadStreet(2)]);
await stageReady();
const box = document.body.appendChild(document.createElement("div")), at = box.appendChild(document.createElement("canvas"));
const { stage, canvas } = borrowStage(at) as { stage: Any; canvas: HTMLCanvasElement };
stage.resize(W, H, 2);
const mine = { ...SQUAD_NOW["you"]!, ...(q.has("top") ? { topA: `#${q.get("top")}` } : {}) };
const play = ALL_PLAYS.find((p) => p.kind === "pass" && (!p.form || p.form === "spread"))!, five = crew("Mate", 5), me = { ...five[2]!, id: "me", n: "You", j: "1" };
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** The clock of the pictures, over all of them. */
let clock = 0;
/** One down of these, with everybody dressed. */
function down(foe: string, look: PasserId) {
  const t = footballTeam(foe), th = passerOf(look), qb = { ...five[0]!, n: th.n, j: th.j, skin: th.skin, hero: th.hero }, mate = { ...five[3]!, ...MATE };
  const worn = dressGame(lotOutfits(foe, mine, "me", { passer: { id: qb.id, look }, mate: mate.id }), roundUp);
  worn.on();
  const s = twoOnTwo({ off: lineupOf([qb, five[1]!, me, mate, five[4]!] as Any), def: lineupOf(footballCrew(t, 5)), play, rng: makeRng(Number(q.get("seed") ?? 3)) }, newDrive(), "B") as Any;
  return { t, s, worn, kit: kitFor({ name: "Your five", nick: "You", ab: "YOU", c: "#1d5fd0", c2: "#f4f5f7" }, { name: t.name, nick: t.name, ab: "LOT", c: t.c, c2: t.c2 }) };
}
const draw = (s: Any, kit: Any, dt: number) => { clock += dt; stage.frame(s, kit, { clock, shake: 0, toGo: 0, side: "o", me: "me", plain: true }, dt); };
const out: string[] = [];
const text = (x: CanvasRenderingContext2D, say: string, px: number, py: number, size = 26) => { x.font = `bold ${size}px sans-serif`; x.textAlign = "center"; x.lineWidth = 6; x.strokeStyle = "#000"; x.fillStyle = "#fff"; x.strokeText(say, px, py); x.fillText(say, px, py); };
if (q.has("pass")) {
  const who = q.get("pass")!.split(",") as PasserId[], sheet = Object.assign(document.createElement("canvas"), { width: W * 2, height: H * 2 * Math.ceil(who.length / 2) }), x = sheet.getContext("2d")!;
  const foes = (q.get("foe") ?? "night,moving,cold,fuse").split(",");
  for (const [i, id] of who.entries()) {
    const { s, worn, kit, t } = down(foes[i % foes.length]!, id), eye = new AirCam() as Any, till = Number(q.get("t") ?? 1);
    let cut = true;
    const put = (dt: number) => { stage.aim(eye.shot(s, dt, cut, true), dt, cut); cut = false; draw(s, kit, dt); };
    for (let k = 0; k < 4000 && !(stage.up && s.ents.every((e: Any) => stage.headOf(e.id))); k++) put(1 / 60), await wait(60);
    s.snap();
    // (He runs up the field and in; nobody throws.)
    for (let k = 0; s.t < till && k < 600; k++) { s.thumb(0, -1); s.step(); if (k % 3 === 2) put(3 / 60); }
    const [X, Y] = [(i % 2) * W, Math.floor(i / 2) * H * 2];
    x.drawImage(canvas, X, Y, W, H);
    // (Under it: the middle of the same picture, twice as large.)
    const p = stage.project(s.qb.x, s.qb.y, 1) as number[], d = canvas.width / W, l = Math.max(0, Math.min(W / 2, p[0]! - W / 4)), u = Math.max(0, Math.min(H / 2, p[1]! - H / 4));
    x.drawImage(canvas, l * d, u * d, (W / 2) * d, (H / 2) * d, X, Y + H, W, H);
    if (names) text(x, `${passerOf(id).n} (${id}), against ${t.name}`, X + W / 2, Y + H - 14);
    worn.off();
  }
  out.push(sheet.toDataURL("image/jpeg", 0.88));
} else {
  const teams = (q.get("teams") ?? "night").split(","), [TOP, TALL] = front ? [60, 270] : [70, 200], sheet = Object.assign(document.createElement("canvas"), { width: W * 2, height: TALL * 2 * teams.length }), x = sheet.getContext("2d")!;
  for (const [i, id] of teams.entries()) {
    const { t, s, worn, kit } = down(id, "calm");
    const all = [...s.everybody] as Any[], his = t.men.map((m) => all.find((e) => e.side === "d" && e.p.id === m.id));
    if (q.has("shuffle")) his.sort((a, b) => ((a.p.j * 37 + i * 11) % 17) - ((b.p.j * 37 + i * 11) % 17));
    const you = s.byId.get("me") as Any, seen = [you, ...his];
    s.ents = seen;
    s.byId = new Map(seen.map((e) => [e.id, e]));
    s.phase = "live";
    // (The camera's eye is some 9 yards behind him.)
    const x0 = 26.6, y0 = 4, far = front ? 3 : 13, wide = front ? 3.1 : 5.6;
    Object.assign(you, { x: x0 - (front ? 9 : 4), y: y0, vx: 0, vy: 0, dir: 0, pose: "set" }), Object.assign(s.me, { x: you.x, y: you.y });
    his.forEach((e, k) => Object.assign(e, { x: x0 + (k - 2) * wide, y: y0 + far + (front ? 0 : [0, 6, 2, 8, 4][k]!), vx: 0, vy: front ? -7 : 7, dir: front ? Math.PI : 0, pose: "run" }));
    const home = his.map((e) => e.y), cam = { fx: x0, fy: y0, back: 9, height: 5, ahead: 7, lift: 0, pan: 1, speed: 7, lookUp: 0.8, flip: false };
    let cut = true;
    const put = (dt: number) => { stage.aim(cam, dt, cut); cut = false; draw(s, kit, dt); };
    for (let k = 0; k < 4000 && !(stage.up && seen.every((e) => stage.headOf(e.id))); k++) put(1 / 60), await wait(60);
    // (They run up to their places, so that each is caught in his own stride.)
    for (let k = 0; k < 30; k++) { his.forEach((e, n) => (e.y = home[n]! - (e.vy * (29 - k)) / 30)); put(1 / 30); if (k % 5 === 0) await wait(1); }
    const d = canvas.width / W;
    x.drawImage(canvas, 0, TOP * d, W * d, TALL * d, 0, i * TALL * 2, W * 2, TALL * 2);
    his.forEach((e, k) => { const p = stage.project(e.x, e.y, -0.2) as number[]; text(x, names ? e.p.n : "ABCDE"[k]!, p[0]! * 2, i * TALL * 2 + Math.min(TALL * 2 - 8, (p[1]! - TOP) * 2 + 26), 22); });
    text(x, names ? t.name : `${i + 1}`, 90, i * TALL * 2 + 30, 24);
    worn.off();
  }
  out.push(sheet.toDataURL("image/jpeg", 0.88));
}
(window as Any).SHEETS = out.join("|");
