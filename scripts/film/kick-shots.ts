/** Photographs every kind of kick the career shows, sideways in a phone's size.   OUT=<folder> bun scripts/film/kick-shots.ts     Needs scripts/gameday/modes-server.sh. */
import { browser, sleep } from "../gameday/drive";
import { start } from "../gameday/modes";
const ALL: [string, object][] = [
  ["warm", {}],
  ["return", { back: 9 }],
  ["made", { kind: "fg", good: true, yl: 70, far: 47, togo: 8 }],
  ["missed", { kind: "fg", good: false, yl: 72, far: 45, togo: 5, ours: false }],
  ["short", { kind: "fg", good: false, yl: 60, far: 57, togo: 9 }],
  ["win", { kind: "fg", good: true, yl: 81, far: 36, togo: 0, q: 4, left: 3, forWhat: "win" }],
  ["touchback", { yl: 48, far: 52, touchback: true }],
  ["skip", { back: 9 }],
  ["xp", { kind: "xp", good: true, yl: 85, far: 33, togo: 0 }],
  ["xp-theirs-no", { kind: "xp", good: false, yl: 85, far: 33, togo: 0, ours: false }],
  ["blocked-fg", { kind: "fg", good: false, yl: 72, far: 45, togo: 5, blocked: { by: "DL3", line: "Blocked by D. Smith" } }],
  ["blocked-xp", { kind: "xp", good: false, yl: 85, far: 33, togo: 0, ours: false, blocked: { by: "DL2", line: "Blocked by D. Smith" } }],
  ["blocked-punt", { blocked: { by: "DL4", line: "Blocked by D. Smith" } }],
  ["ko-return", { kind: "ko", yl: 35, far: 62, togo: 0, back: 25, to: 28 }],
  ["ko-touchback", { kind: "ko", yl: 35, far: 68, togo: 0, touchback: true, to: 35, ours: false }],
  ["ko-onside", { kind: "ko", yl: 35, far: 12, togo: 0, onside: "got" }],
].filter(([n]) => !process.env["ONLY"] || process.env["ONLY"].split(",").includes(n as string)) as [string, object][];
const b = await browser();
try {
  const g = await b.page("kicks", ...(process.env["UPRIGHT"] ? ([390, 844] as const) : ([844, 390] as const)));
  await start(g, { "bb-career-sport": "nfl" });
  await g.go("/privacy", 1500);
  for (const [name, k] of ALL) {
    await g.eval(`(async()=>{localStorage.setItem('bb-arcade','1');(await import('/scripts/film/kick-page.tsx')).open(${JSON.stringify(k)})})()`);
    const t0 = Date.now();
    let done = 0, n = 0;
    while (Date.now() - t0 < 14000 && !done) {
      if (name === "skip" && Date.now() - t0 > 900) {
        await g.call("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 420, y: 200 }] });
        await g.call("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      }
      await g.shot(`${name}-${n++}`);
      await sleep(230);
      done = await g.eval<number>("window.__done");
    }
    console.log(name, `${((Date.now() - t0) / 1000).toFixed(1)} s`, n, "pictures", done ? "ended" : "NEVER ENDED");
    for (const x of g.problems()) if (!x.startsWith("warning")) console.log("  !! " + x.slice(0, 220));
  }
} catch (e) {
  console.log("STOPPED: " + (e as Error).message);
} finally {
  await b.close();
}
