/** Every football practice drill and combine event, one at a time, on the running app's own page: drill-shots.ts calls `open`. */
import { createRoot, type Root } from "react-dom/client";
import DrillScreen from "../../src/components/career/nfl/world/drill";
import { gearReady } from "../../src/components/career/nfl/world";
import { blankBuild } from "../../src/lib/career/math";
import { tables } from "../../src/lib/career/nfl/engine/tables";
/* eslint-disable @typescript-eslint/no-explicit-any */
let root: Root | null = null;
export async function open(id: string, pos: string) {
  await gearReady?.();
  (window as any).__score = null;
  root?.unmount();
  document.getElementById("drill-root")?.remove();
  const at = document.body.appendChild(Object.assign(document.createElement("div"), { id: "drill-root" }));
  const t = (tables() as any)[pos], body = blankBuild(t).body, now = t.start(t.starters[0].build, 20);
  const player = { id: "drill-1", first: "Danny", last: "Okafor", num: "24", town: "", origin: "", sport: "nfl", pos, age: 20, body, ceil: now, now, part: {}, points: 0, breaks: 0, look: { skin: "#7a4f35", head: "a", face: {}, hair: { style: "short", color: "#1c1512" }, beard: { style: "", color: "" }, shape: {}, tattoos: {} }, gear: {}, badges: {}, loadouts: [[]], loadout: 0 } as any;
  root = createRoot(at);
  root.render(<DrillScreen id={id} player={player} colors={{ c: "#0c2340", c2: "#e87722", word: "AUB" }} onDone={(s) => ((window as any).__score = s)} onQuit={() => ((window as any).__score = "left")} />);
}
