/** City · a street signpost: one post, a board for each place, the games by name with an arrow. Stands on the pavement like any other sign. */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * A post's boards on one sheet, made once for each set of words: the corner is built again when the hour turns, and a picture that is made again
 * each time is never thrown away (the town keeps its materials: room-ready.ts).
 */
const paints = new Map<string, THREE.CanvasTexture>();
function painted(boards: readonly string[]): THREE.CanvasTexture {
  const key = boards.join("/"), kept = paints.get(key);
  if (kept) return kept;
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [440, 160 * boards.length];
  const g = cv.getContext("2d")!;
  boards.forEach((words, i) => {
    // (Two lines: the game, and under it its street or how many play.)
    const [name, under] = words.split("|") as [string, string];
    g.setTransform(1, 0, 0, 1, 0, 160 * i);
    g.fillStyle = "#1f8f95";
    g.fillRect(0, 0, 440, 160);
    g.strokeStyle = "#fff6e4";
    g.lineWidth = 7;
    g.strokeRect(8, 8, 424, 144);
    g.fillStyle = "#fff6e4";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 62px system-ui, sans-serif";
    g.fillText(name, 220, 62, 400);
    g.font = "bold 36px system-ui, sans-serif";
    g.fillText(under, 220, 122, 400);
  });
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  paints.set(key, map);
  return map;
}

/** Two drawings for the whole post, however many boards: the wood in one, their faces in the other. */
export function signpost(x: number, z: number, /** The way its boards look. */ face: number, boards: readonly string[], night: boolean): THREE.Group {
  const post = new THREE.Group();
  post.name = "the signpost";
  post.position.set(x, 0, z);
  post.rotation.y = face;
  const tinted = (part: THREE.BufferGeometry, hex: number) => {
    const c = new THREE.Color(hex), all = new Float32Array(part.getAttribute("position").count * 3);
    for (let i = 0; i < all.length; i += 3) all.set([c.r, c.g, c.b], i);
    return part.setAttribute("color", new THREE.BufferAttribute(all, 3));
  };
  const height = (i: number) => 7.6 - i * 1.75;
  const wood = [tinted(new THREE.CylinderGeometry(0.22, 0.28, 8, 8).translate(0, 4, -0.35), night ? 0x1c2026 : 0x2b2f36)];
  boards.forEach((_, i) => wood.push(tinted(new THREE.BoxGeometry(4.4, 1.6, 0.18).translate(0, height(i), 0), night ? 0x166066 : 0x1f8f95)));
  post.add(new THREE.Mesh(mergeGeometries(wood)!, new THREE.MeshBasicMaterial({ vertexColors: true })));
  for (const part of wood) part.dispose();
  if (typeof document === "undefined") return post;
  const faces = boards.map((_, i) => {
    const part = new THREE.PlaneGeometry(4.4, 1.6).translate(0, height(i), 0.1), uv = part.getAttribute("uv") as THREE.BufferAttribute;
    for (let k = 0; k < uv.count; k++) uv.setY(k, (boards.length - 1 - i + uv.getY(k)) / boards.length);
    return part;
  });
  post.add(new THREE.Mesh(mergeGeometries(faces)!, new THREE.MeshBasicMaterial({ map: painted(boards), color: night ? 0xb0b0b0 : 0xffffff })));
  for (const part of faces) part.dispose();
  return post;
}

/** Where each street's stands: [x, z]. */
export const POSTS_AT = { coral: [6.9, 30], hoops: [8.6, -2], gym: [5.3, -3], field: [5.8, 13] } as const;
/** What each says. Coral's is read walking up it (+z), the others walking away from the start (-z). */
export const BOARDS = {
  coral: ["\u2190 THE CAGE|HOOPS ST", "\u2190 OLD GYM|GYM ST", "THE LOT \u2192|FIELD ST"],
  hoops: ["THE CAGE \u2192|1 ON 1", "\u2190 OLD GYM|GYM ST", "\u2193 CORAL ST|BACK"],
  gym: ["OLD GYM \u2192|5 ON 5", "\u2191 THE SHORE|3 ON 3", "\u2193 HOOPS ST|BACK"],
  field: ["THE LOT \u2192|5 ON 5", "\u2191 CATCH|FIELD ST", "\u2193 CORAL ST|BACK"],
} as const;
