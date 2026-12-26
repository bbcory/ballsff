// The arcade players' paint, for comparing point by point before and after a change to their shader:
// /ink.html?name=before draws six men who between them wear every kind of tattoo (sleeves with each kind of shading,
// halves, a few small ones, the flat patterns, one drawing alone) from the front and from behind, each still and always
// the same, and saves ink-<name>.png to BB Players/source/park-shots (POST /shot). Never shipped.
//   bun --bun node_modules/vite/bin/vite.js --config scripts/park/vite.park.config.ts   then /ink.html?name=x
import * as THREE from "three";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import type { Move } from "@/components/rebuild/athlete/athlete-data";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { gearForGame } from "@/components/park/clothes/wear";
import { arcadeAppearance } from "@/components/rebuild/nba/gameday/arcade-looks";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";

localStorage.setItem("bb-arcade", "1");
// (What is drawn by lot always falls the same here, or two runs differ.)
let lot = 12345;
Math.random = () => (lot = (Math.imul(lot, 1664525) + 1013904223) >>> 0) / 4294967296;
// (And his eyes wander with the clock: here it stands still.)
performance.now = () => 5000;
const Q = new URLSearchParams(location.search);
const out = document.getElementById("o")!;
const MEN: Record<string, string>[] = [
  {
    armL: "s-mix-0#11",
    armR: "s-animals-1#12",
    legL: "s-nature-2#13",
    legR: "s-faith-3#14",
    neck: "s-street-0#15",
    chest: "s-mix-0#16",
  },
  {
    armL: "s-warriors-4#21",
    armR: "u-mix-0#22",
    legL: "l-sports-0#23",
    legR: "m-mix-5#24",
    neck: "m-shapes-5#25",
    chest: "m-mix-5#26",
  },
  { armL: "a", armR: "b", legL: "c", legR: "d", neck: "e", chest: "f" },
  { armL: "p6", armR: "p7", legL: "p8", legR: "p9", neck: "p10", chest: "p11" },
  { armL: "p12", armR: "p13", legL: "p14", legR: "p15", neck: "p16", chest: "p12" },
  {
    armL: "x-lion",
    armR: "x-rose",
    legL: "x-skull",
    legR: "x-crown",
    neck: "x-cross",
    chest: "x-w1",
  },
];
const [W, H] = [2400, 1500];
const canvas = document.getElementById("c") as HTMLCanvasElement;
const r = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
r.setPixelRatio(1);
r.setSize(W, H, false);
canvas.style.width = `${W}px`;
r.setClearColor(0x6a7480);
await Promise.all([loadAthletes("nba"), loadHero(0)]);
const scene = new THREE.Scene();
const key = new THREE.DirectionalLight(0xfff0dd, 3);
key.position.set(4, 13, 9);
const back = new THREE.DirectionalLight(0xffffff, 2);
back.position.set(-4, 8, -9);
scene.add(new THREE.HemisphereLight(0xe6ecff, 0x6a5a48, 1.6), key, back);
const kept: { root: THREE.Object3D }[] = [];
MEN.forEach((ink, i) => {
  const id = `ink-check-${i}`;
  const ap = appearanceOf({ id, ht: 78, wt: 215 } as Parameters<typeof appearanceOf>[0]);
  const seed = 7 + i * 131;
  for (const turn of [0, Math.PI]) {
    const ath = new Athlete(78 / 12, ap.build, "arcade", true);
    const base = arcadeAppearance(ap, id);
    // (Light skin on every other man: ink reads differently on it.)
    const man = makeHero(ath, {
      ap: { ...base, skin: i % 2 ? "#d9a57e" : base.skin, hero: { ...base.hero!, ink } },
      build: ap.build,
      gear: gearForGame(undefined, [0]),
      level: 0,
      seed,
      kit: {
        body: "#1d4ed8",
        edge: "#f8fafc",
        ink: "#f8fafc",
        word: "",
        num: String(i),
        name: "",
        shoe: "#f8fafc",
        accent: "#1d4ed8",
        sole: "#f8fafc",
        sock: "#f8fafc",
        side: 1,
      },
    } as Parameters<typeof makeHero>[1]);
    void man;
    // (He puts himself on the floor as he moves: the row he stands in is a group round him.)
    const row = new THREE.Group();
    row.position.set((i - 2.5) * 4.6, turn ? 0 : 8.6, 0);
    row.rotation.y = turn;
    row.add(ath.root);
    scene.add(row);
    ath.root.updateMatrixWorld(true);
    for (let k = 0; k < 3; k++) {
      ath.shape[0] = ath.shape[1] = "easy";
      ath.move({
        dt: 1 / 60,
        vf: 0,
        vl: 0,
        af: 0,
        al: 0,
        low: false,
        ball: false,
        snap: k === 0,
        clock: 1,
        seed: 0.5,
        hoops: true,
        stand: "i_tall" as string as Move,
      });
      const d = new Drive();
      d.look = 0;
      ath.finish(d, 1 / 60, k === 0);
      ath.flow(1 / 60, k === 0);
    }
    kept.push(ath);
  }
});
const cam = new THREE.OrthographicCamera(-14, 14, 17.1, -0.4, 0.1, 200);
cam.position.set(0, 8, 60);
cam.lookAt(0, 8, 0);
// (Twice: the sheet of drawings is a picture that may not be there for the first one.)
for (let k = 0; k < 2; k++) {
  await new Promise((ok) => setTimeout(ok, 600));
  r.render(scene, cam);
}
const name = `ink-${(Q.get("name") ?? "x").replace(/[^\w-]/g, "")}`;
const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png"));
await fetch(`/shot?name=${name}`, { method: "POST", body: blob });
out.textContent = `saved ${name}.png`;
document.title = "done";
