/* Never shipped. ?job=cost: 22 dressed players put together and kept. ?job=run|bend: the four worst fits in motion, front and back. &nofit=1: without the mend. */
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { Athlete, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { BONES } from "@/components/rebuild/athlete/athlete-data";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { FRAMES, type HeroLook } from "@/components/rebuild/athlete/hero-look";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { forceArcade } from "@/lib/rebuild/arcade";
import * as WEAR from "@/components/park/clothes/wear";
localStorage.setItem("bb-arcade", "1");
forceArcade(true);
const q = new URLSearchParams(location.search);
(globalThis as { ARCADE_STILL?: boolean; __nofit?: boolean }).ARCADE_STILL = true;
(globalThis as { __nofit?: boolean }).__nofit = !!q.get("nofit");
const LEVEL = 1, HT = 6.5, job = q.get("job")!;
await Promise.all([loadAthletes("nba"), loadHero(LEVEL, false), loadInk(true), WEAR.loadStreet(LEVEL), (WEAR as { loadPrints?: () => Promise<void> }).loadPrints?.()]);
const base: HeroLook = { head: "a", face: {}, hair: { style: "short", color: "#15110f" }, beard: { style: "none", color: "#15110f" }, brow: { style: 11 }, eye: "#2a1509" };
function man(i: number, frame: string, wt: number, top: string, hat: string, long: boolean) {
  const hero = { ...base, frame, head: long ? "f" : "a", ...(long ? { face: { headl: 1 } } : {}) } as HeroLook;
  const ap = { ...appearanceOf({ id: "m" + i, ht: 78, wt, look: { skin: "#8d5a3c" } }), hero };
  const ath = new Athlete(HT, ap.build, "arcade", true);
  const made = makeHero(ath, { ap, build: ap.build, gear: { clTop: top, clLow: "joggers", ...(hat ? { clHat: hat } : {}) } as never, level: LEVEL, seed: (i * 2654435761) >>> 0 } as never);
  return { ath, made };
}
const TOPS = ["tank", "zipped", "hoodie", "tee", "vest"], HATS = ["", "capback", "beanie", "", "bucket"];
const kept: unknown[] = [];
const cost = () => {
  const t = performance.now();
  for (let i = 0; i < 22; i++) kept.push(man(i, FRAMES[i % FRAMES.length]!.v, [190, 212, 240, 280][i % 4]!, TOPS[i % 5]!, HATS[(i + (i % 3)) % 5]!, i % 7 === 3));
  return performance.now() - t;
};
(window as unknown as { cost: typeof cost }).cost = cost;
if (job !== "cost") {
  const W = 300, H = 440, COLS = 8;
  const who = [["barrel", 290, "tank", "", false], ["wide", 270, "tank", "", false], ["natural", 212, "tee", "capback", true], ["strong", 212, "zipped", "", false]] as const;
  const cv = document.getElementById("c") as HTMLCanvasElement;
  const r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true });
  r.setSize(COLS * W, who.length * H);
  r.setScissorTest(true);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#8a93a3");
  scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  scene.add(new THREE.HemisphereLight(0xe9edf6, 0x2b221a, 0.5));
  const key = new THREE.DirectionalLight(0xfff2dc, 2.6);
  key.position.set(2.6, 9, 8);
  const back = new THREE.DirectionalLight(0xffffff, 1.6);
  back.position.set(-4, 7, -8);
  scene.add(key, back);
  const cam = new THREE.PerspectiveCamera(26, W / H, 0.1, 80);
  cam.position.set(0, 0.56 * HT, 2.6 * HT);
  cam.lookAt(0, 0.5 * HT, 0);
  who.forEach(([frame, wt, top, hat, long], row) => {
    const { ath } = man(row, frame, wt, top, hat, long);
    scene.add(ath.root);
    const d = new Drive();
    let clock = 0;
    const step = (n: number) => {
      for (let j = 0; j < n; j++) {
        clock += 1 / 60;
        ath.move({ dt: 1 / 60, vf: job === "run" ? 17 : 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: j === 0 && clock < 0.02, clock, seed: 0.3 } as never);
        ath.finish(d, 1 / 60, clock < 0.02);
      }
    };
    step(job === "run" ? 90 : 30);
    for (let c = 0; c < COLS; c++) {
      if (job === "run") step(5);
      else {
        step(1);
        const k = [0.35, 0.7, 1.05, 1.4][c % 4]!, x = new THREE.Vector3(1, 0, 0);
        ath.root.rotation.y = 0;
        ath.root.updateMatrixWorld(true);
        for (const [n, share] of [["spine", 0.45], ["chest", 0.55]] as const) {
          const b = ath.bones[BONES.indexOf(n as never)];
          if (b) { b.rotateOnWorldAxis(x, k * share); b.updateMatrixWorld(true); }
        }
      }
      ath.root.rotation.y = c < 4 ? 0.6 : Math.PI - 0.6;
      ath.root.updateMatrixWorld(true);
      const [x, y] = [c * W, (who.length - 1 - row) * H];
      r.setViewport(x, y, W, H);
      r.setScissor(x, y, W, H);
      r.render(scene, cam);
    }
    scene.remove(ath.root);
  });
}
document.title = "ready";
(window as unknown as { bones: readonly string[] }).bones = BONES as never;
