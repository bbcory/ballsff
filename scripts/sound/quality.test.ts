import { describe, expect, it } from "vitest";
import { judge, R } from "./quality";

const hit = (o: Float32Array, at: number, amp = 0.7, hz = 200, gone = 0.03) => {
  for (let i = 0; i < R * 0.25; i++) o[Math.round(at * R) + i] = (o[Math.round(at * R) + i] ?? 0) + amp * Math.sin((2 * Math.PI * hz * i) / R) * Math.exp(-i / (R * gone));
  return o;
};
const quiet = () => {
  let s = 3;
  return Float32Array.from({ length: R * 2 }, () => (((s = (s * 16807) % 2147483647), s / 2147483647) - 0.5) * 0.002);
};
const of = (o: Float32Array, how = {}) => judge(o, 1, 0.4, how).bad;

describe("a take, judged by numbers", () => {
  it("a single hit out of the quiet is good", () => expect(of(hit(quiet(), 1))).toEqual([]));
  it("flat tops are clipping", () => expect(of(hit(quiet(), 1, 3).map((v) => Math.max(-1, Math.min(1, v))))).toContain("clipped"));
  it("a second ball is heard as a second hit", () => expect(of(hit(hit(quiet(), 1), 1.22))).toContain("second"));
  it("mains hum under it all", () => {
    const o = quiet().map((v, i) => v + 0.05 * Math.sin((2 * Math.PI * 60 * i) / R));
    expect(of(hit(o, 1))).toContain("hum");
  });
  it("something that holds a throat's pitch before it is a voice", () => {
    const o = quiet();
    for (let i = Math.round(R * 0.7); i < R * 0.99; i++) o[i]! += 0.05 * (((i * 170) / R) % 1 - 0.5);
    expect(of(hit(o, 1))).toContain("voice");
  });
  it("a ball's own ring, high or low, is no voice", () => {
    for (const hz of [190, 760, 3000]) expect(of(hit(quiet(), 1, 0.7, hz, 0.1)), `${hz}`).not.toContain("voice");
  });
  it("noise right before it, or creeping in, is no clean start", () => {
    expect(of(hit(hit(quiet(), 0.96, 0.3, 900, 0.02), 1))).toContain("start");
    const o = quiet();
    for (let i = 0; i < R * 0.3; i++) o[R + i]! += 0.7 * Math.sin((2 * Math.PI * 200 * i) / R) * Math.min(1, i / (R * 0.15));
    expect(of(o)).toContain("start");
    expect(of(o, { goes: true })).not.toContain("start");
  });
  it("a thin clank is nothing where a body is asked for", () => {
    expect(of(hit(quiet(), 1, 0.7, 4000), { body: 0.15 })).toContain("thin");
    expect(of(hit(quiet(), 1, 0.7, 200), { body: 0.15 })).not.toContain("thin");
  });
  it("a cleaner take stands higher over the quiet", () => expect(judge(hit(quiet(), 1, 0.9), 1, 0.4).clean).toBeGreaterThan(judge(hit(quiet(), 1, 0.1), 1, 0.4).clean + 10));
});
