import { readFileSync } from "node:fs";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Athlete, BI, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { standTall } from "@/components/rebuild/athlete/hero-stand";
import { has, want } from "@/components/rebuild/athlete/packs";
import { ACTS, Alive } from "./alive";
import { howHeFeels } from "./how-he-feels";

const H = 6.4, DT = 1 / 60;
const at = (a: Athlete, b: number) => a.bones[b]!.getWorldPosition(new THREE.Vector3());
/** Him on his stand, as player3d-view.ts has him. */
function man(o: { ball?: boolean; half?: boolean; scene?: boolean; sleeves?: boolean; seed?: number } = {}) {
  const a = new Athlete(H, undefined, "arcade", true), alive = new Alive(a, { seed: 3, ...o }), d = new Drive();
  let first = true, clock = 0;
  const run = (secs: number, each?: () => void) => {
    for (let i = 0; i < Math.round(secs / DT); i++) {
      a.move({ dt: DT, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: first, clock: (clock += DT), seed: 0.3 });
      a.finish(d, DT, first);
      standTall(a, alive.tall);
      alive.frame(DT);
      a.root.updateMatrixWorld(true);
      first = false;
      each?.();
    }
  };
  run(1);
  return { a, alive, run };
}
/** The fastest a part of him goes meanwhile (feet a second). */
function fastest(m: ReturnType<typeof man>, b: number, secs: number) {
  let top = 0, was = at(m.a, b);
  m.run(secs, () => {
    const now = at(m.a, b);
    top = Math.max(top, now.distanceTo(was) / DT);
    was = now;
  });
  return top;
}

beforeAll(async () => {
  const store = new Map([["bb-arcade", "1"]]);
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", { localStorage, location: { search: "" } });
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${u}`)));
  await loadAthletes("nba");
  expect(await want("nba-pregame")).toBe(true);
});

describe("your player on his stand", () => {
  it("keeps his feet where they are for a minute and a half, whatever he does", () => {
    const m = man({ ball: true }), feet = [BI.footp, BI.footn], was = feet.map((b) => at(m.a, b)), seen = new Set<string>();
    const far = [0, 0];
    m.run(90, () => {
      if (m.alive.doing) seen.add(m.alive.doing);
      // (Loosening an ankle takes a heel up; that is the one time.)
      if (m.alive.doing !== "ankle") feet.forEach((b, s) => (far[s] = Math.max(far[s]!, at(m.a, b).distanceTo(was[s]!) * 12)));
    });
    expect(Math.max(...far)).toBeLessThan(0.4);
    expect(seen.size).toBeGreaterThan(4);
  });
  it("shifts his weight and breathes, one sees it", () => {
    const m = man();
    const [x, y]: [number[], number[]] = [[], []];
    m.run(24, () => (x.push(at(m.a, BI.hips).x * 12), y.push(at(m.a, BI.handp).y * 12)));
    expect(Math.max(...x) - Math.min(...x)).toBeGreaterThan(1.2);
    expect(Math.max(...y) - Math.min(...y)).toBeGreaterThan(0.25);
  });
  it("waits 8 to 15 seconds between two things and never does the same twice running", () => {
    const m = man({ ball: true }), did: [string, number, number][] = [];
    let [now, t]: [string | null, number] = [null, 0];
    m.run(300, () => {
      t += DT;
      if (m.alive.doing !== now) {
        if (now) did[did.length - 1]![2] = t;
        now = m.alive.doing;
        if (now) did.push([now, t, 0]);
      }
    });
    for (let i = 1; i < did.length; i++) {
      expect(did[i]![0]).not.toBe(did[i - 1]![0]);
      expect(did[i]![1] - did[i - 1]![2]).toBeGreaterThan(7.9);
      expect(did[i]![1] - did[i - 1]![2]).toBeLessThan(15.2);
    }
  });
  it.each(Object.keys(ACTS))("%s: nothing of him jumps", (id) => {
    const m = man({ ball: true }), T = ACTS[id]!.T;
    if (ACTS[id]!.pack) expect(has(ACTS[id]!.pack!, "nba")).toBe(true);
    for (const b of [BI.handp, BI.handn, BI.head]) {
      expect(m.alive.does(id, 0)).toBe(true);
      expect(fastest(m, b, T + 1)).toBeLessThan(14);
    }
  });
  it("does nothing from the waist up that leaves the picture", () => {
    const m = man({ half: true }), did = new Set<string>();
    m.run(300, () => void (m.alive.doing && did.add(m.alive.doing)));
    for (const id of ["reach", "ankle", "ball"]) expect(did.has(id)).toBe(false);
    expect(did.size).toBeGreaterThan(4);
  });
  it("looks at whoever is watching as the screen opens, and when he is tapped", () => {
    const m = man(), face = () => new THREE.Vector3(0, 0, 1).applyQuaternion(m.a.bones[BI.head]!.getWorldQuaternion(new THREE.Quaternion()));
    m.alive.front = -0.6;
    m.run(0.7);
    expect(m.alive.face[0]).toBe("smile");
    const seen = Math.atan2(face().x, face().z);
    m.run(2.2);
    expect(m.alive.face[0]).toBe("calm");
    expect(seen).toBeLessThan(Math.atan2(face().x, face().z) - 0.25);
    m.alive.tapped();
    m.run(0.8);
    expect(m.alive.face[0]).toBe("smile");
    expect(fastest(m, BI.head, 2)).toBeLessThan(3);
    m.alive.tapped();
    m.run(0.8);
    expect(m.alive.face[0]).toBe("laugh");
  });
  it("in a scene of the story nobody is watching him: no smile, no answer to a tap", () => {
    const m = man({ scene: true });
    m.alive.tapped();
    m.run(1, () => expect(m.alive.face[0]).toBe("calm"));
  });
  it("never grins after a loss", () => {
    const m = man();
    m.alive.feeling = howHeFeels([{ result: "50-60", won: false }], 95);
    m.run(3);
    expect(m.alive.face[0]).toBe("sad");
    for (let i = 0; i < 4; i++) {
      m.alive.tapped();
      m.run(1);
      expect(m.alive.face[0]).not.toBe("laugh");
      m.run(1.5);
    }
  });
  it("worn down his shoulders hang, by more than half an inch over the same seconds", () => {
    const high = [0, 95].map((wear) => {
      const m = man();
      let [sum, n] = [0, 0];
      m.alive.feeling = howHeFeels([], wear);
      m.run(10, () => ((sum += at(m.a, BI.armp).y + at(m.a, BI.armn).y), n++));
      return (sum / n / 2) * 12;
    });
    expect(high[0]! - high[1]!).toBeGreaterThan(0.5);
  });
  it("never puts an arm over his head in football's jersey", () => {
    const m = man({ sleeves: true });
    let up = false;
    m.run(300, () => (up ||= m.alive.doing === "reach"));
    expect(up).toBe(false);
  });
  it("only breathes for whoever wants less movement, and has a ball in basketball only", () => {
    const m = man();
    m.alive.still = true;
    let did = false;
    m.run(40, () => (did ||= !!m.alive.doing));
    expect(did).toBe(false);
    const f = man();
    let ball = false;
    f.run(200, () => (ball ||= f.alive.doing === "ball"));
    expect(ball).toBe(false);
  });
});
