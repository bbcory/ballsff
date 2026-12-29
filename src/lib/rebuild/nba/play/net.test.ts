import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import type { NAttrs } from "../types";
import { GuestLink, HostLink, SNAP_EVERY, type NetInput } from "./net";
import { HOLD_MAX, IDEAL, LIFT } from "./shot";
import { HoopSim, IN, MOVES, type PPlayer } from "./sim";

const attrs = (v: number): NAttrs => ({ ins: v, mid: v, tp: v, ft: v, hnd: v, pas: v, orb: v, drb: v, idf: v, pdf: v, stl: v, blk: v, ath: v, iq: v });
const POS = ["PG", "SG", "SF", "PF", "C"] as const;
const roster = (v: number, tag: string): PPlayer[] =>
  [0, 1].flatMap((b) => POS.map((p, k) => ({ id: `${tag}${b}${p}`, n: `${p} ${tag}${b}`, j: String(k + 1 + b * 5), p, ht: 75 + k * 2, a: attrs(v - b * 6), td: { us: 50, t3: 50, rim: 50, fd: 50 } })));
const opts = (human: [boolean, boolean]) => ({ seed: 44, off: [], teams: [roster(78, "h"), roster(77, "a")] as [PPlayer[], PPlayer[]], mode: "game" as const, quarter: 1, human });

