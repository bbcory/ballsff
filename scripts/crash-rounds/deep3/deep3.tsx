// The three deep takeovers, staged. park/deep3.html?take=rocket|moon|xray . Title "up" = drawn; then call window.go(). Title "seen" = frozen on the picture.
import "@/styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { PlayField } from "@/components/rebuild/gameday/play-field";
import { kitFor } from "@/components/rebuild/gameday/draw";
import { autoDepth, lineupFrom } from "@/lib/rebuild/depth";
import { newSave, rosterOf } from "@/lib/rebuild/season";
import { startOf } from "@/lib/rebuild/play/arcade";
import { PASS_PLAYS } from "@/lib/rebuild/play/design";
import { PlaySim } from "@/lib/rebuild/play/sim";
import { makeRng } from "@/lib/games/rng";

localStorage.setItem("bb-arcade", "1");
const what = new URLSearchParams(location.search).get("take") ?? "rocket";
const save = newSave(await (await fetch("/rebuild-data/nfl.v7.json")).json(), 6, 0, 3);
// Nobody real on screen: every man gets a made-up name.
const LAST = "Vale Okoro Brandt Sorel Kimura Duarte Fenn Halloway Ibarra Juno Kestrel Lind Marsh Novak Orrin Pell Quist Rooke Sable Tamsin Ulric Varga Wren Yardley".split(" ");
let k = 0;
for (const t of [6, 11]) for (const p of rosterOf(save, t)) p.n = `${"ABCDEFGHJKLMNPRSTW"[k % 18]}. ${LAST[k++ % LAST.length]}`;
const L = (t: number) => lineupFrom(autoDepth(rosterOf(save, t)), rosterOf(save, t));
const make = (take?: any) => new PlaySim({ off: L(6), def: L(11), play: (PASS_PLAYS as any).find((p: any) => p.id === "verts"), look: "zone", los: 30, rng: makeRng(8), arcade: startOf([0, 0], 0, 1, 1, 30), ...(take ? { take } : {}) } as any) as any;
const sim = make({ by: make().qb.id, what });
const kit = kitFor({ c: "#1d4ed8", c2: "#ffffff", nick: "Blue", ab: "BLU" }, { c: "#f4f4f5", c2: "#b91c1c", nick: "White", ab: "WHT" });
let thrown = false, frozen = false, slow = 0;
const career = {
  me: sim.qb.id,
  job: "qb",
  idle: () => false,
  step: () => {
    if (frozen) return;
    // Rocket and moon: throw deep at 1.3 s, freeze in mid-flight. Ghosts (xray): freeze at 0.8 s, before any throw (they show only the first second or so).
    if (what === "xray" && sim.phase === "live" && sim.t >= ((window as any).__at ?? 0.8) && sim.foresee().length) frozen = true;
    if (what !== "xray" && !thrown && sim.phase === "live" && sim.t >= 1.3) thrown = !!sim.throwTo([...sim.targets].sort((a: any, b: any) => b.y - a.y)[0].id, 0.5);
    const air = sim.ball.air;
    if (what === "moon" && air && air.t / air.dur >= ((window as any).__at ?? 0.55)) frozen = true;
    if (what === "moon" && thrown && !air) frozen = true;
    if (frozen) return void (document.title = "seen");
    // Rocket's streak is sparks, which die in a frozen picture: its ball flies on at a fifth of the speed instead. Shoot while it flies (about 6 s).
    if (what === "rocket" && air) {
      if (air.t / air.dur >= 0.15) document.title = "seen";
      if (++slow % 5) return;
    }
    sim.step();
  },
} as any;

function App() {
  const [go, setGo] = useState(false), [shown, setShown] = useState(false);
  useEffect(() => void ((window as any).go = () => (setGo(true), setTimeout(() => sim.snap(), 700))), []);
  useEffect(() => void (shown && (document.title = "up")), [shown]);
  useEffect(() => void ((window as any).on = (a: number) => ((window as any).__at = a, (frozen = false), (document.title = "up"))), []);
  return (
    <div className="rebuild gmd" style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column" }}>
      <PlayField sim={sim} kit={kit} toGo={10} side="o" ready={go} locked={!go} career={career} sound={false} buzz={false} onResult={() => undefined} onShown={() => setShown(true)} panel={null} />
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
