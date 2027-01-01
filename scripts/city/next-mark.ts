/**
 * City · the one thing that comes next in the career he came in from: a gold mark at its place, a line at the top that says where,
 * and, standing there, the button that starts it (the line at the top starts it too) (the career does the starting: the town is closed first). No career: nothing at all.
 */
import * as THREE from "three";
import { asked } from "./from-career";
import { town } from "./town";
import type { CitySpot } from "../../src/lib/park/town";

/** Where each stands (feet), and how close counts as there. */
const SPOT = {
  home: { x: -17.2, z: -24.6, r: 7, said: "your place" },
  gym: { x: 16.2, z: -45.8, r: 8, said: "the Old Gym" },
  lot: { x: 24.6, z: -108, r: 10, said: "the Lot" },
} as const;
export type Spot = keyof typeof SPOT;

let made: { at: Spot; mark: THREE.Sprite; line: HTMLButtonElement; go: HTMLButtonElement } | null | undefined;
function make() {
  const ask = asked(), next = ask?.next;
  if (!next) return null;
  const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
  const x = c.getContext("2d")!;
  x.beginPath();
  x.arc(64, 56, 46, 0, 7);
  x.moveTo(40, 94);
  x.lineTo(64, 124);
  x.lineTo(88, 94);
  x.fillStyle = "#f0b84a";
  x.strokeStyle = "#1b2233";
  x.lineWidth = 9;
  x.stroke();
  x.fill();
  x.fillStyle = "#1b2233";
  x.beginPath();
  x.roundRect(55, 26, 18, 42, 8);
  x.arc(64, 84, 10, 0, 7);
  x.fill();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  // (Seen through walls and palms: it is where he is going.)
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
  mark.renderOrder = 9;
  // (It is also the one tap to it from anywhere in town: walking there is never asked of him.)
  const line = document.createElement("button");
  line.type = "button";
  // (Small and up beside the app's arrow, where it covers no sign of the street's.)
  line.style.cssText = "position:fixed;left:calc(env(safe-area-inset-left) + 64px);top:calc(env(safe-area-inset-top) + 18px);z-index:5;max-width:calc(100vw - 80px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;height:32px;padding:0 11px;border:0;border-radius:999px;background:rgba(13,19,32,.82);color:#f3e6cc;font:700 12px system-ui,sans-serif";
  line.textContent = ask.game ? `Next game: ${ask.game.title} ›` : `Next: ${next.title} · ${SPOT[next.at].said} ›`;
  const go = document.createElement("button");
  go.type = "button";
  go.textContent = next.go;
  go.style.cssText = "position:fixed;right:max(18px,env(safe-area-inset-right));bottom:max(22px,env(safe-area-inset-bottom));z-index:10;min-width:132px;max-width:60vw;height:64px;padding:0 20px;border:0;border-radius:16px;background:#f0b84a;color:#20242c;font:800 19px system-ui,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.4);display:none";
  const start = (game?: boolean) => ((go.disabled = line.disabled = true), (window.parent as unknown as { BB_TOWN?: { go?: (game?: boolean, back?: CitySpot) => void } }).BB_TOWN?.go?.(game, town.where?.[town.at]?.()));
  go.onclick = () => start();
  line.onclick = () => start(!!ask.game);
  document.body.append(line, go);
  return { at: next.at, mark, line, go };
}
/** Where the career's thing is this place, its game comes first: the street's own button (the game that isn't kept) becomes the second
 * one, smaller and above, and says what it is. `mine`: what nextAt said. */
export function second(btn: HTMLElement, mine: boolean, says: string): void {
  if (mine === !!btn.dataset["second"]) return;
  if (mine) {
    btn.dataset["second"] = "1";
    btn.dataset["was"] = btn.style.cssText;
    btn.dataset["words"] = btn.innerHTML;
    btn.textContent = says;
    Object.assign(btn.style, { bottom: "calc(env(safe-area-inset-bottom) + 180px)", background: "rgba(14,24,44,.82)", color: "#f3e6cc", minHeight: "44px", height: "44px", minWidth: "0", padding: "0 16px", fontSize: "14px" });
  } else {
    const shown = btn.style.display;
    btn.style.cssText = btn.dataset["was"]!;
    btn.style.display = shown;
    btn.innerHTML = btn.dataset["words"]!;
    delete btn.dataset["second"];
  }
}
/** Each picture, from the street he is walking: `here` is the spot that street has. True: its button is up, and the door's own goes second.
 *  `named`: the place he stands at has its own line up at the top: that one wins, and "Next" comes back when it has gone. */
export function nextAt(here: Spot, scene: THREE.Object3D, x: number, z: number, t: number, named = false): boolean {
  if (made === undefined) made = make();
  if (!made) return false;
  const p = SPOT[made.at], on = made.at === here, inside = document.documentElement.dataset["within"] === "1";
  made.line.style.display = inside || named ? "none" : "";
  if (!on) return ((made.go.style.display = "none"), false);
  if (made.mark.parent !== scene) scene.add(made.mark);
  const far = Math.hypot(x - p.x, z - p.z);
  made.mark.position.set(p.x, 11 + Math.sin(t * 2.1) * 0.3, p.z);
  // (The same size on the screen near and far, or he loses it down the street.)
  made.mark.scale.setScalar(Math.max(2.2, Math.min(9, far * 0.075)));
  made.mark.visible = far > 4;
  const up = far < p.r && !inside;
  made.go.style.display = up ? "" : "none";
  return up;
}
