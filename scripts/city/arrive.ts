/**
 * City · a new career's first moment, once: down his own street from above to number 14, his parent steps out and says one line, and the
 * picture goes back behind him for his thumb. Skip is the screen's around this page (town-screen.tsx), up from the first second. Feet, seconds.
 */
import type * as THREE from "three";
import type { TaleShow } from "@/lib/career/tale/engine";
import { alive } from "./full";
import { NEAR } from "./people";
import { asParent } from "./city-home";
import type { FromHome } from "@/lib/city/from-home";
import { between, type View } from "./street-tale";
import { TaleTalk } from "./tale-talk";
import { asked } from "./from-career";

type Look = Omit<View, "up">;
/** Number 14's door (walk-map.ts, "YOUR PLACE"), where the parent comes to, and where he stands for it. */
const DOOR = { x: -23.4, z: -22.3 }, OUT = { x: -20.2, z: -22.3 }, HIM = { x: -16.6, z: -23.4 };
/** From over the rooftops at the top of the street, then in front of the door. Upright needs its own: the picture is narrow. */
const HIGH: Record<"wide" | "up", Look> = {
  wide: { from: [8, 40, 40], to: [-10, 6, -34], deg: 44 },
  up: { from: [6, 46, 42], to: [-9, 4, -34], deg: 64 },
};
const DOORSTEP: Record<"wide" | "up", Look> = {
  wide: { from: [-6, 7.5, -10], to: [-20, 4.6, -23.5], deg: 36 },
  up: { from: [-1, 9, -5], to: [-19, 4.4, -23.6], deg: 46 },
};
/** When: the glide down, the door, the line at the latest, and the way back behind him. */
const GLIDE = [1, 7.5] as const, STEPS = [6.8, 9] as const, SAYS = 9.2, BACK = 2.2;
const smooth = (u: number) => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };

export interface ArriveStreet {
  me: { x: number; z: number; heading: number };
  wide(): boolean;
  view(v: Look): void;
  behind(): Look;
  turn(yaw: number): void;
  into: THREE.Object3D;
  night: boolean;
  home: FromHome | null;
  keep(gone: () => void): void;
  /** It is over: the street is his. */
  done(): void;
}

export function arrival(s: ArriveStreet): { step(dt: number): boolean; readonly speed: number } {
  const ask = asked()!.arrive!;
  const dad = NEAR.find((n) => n.id === "city-dad")!;
  const one = alive(asParent(dad, s.home), s.night, 1, 0);
  s.keep(one.gone);
  one.ath.root.position.set(DOOR.x, 0.5, DOOR.z);
  one.ath.root.rotation.y = Math.PI / 2;
  one.ath.root.visible = false;
  s.into.add(one.ath.root);
  Object.assign(s.me, { x: HIM.x, z: HIM.z, heading: -Math.PI / 2 });
  let t = 0, talk: TaleTalk | null = null, over = -1, last = HIGH.wide, done = false, saidFor = 0;
  s.turn(Math.PI);
  return {
    speed: 0,
    step(dt: number) {
      if (done) return false;
      t += dt;
      const which = s.wide() ? "wide" : "up";
      if (t >= STEPS[0]) {
        const k = smooth((t - STEPS[0]) / (STEPS[1] - STEPS[0]));
        one.ath.root.visible = true;
        one.ath.root.position.x = DOOR.x + (OUT.x - DOOR.x) * k;
        one.step(dt, k > 0 && k < 1 ? 2.4 : 0);
      }
      if (t >= SAYS && !talk) {
        const who = ask.who;
        talk = new TaleTalk(document.body, { beats: [{ id: "parent", name: who, t: ask.line }], tale: {} } as unknown as TaleShow, {
          line: () => undefined,
          asks: () => undefined,
          done: () => undefined,
          ends: () => (over = t),
        });
        talk.next();
      }
      if (talk && !talk.over) {
        talk.step(dt);
        saidFor += dt;
        // (A tap goes on; left alone it goes on by itself.)
        if (saidFor > 3 + ask.line.length / 14) talk.next();
      }
      if (over >= 0) {
        const k = smooth((t - over) / BACK);
        s.view(between(last, s.behind(), k));
        if (k >= 1) (done = true), s.done();
        return !done;
      }
      last = between(HIGH[which], DOORSTEP[which], smooth((t - GLIDE[0]) / (GLIDE[1] - GLIDE[0])));
      s.view(last);
      return true;
    },
  };
}
