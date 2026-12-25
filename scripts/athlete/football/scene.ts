// The scene before a football game (gameday/pregame), as a strip: /football/scene.html?arcade=1&every=0.4&save=critic/scene&cols=4
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { Opening } from "@/components/rebuild/gameday/pregame/opening";
import { footballShow } from "@/components/rebuild/gameday/pregame/football-show";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { makeRng } from "@/lib/games/rng";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { RUN_PLAYS } from "@/lib/rebuild/play/design";
import { PlaySim } from "@/lib/rebuild/play/sim";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const q = new URLSearchParams(location.search), N = (k: string, d: number) => Number(q.get(k) ?? d);
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json();
await Promise.all([loadAthletes("nfl"), loadHero(1, true), loadHero(2, true), want("nfl-pregame"), want("nfl-stances")]);
const save = (newSave as Any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const [W, H, Z] = [844, 390, N("z", 0.6)], cv = document.getElementById("g") as HTMLCanvasElement;
const st = new Stage(cv) as Any; st.resize(W, H, 1);
const kit = { oc: "#1d3f8f", oc2: "#f2c230", dc: "#7a1230", ez: "#1d3f8f", ezName: "HOME" } as Any;
const sim = new PlaySim({ off: L(0), def: L(3), play: RUN_PLAYS[0]!, look: "man", los: 25, rng: makeRng(5) } as Any) as Any;
const o = new Opening(true); o.begin(1 / 60, true, () => footballShow(sim, "o"));
const every = Math.round(N("every", 0.4) * 60), pics: [string, HTMLCanvasElement][] = [];
let f = 0;
for (let p = o.next(1 / 60); p; p = o.next(1 / 60)) {
  const cam = p.shot.cam(p.t);
  st.aim(cam ?? { fx: sim.ball.x, fy: sim.ball.y, back: 11, height: 4.2, ahead: 0, flip: false, lift: 0, speed: 9, orbit: 0 }, 1 / 60, p.cut || !!cam);
  for (const c of p.cues) st.cue(c.id, c.move, c);
  st.frame(p.shot.view, kit, { clock: f / 60, shake: 0, toGo: 0, side: "o", plain: true }, 1 / 60);
  if (f % every === 0) { const c = document.createElement("canvas"); [c.width, c.height] = [W, H]; c.getContext("2d")!.drawImage(cv, 0, 0, W, H); pics.push([(f / 60).toFixed(2), c]); }
  f++;
}
const cols = N("cols", 4), c = document.createElement("canvas"), x = c.getContext("2d")!;
[c.width, c.height] = [cols * W * Z, Math.ceil(pics.length / cols) * (H * Z + 18)]; x.fillStyle = "#fff"; x.font = "14px monospace";
pics.forEach(([t, p], i) => { const X = (i % cols) * W * Z, Y = Math.floor(i / cols) * (H * Z + 18); x.fillText(`${t} s`, X + 4, Y + 13); x.drawImage(p, X, Y + 18, W * Z, H * Z); });
await fetch(`/shot?name=${q.get("save") ?? "critic/scene"}`, { method: "POST", body: await new Promise<Blob>((ok) => c.toBlob((b) => ok(b!))) });
document.title = `done ${(f / 60).toFixed(2)} s, landed ${o.landed}`;
