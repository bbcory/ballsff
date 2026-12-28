/**
 * City · who is out at which hour. Day has the kids with their chalk, night a queue at Lou's; as the hour turns each of them comes or goes by himself, one at a time, and only
 * while nobody could see it: where he is and where he will be are both out of the picture, or the whole street is. Pure (comings.test.ts).
 */
export interface Coming {
  /** Every place that has to be out of sight: where he is now, and where he is afterwards. */
  at(): readonly (readonly [x: number, y: number, z: number])[];
  /** Now he is as it is at night, or by day. */
  turn(night: boolean): void;
  /** Not just now (the porter in the middle of his round). */
  busy?(): boolean;
}
export class Comings {
  private readonly all: { who: Coming; night: boolean }[] = [];
  private next = 0;
  private waits = 0;
  /** `night`: how they were put there. */
  add(who: Coming, night: boolean): void {
    this.all.push({ who, night });
  }
  /** How many are still as it was before. */
  late(night: boolean): number {
    return this.all.filter((c) => c.night !== night).length;
  }
  /** Once a picture. `seen`: could any of somebody who stands there be seen? At most one of them each quarter of a second, so no picture has more than one to do. */
  tick(dt: number, night: boolean, seen: (at: readonly [number, number, number]) => boolean): void {
    this.waits -= dt;
    if (this.waits > 0 || !this.all.length) return;
    this.waits = 0.25;
    for (let k = 0; k < this.all.length; k++) {
      const c = this.all[(this.next + k) % this.all.length]!;
      if (c.night === night || c.who.busy?.() || c.who.at().some(seen)) continue;
      c.night = night;
      c.who.turn(night);
      this.next = (this.next + k + 1) % this.all.length;
      return;
    }
  }
}
