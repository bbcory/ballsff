/**
 * City · a scene of his career that waits in the town (src/lib/career/tale/in-town.ts): which one, and the small mark over its door that
 * says somebody has something to say to him. Read from the career played last on this phone; nothing of it is written here.
 */
import * as THREE from "three";
import type { FullPerson } from "./people";
import { comesHome, guestOf } from "./tale-cast";
import { theirs } from "./from-career";
import { listCareers, loadCareer } from "@/lib/career/store";
import { type TownScene, louBoard, soapOnMirror, squareOf, tellTown, toldInTown, waitingInTown, wallOf } from "@/lib/career/tale/in-town";

export interface TaleTown {
  scenes: TownScene[];
  /** The barber has written on the mirror. */
  soap: boolean;
  /** Lou's board; null: what it says for everybody. */
  board: ReturnType<typeof louBoard>;
  /** The first panel on the wall across the lane (wall-panel.ts). */
  wall: string | null;
  /** The second square beside it. */
  square: string | null;
  /** Who comes for one of these scenes and isn't of the street (tale-cast.ts). */
  guest?: (scene: string) => FullPerson | null;
  /** Who comes to his own place for one (home-tales.ts), by the career's name for them. */
  person?: (who: string) => FullPerson | null;
  /** His last name, his number. */
  name: string;
  num: string;
}
export const NOBODY: TaleTown = { scenes: [], soap: false, board: null, wall: null, square: null, name: "", num: "" };
export async function taleTown(list: typeof listCareers = listCareers, load: typeof loadCareer = loadCareer): Promise<TaleTown> {
  try {
    const cards = theirs((await Promise.all([list("nba"), list("nfl")])).flat().flatMap((c) => (c ? [c] : [])));
    for (const c of cards) {
      const save = await load(c.sport, c.slot).catch(() => null);
      if (save) return { guest: (id) => guestOf(save, id), person: (who) => comesHome(save, who), scenes: waitingInTown(save, toldInTown()), soap: soapOnMirror(save, toldInTown()), board: louBoard(save, toldInTown()), wall: wallOf(save, toldInTown()), square: squareOf(save, toldInTown()), name: save.player.last, num: save.player.num };
    }
  } catch {
    // (A save that can't be read is no career to the street.)
  }
  return NOBODY;
}
/** He has answered. */
export const answered = (t: TownScene, pick: string) => tellTown({ ...t.of, id: t.show.id, pick });

/** Over whose door it hangs (feet): out from the wall, over the awning. */
export const OVER_DOOR = [-20.2, 10.2, -61.9] as const, OVER_HIS = [-20.2, 11.4, -22.3] as const;
/** A speech bubble with three dots that rises and falls a little. One draw. */
export class TaleMark {
  private readonly sprite: THREE.Sprite;
  constructor(readonly at: readonly [number, number, number], readonly room?: TownScene["room"], readonly night?: true) {
    const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
    const x = c.getContext("2d")!;
    x.lineJoin = "round";
    x.beginPath();
    x.roundRect(10, 12, 108, 76, 26);
    x.moveTo(48, 84);
    x.lineTo(62, 116);
    x.lineTo(80, 84);
    // (The street's own bubble: paper with an ink line, speech.ts.)
    x.fillStyle = "#fff5df";
    x.strokeStyle = "#1b2233";
    x.lineWidth = 11;
    x.stroke();
    x.fill();
    x.fillStyle = "#1b2233";
    for (const at of [38, 64, 90]) (x.beginPath(), x.arc(at, 50, 8.5, 0, 7), x.fill());
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    this.sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    this.sprite.position.set(...at);
    this.sprite.scale.setScalar(2.6);
    // (Close to the camera it would fill the picture: there it is gone, and the words at the top say the same.)
    this.sprite.onBeforeRender = (_r, _s, cam) => void (this.sprite.material.opacity = THREE.MathUtils.smoothstep(this.sprite.position.distanceTo(cam.position), 9, 14));
  }
  into(s: THREE.Object3D) {
    if (this.sprite.parent !== s) s.add(this.sprite);
  }
  step(t: number) {
    this.sprite.position.y = this.at[1] + Math.sin(t * 2.1) * 0.16;
  }
  show(on: boolean) {
    this.sprite.visible = on;
  }
  gone() {
    this.sprite.removeFromParent();
    this.sprite.material.map?.dispose();
    this.sprite.material.dispose();
  }
}
