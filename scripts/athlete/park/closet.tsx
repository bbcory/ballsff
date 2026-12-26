// The closet as the app opens it: park/closet.html?tab=Hats&tap=Beanie,Red&wait=6 . Taps the tab, then buttons by their words, says what is kept, and how long it took.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { Closet } from "@/components/park/menu/closet";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search); if (!q.has("keep")) localStorage.removeItem("bb-park-outfit");
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><Closet onClose={() => undefined} /></div>);
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), button = (t: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === t || b.getAttribute("aria-label") === t);
const pictures = async () => { const t0 = performance.now(); for (let i = 0; i < 200; i++) { const s = [...document.querySelectorAll("button > span:first-child")].filter((x) => x.className.includes("aspect")); if (s.length && s.every((x) => x.querySelector("img"))) break; await wait(50); } return Math.round(performance.now() - t0); };
const first = await pictures(); if (q.get("tab")) { button(q.get("tab")!)!.click(); await wait(300); }
for (const t of (q.get("tap") ?? "").split(",").filter(Boolean)) { const b = button(t); if (!b) console.log("NO BUTTON", t); b?.click(); await wait(500); }
const then = await pictures(); await wait(900);
console.log(`first shelf ready after ${first} ms, this one after ${then} ms; kept: ${localStorage.getItem("bb-park-outfit") ?? "nothing yet"}`); document.title = "done";
