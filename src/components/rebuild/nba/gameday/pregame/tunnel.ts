/** The way out he walks into after his last home game: a dark opening in the boards at the end of the floor, framed in his team's color. Made when it is first shown. */
import * as THREE from "three";

const WHITE = new THREE.Color(0xffffff);
const WIDE = 8.4;
const HIGH = 9.2;
/** `x`, `z`: the middle of the opening on the floor; it looks down the floor (toward +z). */
export function tunnel(x: number, z: number, color: string): { group: THREE.Group; drop: { dispose(): void }[] } {
  const group = new THREE.Group(), drop: { dispose(): void }[] = [];
  const add = (geo: THREE.BufferGeometry, c: THREE.ColorRepresentation, at: [number, number, number], k = 0) => {
    const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).lerp(WHITE, k) }), m = new THREE.Mesh(geo, mat);
    m.position.set(...at);
    drop.push(geo, mat);
    group.add(m);
  };
  const T = 1.1, D = 2.6;
  // (He goes through the dark: it lies a step inside the frame.)
  add(new THREE.PlaneGeometry(WIDE, HIGH), 0x05060a, [0, HIGH / 2, -0.9]);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(T, HIGH + T, D), color, [(s * (WIDE + T)) / 2, (HIGH + T) / 2, -D / 2 + 0.4], 0.1);
  add(new THREE.BoxGeometry(WIDE + 2 * T, T * 1.3, D), color, [0, HIGH + T * 0.65, -D / 2 + 0.45], 0.18);
  // A thin light round the inside of it.
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.16, HIGH, 0.12), 0xfff0cf, [(s * (WIDE - 0.16)) / 2, HIGH / 2, 0.44]);
  add(new THREE.BoxGeometry(WIDE, 0.16, 0.12), 0xfff0cf, [0, HIGH - 0.08, 0.44]);
  group.position.set(x, 0, z);
  return { group, drop };
}
