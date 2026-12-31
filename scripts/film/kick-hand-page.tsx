/** The kick by hand (kick-meter.tsx with `hand`) on the running app's own page, one kick at a time: kick-hand-shots.ts calls `open`. */
import { createRoot, type Root } from "react-dom/client";
import { kitFor } from "../../src/components/rebuild/gameday/draw";
import { KickMeter } from "../../src/components/rebuild/gameday/kick-meter";
import { autoDepth, lineupFrom } from "../../src/lib/rebuild/depth";
import { newSave, rosterOf } from "../../src/lib/rebuild/season";
/* eslint-disable @typescript-eslint/no-explicit-any */
let root: Root | null = null;
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), save = (newSave as any)(pack, 6, 0, 3), L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
export function open(dist: number, xp = false, kind: "fg" | "punt" = "fg") {
  (window as any).__done = undefined;
  root?.unmount();
  document.getElementById("kick-root")?.remove();
  const at = document.body.appendChild(Object.assign(document.createElement("div"), { id: "kick-root", className: "rebuild gmd" }));
  Object.assign(at.style, { position: "fixed", inset: "0", zIndex: "2000", background: "#000" });
  root = createRoot(at);
  root.render(<KickMeter kind={kind} hand xp={xp} dist={dist} kpw={80} kac={80} scene={{ kit: kitFor({ c: "#0c2340", c2: "#e87722", nick: "Harbor", ab: "HAR" }, { c: "#500000", c2: "#ffffff", nick: "Silver Lake", ab: "SLR" }, { c: "#0c2340", ab: "HAR" }), yl: 117 - dist, who: { off: L(6), def: L(20) } }} onDone={(k) => ((window as any).__done = k)} />);
}