describe("two phones", () => {
  it("the ball goes on between pictures only when asked: otherwise it is where the last picture had it, to the last bit", () => {
    const host = new HoopSim(opts([false, false]));
    const link = new HostLink(host);
    const still = new GuestLink(new HoopSim(opts([false, true])));
    const gliding = new GuestLink(new HoopSim(opts([false, true])), 1, true);
    let moved = 0;
    let inAir = 0;
    for (let k = 0; k < 60 * 120; k++) {
      host.step();
      if (!link.due()) continue;
      const snap = JSON.parse(JSON.stringify(link.snap()));
      still.apply(snap);
      gliding.apply(snap);
      for (let i = 0; i < 4; i++) {
        still.ease(1 / 60);
        gliding.ease(1 / 60);
        const b = still.sim.ball;
        if (b.state === "held") continue;
        inAir++;
        expect([b.x, b.y, b.z]).toEqual([snap.b[1] / 20, snap.b[2] / 20, snap.b[3] / 20]);
        const g = gliding.sim.ball;
        if (g.x !== b.x || g.y !== b.y) moved++;
      }
    }
    expect(inAir).toBeGreaterThan(100);
    expect(moved).toBeGreaterThan(50);
  });

  it("the guest's copy follows the host's game through a whole game, lost snaps and all", () => {
    const host = new HoopSim(opts([false, false]));
    const link = new HostLink(host);
    const guest = new GuestLink(new HoopSim(opts([false, true])));
    const rng = makeRng(1);
    let worst = 0;
    let snaps = 0;
    for (let k = 0; k < 60 * 60 * 30 && host.phase !== "final"; k++) {
      host.step();
      if (!link.due()) continue;
      const snap = JSON.parse(JSON.stringify(link.snap()));
      // One in ten never arrives.
      if ((host.phase as string) !== "final" && rng.next() < 0.1) continue;
      expect(guest.apply(snap)).toBe(true);
      snaps++;
      for (let i = 0; i < 5; i++) guest.ease(1 / 60);
      for (let i = 0; i < host.ents.length; i++) {
        const a = host.ents[i]!;
        const b = guest.sim.ents[i]!;
        expect(b.pl.id).toBe(a.pl.id);
        expect(b.side).toBe(a.side);
        worst = Math.max(worst, Math.hypot(a.x - b.x, a.y - b.y));
      }
      expect(guest.sim.score).toEqual(host.score);
      expect(guest.sim.offTeam).toBe(host.offTeam);
      expect(guest.sim.q).toBe(host.q);
    }
    expect(host.phase).toBe("final");
    expect(guest.sim.phase).toBe("final");
    expect(snaps).toBeGreaterThan(500);
    // Never more than a step or two of running away from the real thing.
    // Even with a snap lost, a sprinting player is never more than a few feet from the real thing.
    expect(worst).toBeLessThan(4);
    // An old snap that turns up late is ignored.
    expect(guest.apply({ ...link.snap(), k: 5 })).toBe(false);
  }, 60_000);

  it("every dribble move arrives as itself, and only a man on fire looks it", () => {
    const host = new HoopSim(opts([false, false]));
    const link = new HostLink(host);
    const guest = new GuestLink(new HoopSim(opts([false, true])));
    MOVES.forEach((_, mk) => {
      for (const on of [false, true]) {
        host.step();
        const p = host.ents[3]!;
        p.mk = mk;
        p.mv = 9;
        p.hot = on;
        p.cut = 0;
        guest.apply(JSON.parse(JSON.stringify(link.snap())));
        const g = guest.sim.ents[3]!;
        expect([g.mk, g.hot, g.cut, g.mv > 0]).toEqual([mk, on, 0, true]);
      }
    });
  });

  it("the guest only ever moves its own team, and junk is dropped", () => {
    const host = new HoopSim(opts([true, true]));
    const link = new HostLink(host);
    for (let k = 0; k < 20; k++) host.step();
    expect(link.take([99, 0, 0])).toBe(false);
    expect(link.take([IN.stick, Number.NaN, 0])).toBe(false);
    // Home has the ball. A guest's PASS and SHOOT do nothing to it; its stick moves its own defender.
    const holder = host.ball.holder;
    link.take([IN.pass, 0, 0]);
    link.take([IN.shootDown, 0, 0]);
    link.take([IN.stick, 127, 0]);
    const mine = host.ents[host.ctrl[1]]!;
    const x0 = mine.x;
    for (let k = 0; k < 30; k++) host.step();
    expect(host.ball.holder).toBe(holder);
    expect(host.ents[holder]!.shot).toBeNull();
    expect(mine.team).toBe(1);
    expect(mine.x).toBeGreaterThan(x0 + 1);
    expect(host.inputs.every((i) => i[1] === 1)).toBe(true);
  });

  it("a release is judged on the step the shooter saw, not on when it arrived", () => {
    const shot = (lag: number, claim: (seen: number) => number) => {
      const sim = new HoopSim({ seed: 3, off: [roster(80, "s")[0]!], feed: true, spots: [[25, 30]] });
      sim.shootDown(0);
      for (let k = 0; k < IDEAL.jumper + lag; k++) sim.step();
      sim.shootUp(0, claim(IDEAL.jumper));
      const ev = sim.events.find((e) => e.k === "release");
      return ev && ev.k === "release" ? ev.grade : "none";
    };
    // Let go at the top; the message took six steps (a tenth of a second) to arrive.
    expect(shot(6, (seen) => seen)).toBe("perfect");
    // The same arrival with no claim is late by those six steps.
    expect(shot(6, () => 0)).not.toBe("perfect");
    // A claim from long ago, or from the future, is not believed.
    expect(shot(40, (seen) => seen)).toBe("late");
    expect(shot(-14, (seen) => seen)).toBe("early");
    expect(LIFT.jumper).toBeLessThan(IDEAL.jumper);
  });

  it("plain rules: the host waits for a far person's release as long as his line needs, never past his landing", () => {
    // `late`: how many steps behind his phone says it is; `after`: steps past the top at which the ball has left.
    const leaves = (late: number) => {
      const sim = new HoopSim({ seed: 3, off: [roster(80, "s")[0]!], feed: true, spots: [[25, 30]] });
      sim.seen(0, late);
      sim.shootDown(0);
      // (Held on to: at the very latest he lands on the step the ball leaves, and the shot is put away.)
      let shot = sim.ents[0]!.shot;
      for (let k = 0; k < 200; k++) {
        sim.step();
        shot ??= sim.ents[0]!.shot;
        if (shot && shot.rel >= 0) return shot.rel - shot.ideal;
      }
      return -1;
    };
    // Nobody far, or a good line: as before.
    for (const late of [0, 8, 14]) expect(leaves(late)).toBe(HOLD_MAX);
    expect(leaves(15)).toBe(25);
    // However far behind, not after he is back down.
    for (const late of [20, 34]) expect(leaves(late)).toBe(IDEAL.jumper - LIFT.jumper);
  });

  it("plain rules: a release 0.4 seconds old is believed from a far phone, and only from a far one", () => {
    const grade = (late: number) => {
      const sim = new HoopSim({ seed: 3, off: [roster(80, "s")[0]!], feed: true, spots: [[25, 30]] });
      sim.seen(0, late);
      sim.shootDown(0);
      for (let k = 0; k < IDEAL.jumper + 24; k++) sim.step();
      sim.shootUp(0, IDEAL.jumper);
      for (let k = 0; k < 4; k++) sim.step();
      const ev = sim.events.find((e) => e.k === "release");
      return ev && ev.k === "release" ? ev.grade : "none";
    };
    expect(grade(24)).toBe("perfect");
    expect(grade(0)).toBe("late");
  });

  it("the guest's buttons become messages, and the shot's clock keeps counting between snaps", () => {
    const host = new HoopSim(opts([false, true]));
    const link = new HostLink(host);
    const guest = new GuestLink(new HoopSim(opts([false, true])));
    // Play until the guest's team has the ball in the frontcourt.
    for (let k = 0; k < 60 * 120; k++) {
      host.step();
      if (link.due()) guest.apply(link.snap());
      if (host.offTeam === 1 && host.phase === "live" && host.ball.state === "held") break;
    }
    expect(host.offTeam).toBe(1);
    guest.shootDown();
    for (const m of guest.flush()) link.take(m);
    let sent: NetInput | undefined;
    for (let k = 0; k < 80 && !sent; k++) {
      host.step();
      if (link.due()) guest.apply(link.snap());
      guest.ease(1 / 60);
      const me = guest.mine();
      if (me && me.shot && me.shot.rel < 0 && me.shot.t >= me.shot.ideal) {
        guest.shootUp();
        sent = guest.flush()[0];
      }
    }
    expect(sent && sent[0]).toBe(IN.shootUp);
    expect(sent && sent[1]).toBeGreaterThanOrEqual(IDEAL.jumper - 12);
    expect(SNAP_EVERY).toBe(4);
  });
});
