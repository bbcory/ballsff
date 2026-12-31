/** The strip of suggested plays, for gh-film.sh: a tap, then a finger held on the first card. words.html, then window.__hold(). Never shipped. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { PlayStrip } from "@/components/rebuild/gameday/call-sheet";
import { ALL_PLAYS } from "@/lib/rebuild/play/design";

localStorage.setItem("bb-arcade", "1");
const W = window as any;
W.__called = [];
const card = () => document.querySelector(".jp-ask > .jp-card") as HTMLElement;
const fire = (type: string) => card().dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: 60, clientY: 700, pointerId: 1 }));
W.__tap = () => (fire("pointerdown"), fire("pointerup"), card().click(), W.__called.join(","));
W.__hold = () => (fire("pointerdown"), setTimeout(() => (fire("pointerup"), card().click(), (W.__after = W.__called.length)), 900), 1);
createRoot(document.getElementById("root")!).render(
  <div className="rebuild gmd" style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", justifyContent: "flex-end", background: "#17402a" }}>
    <PlayStrip suggested={[0, 1, 2, 9].map((i) => ({ play: ALL_PLAYS[i]!, why: "Good against this look." }))} history={[]} onPick={(p) => W.__called.push(p.name)} onBook={() => {}} />
  </div>,
);
document.title = "done";
