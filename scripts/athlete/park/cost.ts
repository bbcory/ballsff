// What a court full of clothes costs beside ten uniforms: ten men, ten different outfits, at the size a game draws them. &level=0..2.
import * as THREE from "three";
import { Athlete, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { gearOfOutfit, loadStreet, PATTERNS } from "@/components/park/clothes/wear";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { BASE } from "./cast";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
(globalThis as any).ARCADE_STILL = true;
await Promise.all([loadAthletes("nba"), ...([1, 2] as const).flatMap((l) => [loadHero(l), loadStreet(l)])]);
const hex = (i: number, k: number) => `#${new THREE.Color().setHSL(((i * 7 + k * 3) % 20) / 20, 0.6, 0.3 + 0.08 * (k % 5)).getHexString()}`;
for (const level of [1, 2] as const) {
  const line = (["uniforms", "clothes"] as const).map((what) => {
    const r = new THREE.WebGLRenderer({ antialias: true }), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 844 / 390, 0.1, 200); r.setSize(844, 390); scene.add(new THREE.HemisphereLight(), new THREE.DirectionalLight()); cam.position.set(0, 12, 34); cam.lookAt(0, 3, 0);
    let corners = 0, made = performance.now();
    for (let i = 0; i < 10; i++) {
      const ap = appearanceOf({ id: `cost${i}`, ht: 73 + i, wt: 170 + i * 13 } as never), ath = new Athlete(6.5, ap.build, "arcade", true), hats = ["none", "cap", "capback", "beanie"] as const;
      const fit = { ...BASE, topA: hex(i, 0), topB: hex(i, 1), topP: PATTERNS[i % 5]!, lowA: hex(i, 2), lowB: hex(i, 3), hat: hats[i % 4]!, hatA: hex(i, 4), hatB: hex(i, 5), ...(i % 2 ? { top: "tee" as const, low: "shorts" as const, number: true, chain: "gold" as const } : {}) };
      const m = makeHero(ath, { ap, build: ap.build, gear: what === "clothes" ? gearOfOutfit(fit) : {}, level, seed: 7 + i, kit: { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "BB", num: String(i), name: "NAME", shoe: "#f4f4f2", accent: "#15171c", sole: "#f4f4f2", sock: "#f4f4f2", side: i % 5 } } as never);
      corners += m.meshes[0]!.geometry.getAttribute("position").count; ath.root.position.set(i * 3 - 13.5, 0, 0); scene.add(ath.root);
    }
    made = performance.now() - made; r.render(scene, cam); const gl = r.getContext();
    const out = `${what}: ${r.info.render.calls} draws, ${r.info.render.triangles} triangles, ${corners} corners, ${r.info.programs!.length} program(s), ${r.info.memory.textures} pictures, made in ${made.toFixed(0)} ms, gl error ${gl.getError()}`; r.dispose(); r.forceContextLoss(); return out;
  });
  console.log(`size ${level}: ${line.join("   ///   ")}`);
}
document.title = "done";
