/** City · a street signpost: one post, a board for each place, the games by name with an arrow. Stands on the pavement like any other sign. */
import * as THREE from "three";

/**
 * A board's paint, made once for each set of words: the corner is built again when the hour turns, and a picture that is made again
 * each time is never thrown away (the town keeps its materials: room-ready.ts).
 */
const paints = new Map<string, THREE.CanvasTexture>();
function painted(words: string): THREE.CanvasTexture {
  const kept = paints.get(words);
  if (kept) return kept;
  // (Two lines: the game, and under it its street or how many play.)
  const [name, under] = words.split("|") as [string, string];
  const cv = document.createElement("canvas");
  [cv.width, cv.height] = [440, 160];
  const g = cv.getContext("2d")!;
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
  const map = new THREE.CanvasTexture(cv);
  map.colorSpace = THREE.SRGBColorSpace;
  paints.set(words, map);
  return map;
}

export function signpost(x: number, z: number, /** The way its boards look. */ face: number, boards: readonly string[], night: boolean): THREE.Group {
  const post = new THREE.Group();
  post.position.set(x, 0, z);
  post.rotation.y = face;
  const dim = night ? 0xb0b0b0 : 0xffffff;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 8, 8), new THREE.MeshBasicMaterial({ color: night ? 0x1c2026 : 0x2b2f36 }));
  pole.position.set(0, 4, -0.35);
  post.add(pole);
  boards.forEach((words, i) => {
    // (Low, under the arches' own boards, and narrow: a phone held upright shows only the middle of the street.)
    const y = 7.6 - i * 1.75;
    const back = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.6, 0.18), new THREE.MeshBasicMaterial({ color: night ? 0x166066 : 0x1f8f95 }));
    back.position.set(0, y, 0);
    post.add(back);
    if (typeof document === "undefined") return;
    const map = painted(words);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 1.6), new THREE.MeshBasicMaterial({ map, color: dim }));
    front.position.set(0, y, 0.1);
    post.add(front);
  });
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
