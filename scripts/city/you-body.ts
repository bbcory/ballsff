/**
 * City · his body: how he stands, walks, runs, starts, stops and turns, the same on every street (corner.ts, hoops.ts, street-you.ts).
 * Whoever walks him (you-walk.ts) puts him somewhere and turns him, then calls `step(dt, speed)` once a picture. Everything else is
 * read here from where he was and where he is: which way he really goes, how hard he sets off or pulls up, how fast he comes round.
 * The strides are the game's own (athlete/arcade-walk.ts). Feet in feet, turns in radians, + to his left.
 */
import * as THREE from "three";
import { type Athlete, BI, Drive } from "@/components/rebuild/athlete/athlete";
import { type Sway, sway } from "@/components/rebuild/athlete/sway";
import { speaker } from "./notice";

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};
const near = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Moved further than this from one picture to the next (feet): he was put there, he didn't walk. */
const PUT = 4;
/** The ball of the foot no higher than this is on the ground, and how far a foot is held back at the most (heights). */
const FLAT = 0.019;
const HOLD = 0.2;
/** His left arm, his right: shoulder blade, arm, forearm, hand, fingers. */
const ARMS = [BI.clavp, BI.armp, BI.armp + 1, BI.handp, BI.fingp, BI.clavn, BI.armn, BI.armn + 1, BI.handn, BI.fingn] as const;
const UP = new THREE.Vector3(0, 1, 0);
const LEGS = [[BI.thighp, BI.footp], [BI.thighn, BI.footn]] as const;

export class Body {
  clock = 0;
  /** A ball is in his hands (street-ball-play.ts): the arms dribble, and neither swing loose nor rest. */
  ball = false;
  /** Which way of going (arcade-walk.ts GAITS). */
  gait = "";
  /** How he stands just now. */
  stand = "i_tall";
  private readonly d = new Drive();
  private first = true;
  private at = { x: 0, z: 0, h: 0 };
  /** How fast he goes, forward and to his left, and how fast he comes round, each without the jitter of single pictures. */
  private vf = 0;
  private vl = 0;
  private round = 0;
  private hard = 0;
  private side = 0;
  /** How much taller than a player on the court he goes (heights). */
  private lift = 0;
  private readonly foot = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly turned = [new THREE.Quaternion(), new THREE.Quaternion()];
  /** Where each foot came down, how far it is held from where the stride has it, and whether it is down. */
  private readonly plant = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly slip = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly down = [false, false];
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly leg: number;
  /** His hems, long hair and chain, which come along a moment later (athlete/sway.ts). */
  private readonly cloth: Sway | null;

  constructor(
    readonly ath: Athlete,
    private readonly seed = 0.3,
  ) {
    const b = ath.bones;
    this.hang();
    this.leg = (b[BI.shinp]!.position.length() + b[BI.footp]!.position.length()) * 0.992;
    this.cloth = sway(ath.root);
  }

