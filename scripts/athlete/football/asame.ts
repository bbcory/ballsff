// Is free football drawn the same, to a hair? asame.html?arcade=1&feel=A&n=12 : every joint of every man of the play and the ball, every picture of so many balls, made into one number a ball.
// &on=1: balls one after the other as in the practice. `leaps`: whoever goes farther in one picture than he runs.
// Open it on two versions: for the same feel the numbers have to be the same.
import * as THREE from "three";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { makeRng } from "@/lib/games/rng";
import { AirPractice, FOUR } from "@/lib/rebuild/play/air-practice";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
let luck = 7; Math.random = () => (luck = (luck * 16807) % 2147483647) / 2147483647;
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const q = new URLSearchParams(location.search), pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|park|duel|moss|over)$/.test(p) || (q.get("on") && /-(moss|over)$/.test(p))).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)) as Any, g = 1 / 60;
const st = new Stage(document.getElementById("c") as HTMLCanvasElement) as Any; st.resize(422, 195, 1); (st.look ?? st.composer).render = () => undefined;
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any, v = new THREE.Vector3(), out: string[] = []; let clock = 0, ON = !!q.get("on"), falls = 0, pictures = 0; const leaps: string[] = [];
for (let n = 0; n < Number(q.get("n") ?? 12); n++) for (let k = 0; k < FOUR.length; k++) {
  const [kind, mode] = FOUR[k]!, s = new AirPractice({ off: L(6), def: L(20), play: PASS_PLAYS[0]!, los: 25, rng: makeRng(900 + k + n * 10) } as Any, mode, kind, (n % 2 ? 1 : -1) as 1, 0.3 + (n % 3) * 0.3) as Any;
  s.feel = q.get("feel") ?? "A"; s.snap(); let balls = 1, h = 0x811c9dc5, went = false; const hips = new Map<string, THREE.Vector3>(); const thumb = 0.18 + (n % 5) * 0.045;
  for (let i = 0; i < (ON ? 9000 : 420) && (ON ? !(balls >= 12 && s.end) : !(s.endAt > 0 && s.t > s.endAt + 2.4)); i++) {
    const b = s.free.ball, m = s.wr;
    if (!s.end && b && !b.loose && !s.free.held) {
      const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 * s.way - m.y, d = Math.hypot(dx, dy) || 1, u = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
      if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * u, d < 0.12 ? 0 : (dy / d) * u);
      if (s.kind !== "shoulder" && left <= thumb && !went) (went = true), s.press(k === 2 ? "dive" : "jump");
    } else s.run(0, 1);
    if (ON && s.end && s.ready) (balls++, (went = false), s.again(FOUR[(balls + k) % FOUR.length]![0], { mode: "covered", level: 0.5 }));
    s.step(g); st.events(s, s.events.splice(0));
    st.aim({ fx: m.x, fy: m.y, back: 8, height: 3, ahead: 0, flip: false, lift: 0, speed: 99, orbit: 0, lookUp: 2 }, g, i === 0);
    st.frame(s, kit, { clock: (clock += g), shake: 0, toGo: 0, side: "o", me: m.id, plain: true }, g); pictures++;
    const say = (x: number) => { const t = Math.round(x * 1e4) | 0; for (let z = 0; z < 32; z += 8) h = Math.imul(h ^ ((t >>> z) & 255), 0x01000193) >>> 0; };
    for (const id of new Set([...s.free.men, ...s.corners].map((x: Any) => x.id))) { const r = st.rigs.get(id); if (!r?.ath) continue; for (const o of r.ath.bones) o.getWorldPosition(v), say(v.x), say(v.y), say(v.z); if (/^ad(Side|Back)$/.test(r.doing)) falls++;
      // (A man who goes farther in one picture than he runs: his hips, yards.)
      const m1 = [...s.free.men, ...s.corners].find((x: Any) => x.id === id), p = r.ath.bones[0].getWorldPosition(new THREE.Vector3()), o = hips.get(id), d = o ? Math.hypot(p.x - o.x, p.z - o.z) - Math.hypot(m1.vx, m1.vy) * g : 0; hips.set(id, p);
      if (d > 0.3) leaps.push(`${d.toFixed(2)} ball ${out.length} ${s.free.t.toFixed(2)} ${id === s.wr.id ? "he" : "corner"} ${r.doing || "-"} ${r.through.toFixed(2)}`); }
    say(st.ball.position.x); say(st.ball.position.y); say(st.ball.position.z);
  }
  out.push(h.toString(16));
}
(window as Any).lot = { feel: q.get("feel") ?? "A", pictures, falls, leapt: leaps.length, leaps: leaps.sort().reverse().slice(0, 14), balls: out.join(" ") }; document.title = "done";
