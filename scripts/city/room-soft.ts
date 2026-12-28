/** City · soft light and shadow laid on a room's floor and walls: painted, no lamps. */
import * as THREE from "three";

type Keep = <T extends { dispose(): void }>(o: T) => T;

/** A soft dark patch (a shadow) or a soft bright one (light on the floor), many of them in one mesh. `at`: four corners. */
export function soft(quads: { at: [number, number, number][]; c: string; a: number }[], add: boolean, keep: Keep): THREE.Mesh {
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [128, 128];
  const c = cv.getContext("2d")!;
  // (Only the blur is drawn: the shape itself lies off the picture.)
  [c.shadowColor, c.shadowBlur, c.shadowOffsetX] = ["#fff", 26, 200];
  c.fillRect(-176, 24, 80, 80);
  const map = keep(new THREE.CanvasTexture(cv));
  const pos: number[] = [], uv: number[] = [], col: number[] = [];
  for (const q of quads) {
    const k = new THREE.Color(q.c);
    for (const i of [0, 1, 2, 0, 2, 3]) pos.push(...q.at[i]!), uv.push(i === 1 || i === 2 ? 1 : 0, i > 1 ? 1 : 0), col.push(k.r, k.g, k.b, q.a);
  }
  const g = keep(new THREE.BufferGeometry());
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
  return new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending })));
}