  /** How his arms hang when he stands. */
  private readonly hung = ARMS.map(() => new THREE.Quaternion());
  private calm = 0;
  /** How much of his arms is out for a walk (0 to 1). */
  private loose = 0;
  private readonly swing = [0, 0];
  private stoodFor = 0;
  private ran = 0;
  private n = 0;
  private next = 7;
  private rnd(k: number) {
    return ((Math.imul(this.n * 17 + k, 2246822519) >>> 9) & 1023) / 1023;
  }
  /** Nobody touches the thumb: he stands; after a while hands on his hips; and after a long run he wipes his face first. */
  private idles(dt: number, v: number) {
    if (v > 1.6) this.ran = Math.min(9, this.ran + dt);
    else this.ran = Math.max(0, this.ran - dt * 0.35);
    this.stoodFor += dt;
    const go = (how: string, secs: number) => ([this.stand, this.next, this.stoodFor, this.n] = [how, secs, 0, this.n + 1]);
    if (v > 0.06 || Math.abs(this.round) > 0.6) {
      if (this.stand !== "i_tall") go("i_tall", 6);
      this.next = Math.max(this.next, this.stoodFor + 5);
    } else if (this.stand === "i_tall" && this.ran > 5 && this.calm > 0.7) (this.ran = 0), go("i_wipe", 2.6);
    else if (this.stoodFor > this.next) this.stand === "i_tall" ? go("i_hips", 6 + this.rnd(1) * 5) : go("i_tall", 8 + this.rnd(2) * 8);
  }
  private look = 0;
  private lookV = 0;
  private to = 0;
  private until = 2;
  /** His head: at whoever talks to him, round about while he stands, into the curve while he goes. */
  private head(dt: number, v: number) {
    const { ath } = this;
    const h = ath.root.rotation.y;
    const s = speaker(ath.root.position.x, ath.root.position.z);
    const at = s ? near(Math.atan2(s.x - ath.root.position.x, s.z - ath.root.position.z) - h) : 9;
    this.until -= dt;
    if (Math.abs(at) < 1.7 && v < 1.4) this.to = clamp(at, -1.15, 1.15);
    else if (v > 0.1) this.to = clamp(this.round * 0.11, -0.6, 0.6);
    else if (this.until < 0) {
      // (Somewhere, and back to straight ahead in between.)
      this.n++;
      this.to = this.to === 0 ? (this.rnd(3) - 0.5) * 1.5 : 0;
      this.until = 1.4 + this.rnd(4) * 3;
    }
    if (this.first) [this.look, this.lookV] = [0, 0];
    const w = v > 0.1 ? 11 : 6;
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 90) {
      const q = Math.min(left, 1 / 90);
      this.lookV += (w * w * (this.to - this.look) - 2 * w * this.lookV) * q;
      this.look += this.lookV * q;
    }
    if (Math.abs(this.look) < 0.003) return;
    for (const [b, k] of [[BI.chest, 0.1], [BI.neck, 0.35], [BI.head, 0.55]] as const) {
      ath.bones[b]!.rotateOnWorldAxis(UP, this.look * k);
      ath.bones[b]!.updateWorldMatrix(false, true);
    }
  }
  private hang() {
    const { ath } = this;
    ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, stand: "i_tall" as never, snap: true, clock: 0, seed: this.seed });
    ath.finish(this.d, 1 / 60, true);
    this.keepArms();
  }
  private keepArms() {
    ARMS.forEach((b, i) => this.hung[i]!.copy(this.ath.bones[b]!.quaternion));
  }
  /** Out for a walk his arms hang as they do when he stands and swing against his legs; from a jog on they are a runner's. */
  private arms(dt: number, v: number) {
    const { ath, hung, swing } = this;
    const want = clamp((v - 0.04) / 0.2, 0, 1) * (1 - clamp((v - 1.05) / 0.45, 0, 1));
    // (In its own time: from a stand into a run it would be two pictures.)
    this.loose = this.first ? want : this.loose + clamp(want - this.loose, -5 * dt, 5 * dt);
    const k = smooth(this.loose);
    if (k < 0.004) return void swing.fill(0);
    // Which way his legs are: how far each foot is ahead of the other (heights), as he faces.
    const h = ath.root.rotation.y;
    const ahead = (this.foot[0]!.x - this.foot[1]!.x) * Math.sin(h) + (this.foot[0]!.z - this.foot[1]!.z) * Math.cos(h);
    const across = this.p.set(Math.cos(h), 0, -Math.sin(h));
    for (const s of [0, 1] as const) {
      // (The arm on the other side of the leg that is ahead goes ahead. A little late: it hangs.)
      const to = clamp(((s ? 1 : -1) * ahead) / ath.H, -0.35, 0.35) * 1.25 + 0.05;
      swing[s] = this.first ? to : swing[s]! + (to - swing[s]!) * (1 - Math.exp(-15 * dt));
      const n = ARMS.length / 2;
      for (let i = 0; i < n; i++) {
        const b = ath.bones[ARMS[s * n + i]!]!;
        const q = this.q.copy(hung[s * n + i]!);
        b.quaternion.slerp(q, k);
      }
      ath.root.updateMatrixWorld(true);
      const [arm, fore] = [ath.bones[s ? BI.armn : BI.armp]!, ath.bones[(s ? BI.armn : BI.armp) + 1]!];
      arm.rotateOnWorldAxis(across, -swing[s]! * k);
      ath.root.updateMatrixWorld(true);
      // (Going ahead the elbow gives.)
      fore.rotateOnWorldAxis(across, -(0.12 + Math.max(0, swing[s]!) * 0.8) * k);
    }
    ath.root.updateMatrixWorld(true);
  }

  /** From here on, anew (other clothes, another place). */
  fresh() {
    this.first = true;
  }

  step(dt: number, speed: number) {
    const { ath, at } = this;
    const H = ath.H;
    const [x, z, h] = [ath.root.position.x, ath.root.position.z, ath.root.rotation.y];
    const [dx, dz] = [x - at.x, z - at.z];
    const far = Math.hypot(dx, dz);
    if (far > PUT) this.first = true;
    this.at = { x, z, h };
    this.clock += dt;
    if (this.first) [this.vf, this.vl, this.round, this.hard, this.side] = [speed / H, 0, 0, 0, 0];
    else if (dt > 0) {
      // Which way he goes against which way he faces: a body that comes round goes a little sideways for a moment.
      const off = far > 0.004 && speed > 0.3 ? clamp(near(Math.atan2(dx, dz) - h), -1.2, 1.2) : 0;
      const e = 1 - Math.exp(-30 * dt);
      const [f, l] = [(speed / H) * Math.cos(off), (speed / H) * Math.sin(off)];
      const was = this.vf;
      this.vf += (f - this.vf) * e;
      this.vl += (l - this.vl) * e;
      const turn = near(h - at.h) / dt;
      this.round += (clamp(turn, -14, 14) - this.round) * (1 - Math.exp(-22 * dt));
      this.hard += (clamp((this.vf - was) / dt, -14, 14) - this.hard) * (1 - Math.exp(-40 * dt));
      // Into the curve: what holds him on it.
      this.side += (clamp(this.vf * this.round, -11, 11) - this.side) * (1 - Math.exp(-16 * dt));
    }
    const v = Math.hypot(this.vf, this.vl);
    ath.move({
      dt,
      vf: this.vf,
      vl: this.vl,
      // (Setting off for a stroll takes no lunge; pulling up from a run he is still no player on defense.)
      af: this.hard > 0 ? this.hard * smooth((v - 0.95) / 0.6) : this.hard * 0.7,
      al: this.side,
      low: false,
      ball: this.ball,
      stand: this.stand as never,
      snap: this.first,
      clock: this.clock,
      seed: this.seed,
      gait: this.gait,
      // (On the spot he steps round. On his way the curve does it.)
      turn: this.round * 0.22 * (1 - smooth((v - 0.5) / 0.6)),
    });
    ath.finish(this.d, dt, this.first);
    ath.root.updateMatrixWorld(true);
    if (v < 0.03 && Math.abs(this.round) < 0.1) this.calm += dt;
    else this.calm = 0;
    if (this.calm > 0.5 && this.stand === "i_tall" && this.stoodFor > 0.8) this.keepArms();
    if (this.ball) [this.stand, this.stoodFor, this.loose] = ["i_tall", 0, 0];
    else this.idles(dt, v);
    this.stands(dt, v);
    if (!this.ball) this.arms(dt, v);
    this.head(dt, v);
    this.cloth?.step(dt, this.first);
    this.first = false;
  }

  /**
   * A player goes low, ready for anything; somebody in the street is taller, the less so the faster he goes. And a foot that is on the
   * ground stays where it came down until it leaves it: what a leg can't reach the hips give.
   */
  private stands(dt: number, v: number) {
    const { ath, foot, turned, plant, slip, down } = this;
    const [H, hips] = [ath.H, ath.bones[BI.hips]!];
    let up = 0.034 * H * (1 - 0.75 * smooth((v - 1.1) / 1.2)) * smooth(v / 0.3);
    LEGS.forEach(([t, f], k) => {
      const an = ath.bones[f]!.getWorldPosition(foot[k]!);
      ath.bones[f]!.getWorldQuaternion(turned[k]!);
      const toe = ath.bones[f + 1]!.getWorldPosition(this.p);
      const off = slip[k]!;
      const on = !this.first && toe.y - ath.root.position.y < FLAT * H;
      if (on) {
        if (!down[k]) plant[k]!.set(toe.x + off.x, 0, toe.z + off.z);
        off.set(plant[k]!.x - toe.x, 0, plant[k]!.z - toe.z);
        const m = off.length();
        // Left behind further than that he drags it along: he has been turned or carried off faster than anybody steps.
        if (m > HOLD * H) {
          off.multiplyScalar((HOLD * H) / m);
          plant[k]!.set(toe.x + off.x, 0, toe.z + off.z);
        }
      } else if (this.first) off.set(0, 0, 0);
      else off.multiplyScalar(Math.exp(-16 * dt));
      down[k] = on;
      an.add(off);
      const j = ath.bones[t]!.getWorldPosition(this.p);
      const reach = Math.sqrt(Math.max(0, this.leg ** 2 - (j.x - an.x) ** 2 - (j.z - an.z) ** 2)) - (j.y - an.y);
      if (on || reach > 0) up = Math.min(up, reach);
    });
    up = Math.max(-0.05 * H, up);
    // (Dribbling on a walk he stands up out of it, loose; low is for a run. As far as his legs reach.)
    if (this.ball) up += 0.075 * H * (1 - smooth((v - 2.4) / 1.6));
    // (Down at once where a leg needs it, up in its own time.)
    this.lift = this.first ? up : this.lift + (up - this.lift) * Math.min(1, dt * (up < this.lift ? 30 : 14));
    if (Math.abs(this.lift) < 0.002 && slip[0]!.lengthSq() + slip[1]!.lengthSq() < 1e-5) return;
    hips.position.y += this.lift;
    ath.root.updateMatrixWorld(true);
    const legs = ath as unknown as { bend(i: number, to: THREE.Vector3, foot: boolean, end: number): void };
    LEGS.forEach(([t, f], k) => {
      legs.bend(t, foot[k]!, true, 2);
      ath.root.updateMatrixWorld(true);
      ath.bones[f]!.quaternion.copy(ath.bones[f]!.parent!.getWorldQuaternion(this.q).invert().multiply(turned[k]!));
    });
    ath.root.updateMatrixWorld(true);
  }
}
