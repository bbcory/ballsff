import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { GEAR, GEAR_DEFAULT } from "@/lib/career/nba/world/gear";
import { gearLook } from "@/lib/career/nba/world/gear-look";
import { BI } from "@/components/rebuild/athlete/athlete";
import { dress, slice } from "./gear3d";

/** A stand-in body: a tube for each arm and leg, painted and weighted the way player3d.ts does it. */
function body(): THREE.BufferGeometry {
  const p: number[] = [], n: number[] = [], uv: number[] = [], bi: number[] = [], bw: number[] = [], c: number[] = [], ix: number[] = [];
  const H = 6.5;
  const spot = (x: number, y: number): [number, number] => [x / 1024, 1 - y / 512];
  const tube = (cx: number, r: number, rows: [number, number][], at: [number, number] | ((f: number, t: number) => [number, number])) => {
    const base = p.length / 3;
    rows.forEach(([y, bone], i) => {
      for (let j = 0; j <= 10; j++) {
        const a = (j / 10) * Math.PI * 2;
        p.push((cx + Math.sin(a) * r) * H, y * H, Math.cos(a) * r * H);
        n.push(Math.sin(a), 0, Math.cos(a));
        uv.push(...(typeof at === "function" ? at(j / 10, i / (rows.length - 1)) : at));
        bi.push(bone, 0, 0, 0);
        bw.push(1, 0, 0, 0);
        c.push(1, 1, 1);
      }
      if (i) for (let j = 0; j < 10; j++) {
        const a = base + (i - 1) * 11 + j;
        ix.push(a, a + 1, a + 11, a + 1, a + 12, a + 11);
      }
    });
  };
  const skin = spot(544, 416);
  for (const [sd, arm, fore, hand, leg, shin, foot] of [[1, BI.armp, BI.forep, BI.handp, BI.thighp, BI.shinp, BI.footp], [-1, BI.armn, BI.foren, BI.handn, BI.thighn, BI.shinn, BI.footn]] as const) {
    tube(sd * 0.133, 0.025, [[0.84, arm], [0.74, arm], [0.64, fore], [0.56, fore], [0.49, hand], [0.43, hand], [0.38, hand]], skin);
    tube(sd * 0.05, 0.04, [[0.45, leg], [0.36, leg], [0.29, leg], [0.24, shin], [0.15, shin], [0.05, shin]], skin);
    tube(sd * 0.05, 0.03, [[0.13, shin], [0.05, shin]], spot(608, 416));
    tube(sd * 0.05, 0.035, [[0.05, foot], [0.0, foot]], (_f, t) => spot(960, 10 + t * 108));
    tube(sd * 0.05, 0.06, [[0.48, BI.hips], [0.4, leg], [0.325, leg]], (f, t) => spot(20 + f * 470, 320 + t * 180));
  }
  tube(0, 0.1, [[0.6, BI.hips], [0.52, BI.hips], [0.47, BI.hips]], (f, t) => spot(20 + f * 470, 310 + t * 60));
  tube(0, 0.11, [[0.85, BI.chest], [0.6, BI.chest]], (f, t) => spot(20 + f * 470, 10 + t * 280));
  tube(0, 0.05, [[0.99, BI.head], [0.95, BI.head], [0.92, BI.head], [0.88, BI.head]], (f, t) => spot(512 + 384 * ((f + 0.5) % 1), 4 + t * 376));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(bi, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(bw, 4));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  return g;
}
const him = { H: 6.5, reach: 1, righty: true };
const size = (pick: Record<string, string>) => {
  const g = body();
  dress(g, pick, him);
  return { g, tris: g.getIndex()!.count / 3 };
};

describe("gear on the model", () => {
  const plain = size({ ...GEAR_DEFAULT, sock: "no", cut: "low" }).tris;
  it("draws every option without a broken corner", () => {
    for (const slot of GEAR) {
      for (const o of slot.kind === "color" ? [{ id: "#c8102e" }] : slot.options!) {
        const { g } = size({ ...GEAR_DEFAULT, [slot.k]: o.id });
        for (const k of ["position", "normal", "color", "uv", "skinWeight"]) expect([...(g.getAttribute(k).array as Float32Array)].every(Number.isFinite), `${slot.k} ${o.id} ${k}`).toBe(true);
        const w = g.getAttribute("skinWeight");
        for (let i = 0; i < w.count; i += 7) expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 3);
        const max = g.getAttribute("position").count;
        expect(Math.max(...(g.getIndex()!.array as Uint32Array))).toBeLessThan(max);
      }
    }
  });
  it("adds something for each piece he puts on", () => {
    const add: Record<string, string> = { sleeveL: "full", sleeveR: "half", wrist: "both", elbow: "left", tights: "full", knee: "both", calf: "right", sock: "crew", cut: "high", jersey: "out", band: "low", goggles: "clear", guard: "in" };
    for (const [k, v] of Object.entries(add)) expect(size({ ...GEAR_DEFAULT, sock: "no", cut: "low", [k]: v }).tris, k).toBeGreaterThan(plain);
  });
  it("makes the shorts longer and shorter", () => {
    const hem = (v: string) => {
      const { g } = size({ ...GEAR_DEFAULT, shorts: v });
      const p = g.getAttribute("position");
      const t = g.getAttribute("uv");
      let low = 9;
      for (let i = 0; i < p.count; i++) if (t.getX(i) < 0.5 && t.getY(i) < 1 - 304 / 512) low = Math.min(low, p.getY(i) / 6.5);
      return low;
    };
    expect(hem("short")).toBeGreaterThan(hem("mid"));
    expect(hem("mid")).toBeGreaterThan(hem("long"));
  });
  it("cuts a clean edge", () => {
    const v = (y: number) => ({ p: [0, y, 0] as [number, number, number], n: [0, 0, 1] as [number, number, number], uv: [0, 0] as [number, number], w: [[1, 1]] as [number, number][], k: 1, bone: 1 });
    const out = slice([[v(0), v(1), v(0.5)]], (q) => q.p[1], 0.25, 0.75);
    for (const q of out.flat()) {
      expect(q.p[1]).toBeGreaterThanOrEqual(0.25 - 1e-9);
      expect(q.p[1]).toBeLessThanOrEqual(0.75 + 1e-9);
    }
    expect(out.length).toBeGreaterThan(0);
  });
  it("switches off what the model would add by itself", () => {
    const l = gearLook({ band: "gold" });
    expect(l.band).toEqual({ kind: "wide", color: "#d9a92e" });
    expect([l.sleeve, l.legSleeve, l.wristband, l.kneePad, l.goggles]).toEqual(["none", "none", "none", "none", false]);
  });
});
