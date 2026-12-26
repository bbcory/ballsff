// Is a man in uniform exactly who he was before the clothes? Needs the old file beside the new one first (never committed):
//   git show c704ebf7:src/components/rebuild/athlete/arcade.ts > src/components/rebuild/athlete/arcade-was.ts
// Every corner, triangle, shader line and paint number of 12 men, at every size, both sports, with the clothes loaded.
import * as THREE from "three";
import { Athlete, loadAthletes } from "@/components/rebuild/athlete/athlete";
import * as now from "@/components/rebuild/athlete/arcade";
import { loadStreet } from "@/components/park/clothes/wear";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { heroReady } from "@/components/rebuild/athlete/hero";
if (localStorage.getItem("bb-arcade") !== "1") { localStorage.setItem("bb-arcade", "1"); location.reload(); }
void heroReady;
const files = import.meta.glob("../../../src/components/rebuild/athlete/arcade-was.ts"), was = (await Object.values(files)[0]!()) as typeof now;
await Promise.all([loadAthletes("nba"), ...([0, 1, 2] as const).flatMap((l) => [now.loadArcade(l, true), was.loadArcade(l, true), loadStreet(l)])]);
const mark = (m: { meshes: THREE.SkinnedMesh[] }) => m.meshes.map((x) => {
  const g = x.geometry, mat = x.material as THREE.MeshStandardMaterial, sh = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader };
  mat.onBeforeCompile(sh as never, null as never); let h = 2166136261; const eat = (v: ArrayBufferLike) => { for (const b of new Uint8Array(v)) h = Math.imul(h ^ b, 16777619); };
  for (const k of Object.keys(g.attributes)) eat((g.getAttribute(k) as THREE.BufferAttribute).array.buffer); eat(g.getIndex()!.array.buffer);
  const paint = JSON.stringify(Object.entries(sh.uniforms).filter(([, v]) => !(v.value as THREE.Texture)?.isTexture).map(([k, v]) => [k, v.value]));
  return [h >>> 0, g.getAttribute("position").count, sh.vertexShader, sh.fragmentShader, paint, mat.customProgramCacheKey()].join("|");
}).join("||");
let same = 0, not = 0;
for (let i = 0; i < 12; i++) for (const level of [0, 1, 2] as const) for (const football of [false, true]) {
  const ap = appearanceOf({ id: `same${i}`, ht: 72 + i, wt: 165 + i * 13 } as never), kit = { body: "#8a1538", edge: "#f4f4f2", ink: "#f4f4f2", word: "BB", num: String(i), name: "SAME", shoe: "#f4f4f2", accent: "#15171c", sole: "#f4f4f2", sock: "#f4f4f2", side: i % 5 }, gear = i % 2 ? { band: "wide", wrist: "both", tights: "both" } : {};
  const spec = { ap, build: ap.build, gear, level, seed: 7 + i, kit, ...(football ? { football: { pants: "#e9e9ea", stripe: "#f2c230", sock: "#1d3f8f", glove: "#f4f4f2", cage: "#d8dade", ink: "#f2c230", outline: "#1d3f8f" } } : {}) } as never;
  const [a, b] = [was, now].map((f) => mark(f.makeArcade(new Athlete(6.5, ap.build, "arcade", true), spec)));
  if (a === b) same++; else not++;
}
console.log(`same ${same}, different ${not}`); document.title = `done ${same} ${not}`;
