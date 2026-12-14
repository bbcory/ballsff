import { describe, expect, it } from "vitest";
import { codeLabel, codeSource, countCode, launchKind, median, medianLaunch, pushLaunch, readHistory, slowestStep, stepsFrom, type LaunchRecord } from "@/lib/launch-speed";

describe("where a code file came from", () => {
  it("Chrome: a cache hit has no transfer but a body", () => {
    expect(codeSource({ transferSize: 0, encodedBodySize: 9000, decodedBodySize: 30000 })).toBe("phone");
    expect(codeSource({ deliveryType: "cache", transferSize: 0 })).toBe("phone");
    expect(codeSource({ transferSize: 9300, encodedBodySize: 9000, decodedBodySize: 30000 })).toBe("network");
  });
  it("a re-check that reuses the phone's copy counts as on the phone", () => {
    expect(codeSource({ transferSize: 280, encodedBodySize: 9000, decodedBodySize: 30000 })).toBe("phone");
    expect(codeSource({ responseStatus: 304, transferSize: 0 })).toBe("phone");
  });
  it("iPhone web view: no sizes at all, so it goes by how fast the answer came", () => {
    // The old rule called every one of these "not on the phone".
    expect(codeSource({ transferSize: 0, encodedBodySize: 0, decodedBodySize: 0, requestStart: 100, responseStart: 101, responseEnd: 103 })).toBe("phone");
    expect(codeSource({ transferSize: 0, encodedBodySize: 0, decodedBodySize: 0, requestStart: 100, responseStart: 240, responseEnd: 300 })).toBe("network");
    expect(codeSource({ fetchStart: 100, responseEnd: 112 })).toBe("phone");
    expect(codeSource({ fetchStart: 100, responseEnd: 400 })).toBe("unknown");
  });
  it("prints a count, an estimate, or 'unknown' — never a confident wrong number", () => {
    const sized = Array.from({ length: 10 }, () => ({ transferSize: 0, decodedBodySize: 500 }));
    expect(codeLabel(countCode(sized))).toBe("10/10");
    const timed = Array.from({ length: 10 }, () => ({ requestStart: 5, responseStart: 6 }));
    expect(codeLabel(countCode(timed))).toBe("~10/10");
    const blind = Array.from({ length: 10 }, () => ({ fetchStart: 100, responseEnd: 900 }));
    expect(codeLabel(countCode(blind))).toBe("unknown");
    expect(codeLabel(countCode([]))).toBe("—");
  });
});

describe("launch kind and steps", () => {
  it("tells a real launch from a reload of a live app", () => {
    expect(launchKind("navigate", false)).toBe("cold");
    expect(launchKind("navigate", true)).toBe("reload");
    expect(launchKind("reload", false)).toBe("reload");
    expect(launchKind("back_forward", true)).toBe("back");
  });
  it("reads server, download, paint and ready from the browser's timings", () => {
    const s = stepsFrom({ responseStart: 620, responseEnd: 700, serverTiming: [{ name: "render", duration: 180 }] }, [{ responseEnd: 1500 }, { responseEnd: 2600 }], 1650, 2000);
    expect(s).toEqual({ server: 620, serverWork: 180, download: 1500, paint: 1650, ready: 2000, signedIn: null, data: null });
    expect(stepsFrom(undefined, [], null, 900)).toMatchObject({ server: null, serverWork: null, download: null, paint: null, ready: 900 });
  });
  it("names the biggest wait", () => {
    expect(slowestStep({ server: 600, serverWork: null, download: 900, paint: 950, ready: 2000, signedIn: 2400, data: 2900 })).toBe("starting the app (1.10s)");
    expect(slowestStep({ server: 1400, serverWork: null, download: 1500, paint: null, ready: 1700, signedIn: null, data: null })).toBe("waiting on the server (1.40s)");
  });
});

describe("launch history", () => {
  const rec = (at: string, kind: LaunchRecord["kind"], ready: number): LaunchRecord => ({ at, kind, code: "1/1", worker: false, net: "", path: "/", server: 500, serverWork: null, download: 800, paint: 900, ready, signedIn: ready + 300, data: ready + 700 });
  it("keeps the last 10, newest first", () => {
    let h: LaunchRecord[] = [];
    for (let i = 0; i < 13; i += 1) h = pushLaunch(h, rec(`t${i}`, "cold", 1000 + i));
    expect(h).toHaveLength(10);
    expect(h[0]!.at).toBe("t12");
  });
  it("takes the median over real launches once there are three, so warm reloads don't flatter it", () => {
    const h = [rec("a", "cold", 2000), rec("b", "reload", 500), rec("c", "cold", 2200), rec("d", "cold", 1800), rec("e", "reload", 600)];
    const m = medianLaunch(h);
    expect(m.coldOnly).toBe(true);
    expect(m.count).toBe(3);
    expect(m.steps.ready).toBe(2000);
    expect(medianLaunch(h.slice(0, 2)).coldOnly).toBe(false);
  });
  it("median and safe reads", () => {
    expect(median([3, null, 1, 2])).toBe(2);
    expect(median([4, 2])).toBe(3);
    expect(median([])).toBeNull();
    expect(readHistory("not json")).toEqual([]);
    expect(readHistory(JSON.stringify([{ at: "x", kind: "cold" }, 5, null]))).toHaveLength(1);
  });
});
