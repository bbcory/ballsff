import { readFileSync } from "node:fs";
import * as THREE from "three";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { Athlete, BI, loadAthletes } from "./athlete";
import { has, want } from "./packs";
import { type Does, HOLDS, isDoes, ONCE, Talker } from "./talk";

const H = 6.4, v = new THREE.Vector3();
const man = () => new Athlete(H, undefined, "arcade", true);
const at = (a: Athlete, b: number) => a.root.worldToLocal(a.bones[b]!.getWorldPosition(v)).clone().divideScalar(H);
const run = (t: Talker, secs: number, each?: () => void) => { for (let i = 0; i < Math.round(secs * 60); i++) { t.frame(1 / 60); each?.(); } };
/** Which way his face points: x to his left, y up. */
const face = (a: Athlete) => new THREE.Vector3(0, 0, 1).applyQuaternion(a.bones[BI.head]!.getWorldQuaternion(new THREE.Quaternion()));

beforeAll(async () => {
  const store = new Map([["bb-arcade", "1"]]);
  const localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
  vi.stubGlobal("localStorage", localStorage);
  vi.stubGlobal("window", { localStorage, location: { search: "" } });
  vi.stubGlobal("fetch", async (u: string) => new Response(readFileSync(`public${u}`)));
  await loadAthletes("nba");
  expect(await want("nba-talk")).toBe(true);
});

describe("people who talk", () => {
  it("know their words, and no others", () => {
    for (const w of [...HOLDS, ...ONCE]) expect(isDoes(w)).toBe(true);
    expect(isDoes("dance")).toBe(false);
  });
  it("have every one of their drawings switched on (one the bar turns down is quietly shown as another)", () => {
    for (const m of [...HOLDS, "shrug", "open", "down", "off", "lace", "pat"]) expect(has(`tl_${m}`, "nba"), m).toBe(true);
  });
  it("are never quite still, whatever they do", () => {
    for (const w of HOLDS) {
      const a = man(), t = new Talker(a, 0.3);
      t.does(w);
      run(t, 0.5);
      const was = at(a, BI.head);
      let far = 0;
      run(t, 2, () => (far = Math.max(far, at(a, BI.head).distanceTo(was))));
      expect(far, w).toBeGreaterThan(0.002);
    }
  });
  it("go from any one into any other without a jump, and end up in it", () => {
    for (const x of HOLDS) for (const y of HOLDS) {
      const a = man(), t = new Talker(a, 0.2);
      t.does(x);
      run(t, 0.4);
      t.does(y);
      let was = at(a, BI.fingn), most = 0;
      run(t, 2.4, () => { const p = at(a, BI.fingn); most = Math.max(most, p.distanceTo(was)); was = p; });
      expect(t.hold, `${x} to ${y}`).toBe(y);
      expect(most * H * 12, `${x} to ${y}, inches in one picture`).toBeLessThan(6);
      expect(at(a, BI.hips).y < 0.4, `${x} to ${y}, sits`).toBe(y === "sit" || y === "towel");
    }
  });
  it("arrive at the last thing asked, though asked again on the way down", () => {
    const a = man(), t = new Talker(a);
    run(t, 0.3);
    for (const w of ["sit", "folded", "towel", "hips"] as const) { t.does(w); run(t, 0.2); }
    run(t, 4);
    expect(t.hold).toBe("hips");
    expect(at(a, BI.hips).y).toBeGreaterThan(0.45);
  });
  it("nod down, shake to both sides, look away and point to the side asked", () => {
    const seen = (w: Does, side: 1 | -1) => {
      const a = man(), t = new Talker(a, 0.4), b = man(), u = new Talker(b, 0.4), x: number[] = [], y: number[] = [];
      run(t, 0.5); run(u, 0.5);
      t.does(w, side);
      run(t, 3, () => { u.frame(1 / 60); const d = face(a).sub(face(b)); x.push(d.x); y.push(d.y); });
      // (Over: he is where the one who did nothing is.)
      expect(face(a).distanceTo(face(b)), w).toBeLessThan(0.02);
      return [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)] as const;
    };
    expect(seen("nod", 1)[2]).toBeLessThan(-0.15);
    const no = seen("no", 1);
    expect(no[0]).toBeLessThan(-0.15);
    expect(no[1]).toBeGreaterThan(0.15);
    expect(seen("away", 1)[1]).toBeGreaterThan(0.5);
    expect(seen("away", -1)[0]).toBeLessThan(-0.5);
    const chin = seen("chin", 1);
    expect(chin[1]).toBeGreaterThan(0.25);
    expect(chin[3]).toBeGreaterThan(0.1);
  });
  it("use a hand by themselves while they speak, and not while they listen", () => {
    const hand = (on: boolean) => { const a = man(), t = new Talker(a, 0.1); run(t, 0.3); t.speaks(on); let top = 0; run(t, 3, () => (top = Math.max(top, at(a, BI.handn).y))); return top; };
    expect(hand(true)).toBeGreaterThan(hand(false) + 0.08);
  });
  it("have the phone and the towel only as long as they need them", () => {
    const a = man(), t = new Talker(a), shown = () => { let n = 0; a.root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) n++; }); return n; };
    run(t, 0.1);
    expect(shown()).toBe(0);
    t.does("phone"); run(t, 0.3);
    expect(shown()).toBe(1);
    t.does("towel"); run(t, 2);
    expect(shown()).toBe(1);
    t.does("easy"); run(t, 2);
    expect(shown()).toBe(0);
    t.dispose();
  });
  it("sit through it all before a game: the towel off, a shoe laced, up and away, without a jump or standing up in between", () => {
    const place = new THREE.Group(), a = man(), t = new Talker(a, 0.1);
    place.add(a.root);
    t.does("towel");
    run(t, 0.5);
    let was = at(a, BI.fingn), most = 0, high = 0, low = 1;
    const look = () => { const p = at(a, BI.fingn); most = Math.max(most, p.distanceTo(was)); was = p; high = Math.max(high, at(a, BI.hips).y); low = Math.min(low, p.y); };
    expect(t.acts("tl_off", 1.35, "sit")).toBe(true);
    // (One thing after the other.)
    expect(t.acts("tl_lace", 2.5, "sit")).toBe(false);
    run(t, 1.5, look);
    expect(t.hold).toBe("sit");
    // (The towel lies in the place he is in now, not on him.)
    expect(place.children.length).toBe(2);
    expect(t.acts("tl_lace", 2.5, "sit")).toBe(true);
    run(t, 2.7, look);
    expect(high).toBeLessThan(0.36);
    expect(low, "down at his shoe").toBeLessThan(0.16);
    t.does("easy");
    run(t, 1.5, look);
    expect(at(a, BI.hips).y).toBeGreaterThan(0.45);
    expect(most * H * 12).toBeLessThan(6);
    for (let i = 0; i < 40; i++) t.frame(1 / 60, 6);
    t.dispose();
    expect(place.children.length).toBe(1);
  });
});
