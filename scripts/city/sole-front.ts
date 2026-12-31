/** City · SOLE DOCTOR from Hoops Street: the shutter up on a warm shop, its name over it. One small painted canvas, no files. */
import * as THREE from "three";

export function soleFront(night: boolean): THREE.Mesh {
  const c = document.createElement("canvas");
  [c.width, c.height] = [520, 360];
  const g = c.getContext("2d")!;
  g.fillStyle = "#1f6f74";
  g.fillRect(0, 0, 520, 360);
  // The name board.
  g.fillStyle = "#14161b";
  g.fillRect(16, 14, 488, 74);
  g.fillStyle = "#f6e2b0";
  g.font = "800 50px system-ui,sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("SOLE DOCTOR", 260, 53);
  // The open front: the shutter rolled up, warm inside, a lamp, lasts on a shelf, a bench.
  g.fillStyle = "#8b919c";
  for (let y = 100; y < 130; y += 10) g.fillRect(24, y, 472, 8);
  const warm = g.createRadialGradient(260, 190, 20, 260, 240, 300);
  warm.addColorStop(0, "#ffd98a");
  warm.addColorStop(1, "#7a4a2a");
  g.fillStyle = warm;
  g.fillRect(24, 130, 472, 230);
  g.strokeStyle = g.fillStyle = "#2a1f1c";
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(260, 130);
  g.lineTo(260, 170);
  g.stroke();
  g.fillRect(228, 170, 64, 16);
  g.fillRect(48, 214, 150, 8);
  g.fillRect(322, 214, 150, 8);
  for (const x of [70, 120, 170, 350, 400, 450]) g.fillRect(x - 17, 196, 34, 18);
  g.fillStyle = "#8a5a34";
  g.fillRect(110, 284, 300, 20);
  g.fillRect(126, 304, 16, 56);
  g.fillRect(378, 304, 16, 56);
  g.fillStyle = "#f4f4f0";
  g.fillRect(214, 268, 92, 16);
  g.fillStyle = "#e8532a";
  g.fillRect(222, 248, 76, 20);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(13, 9), new THREE.MeshBasicMaterial({ map, color: night ? "#ffffff" : "#e8e2d8", toneMapped: false }));
  // (On the left side's wall, facing the street.)
  m.position.set(-23.7, 5, 3.5);
  m.rotation.y = Math.PI / 2;
  return m;
}
