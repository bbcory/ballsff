/**
 * City · what the skateboard slides along on Coral Street (?board=1, a trial): a low rail in the left lane and, a hop further on, a bench. One list for the
 * riding (where they are), one thing to draw. Without ?board=1 there are none. They hold him and those who walk like anything else that stands there.
 * Feet; x across the street, the sea toward -z.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type Box2, BOXES } from "./walk-map";

export interface Edge { name: "rail" | "bench"; /** From end to end, the top of it. */ a: readonly [number, number, number]; b: readonly [number, number, number]; /** Half as wide as it is. */ half: number }
const X = -8;
export const ALL_EDGES: readonly Edge[] = [
  { name: "rail", a: [X, 1.3, 4.5], b: [X, 1.3, -7.5], half: 0.12 },
  // (A kid with a ball stands at the top, z 14.5; Dad comes by below, from z -36. Room to come down at both ends.)
  // (Eight feet between: a hop off the end of the rail comes down on the bench at sixteen feet a second as well as at twenty-six.)
  { name: "bench", a: [X, 1.45, -15.5], b: [X, 1.45, -26], half: 0.75 },
];
/** Sitting on its trucks the board is so much lower than on its wheels: its height on an edge is the edge's less this. */
export const SITS = 0.1;
export const EDGES: readonly Edge[] = typeof location !== "undefined" && new URLSearchParams(location.search).get("board") === "1" ? ALL_EDGES : [];
export const boxOf = (e: Edge): Box2 => ({ name: e.name === "rail" ? "the skate rail" : "the skate bench", x0: Math.min(e.a[0], e.b[0]) - e.half, x1: Math.max(e.a[0], e.b[0]) + e.half, z0: Math.min(e.a[2], e.b[2]), z1: Math.max(e.a[2], e.b[2]) });
(BOXES as Box2[]).push(...EDGES.map(boxOf));
/** After dark Mrs. Pell begins her round here (x): with the bench there, a lane further in. */
export const PELL_NIGHT = EDGES.length ? -4.6 : -8.5;

const at = (x: number, y: number, z: number, rx = 0) => new THREE.Matrix4().makeRotationX(rx).setPosition(x, y, z);
/** Both in one draw, and the dark under them in another. About 300 triangles. */
export function edgesDrawn(): THREE.Group {
  const parts: THREE.BufferGeometry[] = [], darks: THREE.BufferGeometry[] = [];
  const add = (g: THREE.BufferGeometry, c: string, m: THREE.Matrix4) => {
    const q = g.index ? g.toNonIndexed() : g, k = new THREE.Color(c);
    q.applyMatrix4(m), q.deleteAttribute("uv");
    q.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: q.getAttribute("position").count }, () => [k.r, k.g, k.b]).flat(), 3));
    parts.push(q);
  };
  for (const e of ALL_EDGES) {
    const [x, y] = e.a, z = (e.a[2] + e.b[2]) / 2, long = Math.abs(e.a[2] - e.b[2]);
    if (e.name === "rail") {
      add(new THREE.BoxGeometry(0.2, 0.16, long), "#f0b84a", at(x, y - 0.08, z));
      // (Worn to the steel along the top, where the trucks go.)
      add(new THREE.BoxGeometry(0.12, 0.012, long - 0.3), "#d5d9de", at(x, y + 0.004, z));
      for (const s of [-1, 0, 1]) {
        add(new THREE.CylinderGeometry(0.07, 0.07, y - 0.14, 8), "#c98f2c", at(x, (y - 0.14) / 2, z + s * (long / 2 - 0.9)));
        add(new THREE.BoxGeometry(1.1, 0.06, 0.4), "#4a5058", at(x, 0.03, z + s * (long / 2 - 0.9)));
      }
    } else {
      // Two feet of concrete, three planks between two steel edges.
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(1.25, y - 0.2, 0.7), "#c9c3b6", at(x, (y - 0.2) / 2, z + s * (long / 2 - 1.3)));
      for (const [i, c] of (["#a9714a", "#b98a55", "#9a6a48"] as const).entries()) add(new THREE.BoxGeometry(0.42, 0.18, long - 0.06), c, at(x + (i - 1) * 0.44, y - 0.1, z));
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.1, 0.22, long), "#e8735a", at(x + s * (e.half - 0.05), y - 0.1, z));
    }
    const d = new THREE.PlaneGeometry(e.half * 2 + 0.9, long + 0.7, 1, 1).rotateX(-Math.PI / 2).toNonIndexed();
    darks.push(d.applyMatrix4(at(x + 0.1, 0.045, z)));
  }
  const g = new THREE.Group();
  const body = new THREE.Mesh(mergeGeometries(parts)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  const dark = new THREE.Mesh(mergeGeometries(darks)!, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: "varying vec2 v; void main() { v = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec2 v; void main() { vec2 e = 1.0 - smoothstep(vec2(0.35, 0.8), vec2(1.0), abs(v)); gl_FragColor = vec4(0.03, 0.02, 0.06, 0.5 * e.x * e.y); }",
  }));
  dark.renderOrder = 1;
  body.castShadow = body.receiveShadow = true;
  g.add(body, dark);
  return g;
}
