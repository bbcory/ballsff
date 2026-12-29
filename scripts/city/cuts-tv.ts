/** City · the small set over the middle mirror at FRESH CUTS: the game is on, without its sound. A drawn field and players, nobody's team. */
import * as THREE from "three";

/** Where it hangs (feet), and where one looks to see it. */
export const TV_AT = [0, 10, 0.32] as const;
const [W, H] = [3.5, 2];
export function cutsTv(): THREE.Group {
  const c = Object.assign(document.createElement("canvas"), { width: 448, height: 256 }), x = c.getContext("2d")!;
  x.fillStyle = "#3f8f4e";
  x.fillRect(0, 0, 448, 256);
  for (let i = 0; i < 7; i += 2) (x.fillStyle = "#48a05a"), x.fillRect(i * 64, 0, 64, 256);
  x.fillStyle = "#f3f0e4";
  for (let i = 1; i < 7; i++) x.fillRect(i * 64 - 2, 0, 4, 256);
  // (The one with the big hat in the middle, two after him.)
  const man = (px: number, py: number, k: number, shirt: string, hat: string) => {
    x.save();
    x.translate(px, py);
    x.scale(k, k);
    x.strokeStyle = "#1b2233";
    x.lineWidth = 5;
    x.lineCap = "round";
    for (const [ax, ay, bx, by] of [[-6, 26, -16, 52], [6, 26, 20, 46]] as const) (x.beginPath(), x.moveTo(ax, ay), x.lineTo(bx, by), x.stroke());
    x.fillStyle = shirt;
    x.beginPath();
    x.roundRect(-19, -10, 38, 40, 10);
    x.fill();
    x.stroke();
    x.fillStyle = hat;
    x.beginPath();
    x.arc(0, -25, 18, 0, 7);
    x.fill();
    x.stroke();
    x.restore();
  };
  man(96, 128, 1.15, "#f3e6cc", "#c8423a");
  man(338, 146, 1.15, "#f3e6cc", "#c8423a");
  man(222, 112, 1.75, "#27324f", "#f0b84a");
  x.fillStyle = "#1b2233";
  x.fillRect(16, 214, 150, 28);
  x.fillStyle = "#f0b84a";
  x.fillRect(22, 220, 44, 16);
  x.fillStyle = "#f3e6cc";
  x.fillRect(74, 220, 84, 16);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group(), dark = new THREE.MeshStandardMaterial({ color: "#171b24", roughness: 0.5 });
  const box = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, H + 0.24, 0.3), dark), arm = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.3), dark);
  arm.position.z = -0.2;
  const seen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map, toneMapped: false, color: 0xe4e4e4 }));
  seen.position.z = 0.16;
  g.add(box, arm, seen);
  g.position.set(...TV_AT);
  g.rotation.x = 0.16;
  return g;
}
