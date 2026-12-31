/** Every kind of kick the career shows (kick-watch.tsx), one at a time, on the running app's own page: kick-shots.ts calls `open`. */
import { createRoot, type Root } from "react-dom/client";
import { KickWatch } from "../../src/components/career/nfl/engine/kick-watch";
import { MyKick } from "../../src/components/career/nfl/engine/my-kick";
import type { KickAsk } from "../../src/lib/career/nfl/engine/my-kick";
import { kitFor } from "../../src/components/rebuild/gameday/draw";
import type { Kick } from "../../src/lib/career/nfl/engine/kicks";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
/* eslint-disable @typescript-eslint/no-explicit-any */
let root: Root | null = null;
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), save = (newSave as any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
export function open(k: Partial<Kick>) {
  (window as any).__done = 0;
  root?.unmount();
  document.getElementById("kick-root")?.remove();
  const at = document.body.appendChild(Object.assign(document.createElement("div"), { id: "kick-root", className: "rebuild gmd" }));
  Object.assign(at.style, { position: "fixed", inset: "0", zIndex: "2000", background: "#000" });
  const kick: Kick = { kind: "punt", ours: true, good: false, togo: 6, yl: 36, far: 47, back: null, touchback: false, forWhat: null, q: 1, left: 301, text: "", ...k };
  root = createRoot(at);
  root.render(<KickWatch kick={kick} kit={kitFor({ c: "#0c2340", c2: "#e87722", nick: "Harbor", ab: "HAR" }, { c: "#500000", c2: "#ffffff", nick: "Silver Lake", ab: "SLR" }, { c: "#0c2340", ab: "HAR" })} who={{ off: L(6), def: L(20) }} onDone={() => ((window as any).__done = performance.now())} />);
}

/** The same by hand: the pull is the script's. */
export function openHand(k: Partial<KickAsk>) {
  (window as any).__done = 0;
  root?.unmount();
  document.getElementById("kick-root")?.remove();
  const at = document.body.appendChild(Object.assign(document.createElement("div"), { id: "kick-root", className: "rebuild gmd" }));
  Object.assign(at.style, { position: "fixed", inset: "0", zIndex: "2000", background: "#000" });
  const ask: KickAsk = { kind: "fg", far: 41, toGoal: 24, name: "R. Hale", kpw: 84, kac: 84, q: 1, left: 301, score: [0, 0], togo: 6, forWhat: null, onside: false, ...k };
  root = createRoot(at);
  root.render(<MyKick ask={ask} kit={kitFor({ c: "#0c2340", c2: "#e87722", nick: "Harbor", ab: "HAR" }, { c: "#500000", c2: "#ffffff", nick: "Silver Lake", ab: "SLR" }, { c: "#0c2340", ab: "HAR" })} who={{ off: L(6), def: L(20) }} onDone={(w) => (((window as any).__word = w), ((window as any).__done = 1))} />);
}
