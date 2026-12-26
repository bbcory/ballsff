// The card at the end of a friends' game, over a flat ground in a court's colors, with made-up numbers: park/end.html?s=won|lost|guest|gone|versus|ask
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { RoomEnd, type EndView } from "@/components/park/menu/room-end";
localStorage.setItem("bb-arcade", "1");
const s = new URLSearchParams(location.search).get("s") ?? "won", no = () => undefined;
const f = (name: string, you: boolean, mine: boolean, pts: number, reb: number, ast: number, stl: number, blk: number, tpm: number) => ({ name, you, mine, s: { pts, reb, ast, stl, blk, tpm } });
const three = [f("Cory", true, true, 11, 3, 2, 0, 0, 3), f("Tommy K", false, true, 1, 2, 5, 1, 0, 0), f("Maximilian the Second", false, true, 9, 4, 0, 0, 3, 0)];
const end: EndView = {
  score: s === "lost" ? [18, 21] : [22, 20], foe: "rattlers", friends: s === "versus" ? [...three, f("Dre", false, false, 12, 6, 1, 0, 0, 1), f("Big Mo", false, false, 8, 1, 0, 0, 0, 0), f("Sam", false, false, 0, 0, 0, 0, 0, 0)] : three,
  versus: s === "versus", host: s !== "guest" && s !== "gone", by: "Sam", gone: s === "gone", again: no, next: no, leave: no,
};
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd" style={{ position: "fixed", inset: 0, background: "linear-gradient(#24324a 45%, #b9824c 45%)" }}><RoomEnd end={end} /></div>);
if (s === "ask") setTimeout(() => [...document.querySelectorAll("button")].at(-1)?.click(), 900);
setTimeout(() => (document.title = "done"), 1800);
