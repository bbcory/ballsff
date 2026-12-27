// The receiver's three cameras (gameday/catch-cam.ts) on the catch practice's own balls, as a phone on its side shows them: catch-cams.html?to=catch-cams
// A sheet for each camera: one row a ball (deep, high, low, short, far to the side along a sideline), five pictures across its flight and one after the
// catch, with the ball's light and the ring where it comes down. And each camera's deep ball in the middle of its flight, full size, 844 by 390.
// The thumb is the computer's (up the field, then to the spot, a press 0.35 s before the ball is due). window.lot: how each ball ended.
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { type PackId, want } from "@/components/rebuild/athlete/packs";
import { PACKS } from "@/components/rebuild/athlete/packs/index";
import { paint } from "@/components/rebuild/gameday/air-practice";
import { AirCam } from "@/components/rebuild/gameday/air-shot";
import { CatchCam, CATCH_VIEWS, seesOf } from "@/components/rebuild/gameday/catch-cam";
import { makeRng } from "@/lib/games/rng";
import { AirPractice, type Throw } from "@/lib/rebuild/play/air-practice";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { FIELD_W, PASS_PLAYS } from "@/lib/rebuild/play/design";
import { newSave, rosterOf } from "@/lib/rebuild/season";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
localStorage.setItem("bb-arcade", "1");
(globalThis as Any).__KEEP = true;
const { Stage, stageReady } = await import("@/components/rebuild/gameday/stage3d");
const q = new URLSearchParams(location.search);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), ...Object.keys(PACKS).filter((p) => p.startsWith("nfl-") && !/-(pregame|park|duel)$/.test(p)).map((p) => want(p as PackId))]);
await stageReady();
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t)) as Any;
const [W, H] = [844, 390], g = 1 / 60, z = 0.5, st = new Stage(document.getElementById("c") as HTMLCanvasElement) as Any; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any;
const over = Object.assign(document.createElement("canvas"), { width: W, height: H }), oc = over.getContext("2d")!;
const CASES: [string, Throw, number, -1 | 0 | 1][] = [["long", "deep", 1, 0], ["high", "fade", 2, 0], ["low", "low", 3, 0], ["short", "short", 5, 0], ["sideline", "wide", 4, 1]];
const said: Any[] = []; let clock = 0;
const send = async (name: string, cv: HTMLCanvasElement) => void (await fetch(`/shot?name=${q.get("to") ?? "catch-cams"}/${name}`, { method: "POST", body: await new Promise<Blob>((ok) => cv.toBlob((b) => ok(b!))) }));
for (const view of CATCH_VIEWS) {
  const sheet = Object.assign(document.createElement("canvas"), { width: 6 * W * z, height: CASES.length * H * z }), x2 = sheet.getContext("2d")!;
  for (const [row, [name, kind, seed, drift]] of CASES.entries()) {
    const s = new AirPractice({ off: L(0), def: L(3), play: PASS_PLAYS[0]!, los: 25, rng: makeRng(seed) } as Any, "covered", kind, seed % 2 ? 1 : -1, 0.5, { left: 0, right: FIELD_W, far: 46 }) as Any;
    s.feel = "B";
    const eye = new AirCam(), cam = new CatchCam(view), tail: [number, number][] = [], shots: { t: number; flying: boolean; pic: HTMLCanvasElement }[] = [];
    s.snap();
    let up = false, thrown = -1;
    for (let i = 0; i < 700 && !(s.end && s.t > s.endAt + 1.1); i++) {
      const b = s.free.ball, m = s.me;
      if (!s.end) {
        if (!b || !s.flying) s.run(drift * 0.75, 0.66);
        else {
          const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.35 - m.y, d = Math.hypot(dx, dy), k = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
          if (!m.leap) s.run(d < 0.12 ? 0 : (dx / d) * k, d < 0.12 ? 0 : (dy / d) * k);
          if (left <= 0.35 && !up) (up = true), s.press(kind === "low" || kind === "wide" ? "dive" : "jump");
        }
      } else s.run(0, 1);
      s.step(g); const ev = s.events.splice(0) as string[]; clock += g;
      if (s.flying && thrown < 0) thrown = s.t;
      st.events(s, ev); st.aim(cam.shot(seesOf(s), eye.shot(s, g, i === 0, true), g, i === 0), g, i === 0);
      st.frame(s, kit, { clock, shake: 0, toGo: 0, side: "o", me: s.me.id, plain: true }, g);
      paint(oc, st, s, W, H, tail);
      if (thrown < 0 || i % 3) continue;
      const pic = Object.assign(document.createElement("canvas"), { width: W, height: H }), pc = pic.getContext("2d")!;
      pc.drawImage(st.renderer.domElement, 0, 0, W, H); pc.drawImage(over, 0, 0);
      shots.push({ t: s.t, flying: s.flying && !s.end, pic });
    }
    // Five across the flight, and one a little after it is over.
    const air = shots.filter((x) => x.flying), after = shots.filter((x) => !x.flying), pick = [0.04, 0.24, 0.48, 0.72, 0.96].map((k) => air[Math.min(air.length - 1, Math.floor(air.length * k))]!).concat(after[Math.min(after.length - 1, 14)] ?? air[air.length - 1]!);
    pick.forEach((p, n) => { x2.drawImage(p.pic, n * W * z, row * H * z, W * z, H * z); x2.fillStyle = "#fff"; x2.font = "13px sans-serif"; x2.fillText(`${view} · ${name} · ${n < 5 ? `${(p.t - thrown).toFixed(2)} s after the throw` : `after it: ${s.end?.kind}`}`, n * W * z + 6, row * H * z + 15); });
    if (name === "long" || name === "sideline") await send(`${view}-${name}`, pick[2]!.pic);
    said.push({ view, name, end: s.end?.kind });
  }
  await send(`sheet-${view}`, sheet);
}
(window as Any).lot = said; console.log("catch cams: " + JSON.stringify(said)); document.title = "done";
