/**
 * City · a scene of his career that waits in another part of town than Coral Street: the Lot's gate (football.ts), before the Cage (hoops.ts). The same
 * scenes, people, places and camera as there (street-tale.ts, street-tales.ts); only what corner.ts does around them is here, small, for a street that has one.
 */
import * as THREE from "three";
import type { TownRoom } from "@/lib/career/tale/in-town";
import { him, says } from "./notice";
import { StreetTale, type View } from "./street-tale";
import { type Cast, PLACES, cast, doing } from "./street-tales";
import { NOBODY, TaleMark, answered, taleTown, type TaleTown } from "./tale-town";

export interface Part {
  /** The street as it stands now; none while there is none. */
  scene(): THREE.Scene;
  night(): boolean;
  me: { x: number; z: number; heading: number };
  wide(): boolean;
  view(v: Omit<View, "up">): void;
  behind(): Omit<View, "up">;
  turn(yaw: number): void;
  /** His body put there and moved on. */
  body(dt: number, speed: number): void;
  /** Whatever else is on the screen goes while it is told, and comes back. */
  told(on: boolean): void;
}
export class ElsewhereTale {
  private town: TaleTown = NOBODY;
  private mark: TaleMark | null = null;
  private who: Cast | null = null;
  private telling: StreetTale | null = null;
  private ends = () => {};
  private still = 0;
  private put = false;
  private t = 0;
  private asked = false;
  /** Which street it was made for, by its number (not the street itself: that would keep it). */
  private made = "";
  constructor(private readonly room: TownRoom, private readonly p: Part) {}
  private get waits() {
    return this.town.scenes.find((s) => s.room === this.room) ?? null;
  }
  /** He has come to this street: what waits here now. (One at a time.) */
  async look() {
    if (this.asked || this.telling) return;
    this.asked = true;
    try {
      this.town = await taleTown();
      const s = this.waits, here = this.p.scene();
      this.made = here.uuid;
      this.mark?.gone();
      this.mark = s && new TaleMark(PLACES[this.room]!.mark, this.room, s.night);
      if (s && (!this.who || this.who.scene !== s.show.id)) {
        this.who?.gone();
        this.who = null;
        const who = await cast(s, this.p.night(), here, null, this.town.guest?.(s.show.id) ?? null);
        // (Made for a street that is gone by now: not kept.)
        if (this.p.scene() === here) this.who = who;
        else who?.gone();
      }
    } catch {
      // (Whoever can't be made leaves the street as it is: the scene waits in the career.)
      this.town = NOBODY;
    }
    this.asked = false;
  }
  /** The street is thrown away: nothing of it is held here (somebody left standing would keep all of it). */
  gone() {
    this.mark?.gone();
    this.who?.gone();
    [this.mark, this.who, this.telling, this.town, this.still, this.put] = [null, null, null, NOBODY, 0, false];
    this.ends = () => {};
  }
  /** Once a picture, before anything else moves him: true while a scene has him. */
  step(dt: number, stands: boolean): boolean {
    this.t += dt;
    const { p } = this, s = this.waits, place = PLACES[this.room]!, scene = p.scene();
    // (Another street stands here now, built anew behind his back.)
    if (this.made && this.made !== scene.uuid && !this.telling) (this.gone(), (this.made = scene.uuid), void this.look());
    if (this.who) {
      const { ath, at } = this.who;
      if (ath.root.parent !== scene) scene.add(ath.root);
      if (this.who.thing && this.who.thing.parent !== scene) scene.add(this.who.thing);
      ath.root.position.set(at.x, at.y, at.z);
      this.who.step(dt, 0, this.who.side);
    }
    if (this.mark) (this.mark.into(scene), this.mark.step(this.t), this.mark.show(!this.telling));
    if (this.telling) {
      const tale = this.telling;
      him(p.me.x, 0.5, p.me.z);
      p.body(dt, tale.speed);
      tale.step(dt);
      if (!tale.on) ((this.telling = null), this.ends());
      return true;
    }
    if (!s) return false;
    const near = Math.hypot(place.him.x - p.me.x, place.him.z - p.me.z);
    // (Put off, it asks again once he has been away.)
    if (this.put) return (this.put = near < place.near + 6), false;
    this.still = near < place.near && stands ? this.still + dt : 0;
    if (this.still < 0.6) return false;
    this.still = 0;
    let done = false;
    const does = doing(s, { name: this.town.name, cast: this.who, paints: () => undefined });
    p.told(true);
    this.telling = new StreetTale(place, s.show, { over: document.body, me: p.me, wide: p.wide, view: p.view, behind: p.behind, turn: p.turn, says, ...does }, (pick) => ((done = true), answered(s, pick)));
    this.ends = () => {
      does.ends?.();
      p.told(false);
      // (Told: it waits no longer, from this moment. Reading the career again takes a while on a slow phone, and it began a second time.)
      if (done) (this.town = { ...this.town, scenes: this.town.scenes.filter((x) => x !== s) }), void this.look();
      else this.put = true;
    };
    return true;
  }
  /** What is said at the top when he is near. */
  sign(): string {
    const s = this.waits, place = PLACES[this.room]!;
    return s && !this.telling && !this.put && Math.hypot(place.him.x - this.p.me.x, place.him.z - this.p.me.z) < place.near ? `${place.sign} · ${s.line}` : "";
  }
}
