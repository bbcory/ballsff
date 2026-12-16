import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { HQ_AGENTS } from "../src/lib/agent-hq";
// @ts-expect-error plain script without types: the builder for the 3D page
import { BUILT, appPage } from "../scripts/agent-hq/build.mjs";

/** The Agent HQ's 3D page (scripts/agent-hq): the copy the app frames must match its parts and stay self-contained. */
describe("agent hq: the 3D page the app frames", () => {
  const built = readFileSync(BUILT as string, "utf8");

  it("is the current build of its parts (run: node scripts/agent-hq/build.mjs)", () => {
    expect((appPage as () => string)() === built).toBe(true);
  });

  it("names no outside address and leaves the app to fill in the library and the fonts", () => {
    expect(/https?:\/\//.test(built)).toBe(false);
    expect(built.split("__HQ_THREE__")).toHaveLength(2);
    expect(built.split("/*__HQ_FONTS__*/")).toHaveLength(2);
  });

  it("starts in app mode, which never shows sample activity", () => {
    expect(built).toContain('<body data-full="1" data-app="1">');
    expect(built).toContain("const APP=document.body.dataset.app==='1'");
    // Every sample driver is behind the app switch.
    expect(built).toContain("function newTask(a){\n  if(APP){liveDesk(a);return}");
    expect(built).toContain("if(!APP){\nfor(const a of AG)if(a!==gm){newTask(a)");
  });

  it("only listens to the screen that frames it, and only asks for the six things the screen checks", () => {
    expect(built).toContain("if(e.source!==up||e.origin!==ORI)return");
    const asks = [...new Set([...built.matchAll(/toApp\(\{type:'(hq:[a-z]+)'/g)].map((m) => m[1]))].sort();
    expect(asks).toEqual(["hq:ack", "hq:back", "hq:fix", "hq:open", "hq:ready", "hq:run"]);
  });

  it("seats the same agents, under the same names, as the app's roster", () => {
    const start = built.indexOf("const AG=[");
    const list = built.slice(start, built.indexOf("\n];", start));
    const seats = [...list.matchAll(/\{id:'([a-z]+)',name:'([^']+)'/g)].map((m) => ({ id: m[1], name: m[2] }));
    expect(seats).toEqual(HQ_AGENTS.map((a) => ({ id: a.id, name: a.name })));
  });

  it("ships the r128 build of the 3D library the page was written for", () => {
    const file = "scripts/agent-hq/vendor/three-r128.min.js";
    expect(statSync(file).size).toBe(603445);
    // The revision number three.js stamps into its own build.
    expect(readFileSync(file, "utf8").slice(0, 600).includes('const e="128"')).toBe(true);
  });
});
