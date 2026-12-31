/** City · a street signpost: one post, a board for each place, the games by name with an arrow. Stands on the pavement like any other sign. */
import * as THREE from "three";

export function signpost(x: number, z: number, /** The way its boards look. */ face: number, boards: readonly string[], night: boolean): THREE.Group {
  const post = new THREE.Group();
  post.position.set(x, 0, z);
  post.rotation.y = face;
  const dim = night ? 0xb0b0b0 : 0xffffff;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 11.4, 8), new THREE.MeshBasicMaterial({ color: night ? 0x1c2026 : 0x2b2f36 }));
  pole.position.y = 5.7;
  post.add(pole);
  boards.forEach((words, i) => {
    const y = 10.6 - i * 1.55;
    const back = new THREE.Mesh(new THREE.BoxGeometry(8.4, 1.4, 0.18), new THREE.MeshBasicMaterial({ color: night ? 0x166066 : 0x1f8f95 }));
    back.position.set(0, y, 0);
    post.add(back);
    if (typeof document === "undefined") return;
    const cv = document.createElement("canvas");
    [cv.width, cv.height] = [768, 128];
    const g = cv.getContext("2d")!;
    g.fillStyle = "#1f8f95";
    g.fillRect(0, 0, 768, 128);
    g.strokeStyle = "#fff6e4";
    g.lineWidth = 7;
    g.strokeRect(8, 8, 752, 112);
    g.fillStyle = "#fff6e4";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = "bold 62px system-ui, sans-serif";
    g.fillText(words, 384, 68, 720);
    const map = new THREE.CanvasTexture(cv);
    map.colorSpace = THREE.SRGBColorSpace;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 1.4), new THREE.MeshBasicMaterial({ map, color: dim }));
    front.position.set(0, y, 0.1);
    post.add(front);
  });
  return post;
}

/** Where each street's stands: [x, z]. */
export const POSTS_AT = { coral: [-9.5, 25], hoops: [9.5, 2], gym: [9.5, -1], field: [10.5, 16] } as const;
/** What each says. Coral's is read walking up it (+z), the others walking away from the start (-z). */
export const BOARDS = {
  coral: ["\u2190 THE CAGE \u00b7 HOOPS ST", "\u2190 OLD GYM \u00b7 GYM ST", "THE LOT \u00b7 FIELD ST \u2192"],
  hoops: ["THE CAGE \u00b7 1 ON 1 \u2192", "\u2190 OLD GYM \u00b7 GYM ST", "CORAL ST \u2193"],
  gym: ["OLD GYM \u00b7 5 ON 5 \u2192", "THE SHORE \u00b7 3 ON 3 \u2191", "HOOPS ST \u2193"],
  field: ["THE LOT \u00b7 5 ON 5 \u2192", "PLAY CATCH \u2191", "CORAL ST \u2193"],
} as const;
