/**
 * City · a scene of his career that waits in the town (src/lib/career/tale/in-town.ts): which one, and the small mark over its door that
 * says somebody has something to say to him. Read from the career played last on this phone; nothing of it is written here.
 */
import * as THREE from "three";
import { listCareers, loadCareer } from "@/lib/career/store";
import { type TownScene, soapOnMirror, tellTown, toldInTown, waitingInTown } from "@/lib/career/tale/in-town";

export interface TaleTown {
  scene: TownScene | null;
  /** The barber has written on the mirror. */
  soap: boolean;
}
export async function taleTown(list: typeof listCareers = listCareers, load: typeof loadCareer = loadCareer): Promise<TaleTown> {
  try {
    const cards = (await Promise.all([list("nba"), list("nfl")])).flat().flatMap((c) => (c ? [c] : [])).sort((a, b) => b.updated - a.updated);
    for (const c of cards) {
      const save = await load(c.sport, c.slot).catch(() => null);
      if (save) return { scene: waitingInTown(save, toldInTown()), soap: soapOnMirror(save, toldInTown()) };
    }
  } catch {
    // (A save that can't be read is no career to the street.)
  }
  return { scene: null, soap: false };
}
/** He has answered. */
export const answered = (t: TownScene, pick: string) => tellTown({ ...t.of, id: t.show.id, pick });

/** Over whose door it hangs (feet): out from the wall, over the awning. */
const OVER: Record<TownScene["room"], [number, number, number]> = { "FRESH CUTS": [-20.2, 10.2, -61.9] };
/** A speech bubble with three dots that rises and falls a little. One draw. */
export class TaleMark {
  private readonly sprite: THREE.Sprite;
  constructor(room: TownScene["room"]) {
    const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
    const x = c.getContext("2d")!;
    x.lineJoin = "round";
    x.beginPath();
    x.roundRect(10, 12, 108, 76, 26);
    x.moveTo(48, 84);
    x.lineTo(62, 116);
    x.lineTo(80, 84);
    x.fillStyle = "#e8735a";
    x.strokeStyle = "#fff8ec";
    x.lineWidth = 9;
    x.stroke();
    x.fill();
    x.fillStyle = "#fff8ec";
    for (const at of [38, 64, 90]) (x.beginPath(), x.arc(at, 50, 8.5, 0, 7), x.fill());
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.sprite.position.set(...OVER[room]);
    this.sprite.scale.setScalar(2.6);
    this.y = OVER[room][1];
  }
  private readonly y: number;
  into(s: THREE.Object3D) {
    if (this.sprite.parent !== s) s.add(this.sprite);
  }
  step(t: number) {
    this.sprite.position.y = this.y + Math.sin(t * 2.1) * 0.16;
  }
  gone() {
    this.sprite.removeFromParent();
    this.sprite.material.map?.dispose();
    this.sprite.material.dispose();
  }
}
