/**
 * City · a room is never black and never freezes: the shaders of everything in it are asked for together and waited for in the background
 * (asked for one by one by the first picture, the game stood still: 22 s going into THE SHOE WALL), with words over it until then.
 */
import * as THREE from "three";

/** The words over a room that is still being made, and a bar that moves. Under its buttons, so he can turn round. `gone()` takes it away. */
export function roomCover(shell: HTMLElement, name = ""): { gone(): void } {
  const el = shell.appendChild(document.createElement("div"));
  el.style.cssText = "position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;background:#141c2e;color:#f3e6cc;font:700 18px system-ui,sans-serif;letter-spacing:.08em";
  // (The word stands alone in its own element: the gate and the room timer wait for exactly it.)
  el.appendChild(document.createElement("div")).textContent = "Opening";
  if (name) el.appendChild(document.createElement("div")).textContent = name;
  const track = el.appendChild(document.createElement("div"));
  track.style.cssText = "width:160px;height:6px;border-radius:3px;overflow:hidden;background:rgba(243,230,204,.18)";
  const bar = track.appendChild(document.createElement("div"));
  bar.style.cssText = "width:40%;height:100%;border-radius:3px;background:#f0b84a";
  // (Moved by the browser itself, so it goes on while the room's making holds the page.)
  bar.animate?.([{ transform: "translateX(-100%)" }, { transform: "translateX(250%)" }], { duration: 1100, iterations: Infinity });
  return { gone: () => el.remove() };
}

/** `mirrored`: something in the room draws the scene a second time, into a picture (a mirror), which is a second set of shaders. */
export async function roomShaders(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, mirrored: boolean): Promise<void> {
  await r.compileAsync(scene, cam);
  if (!mirrored) return;
  const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  r.setRenderTarget(t);
  const built = r.compileAsync(scene, cam);
  r.setRenderTarget(null);
  await built;
  t.dispose();
}
