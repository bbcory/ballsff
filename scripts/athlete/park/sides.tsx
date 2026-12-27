// What of the other games lies under the notch in a picture the phone has turned itself: park/sides.html?sport=nba|nfl&arcade=1|0&kind=cpu|practice&for=20 , with shoot.ts's margins
// ("852x393@1.5~59,0,59,21"). The same screens as ranked and Career. A tap in the middle now and then moves it on; every new word or button under the margins is told once (edges.ts).
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { Solo } from "@/components/gameday/solo";
import { edges } from "./edges";
const q = new URLSearchParams(location.search), sport = q.get("sport") as "nba" | "nfl", kind = (q.get("kind") ?? "cpu") as "cpu", wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
if (q.has("rects")) { const v = Number(q.get("rects")) / 10; Math.random = () => v; crypto.getRandomValues = ((a: Uint32Array) => a.fill(Math.floor(v * 1e6))) as never; } // (The same toss and the same calls each time.)
const root = createRootRoute({ component: () => <Solo start={{ kind, sport, team: 1, foe: 2 } as never} onClose={() => undefined} onPractice={() => undefined} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
const name = q.get("name") ?? "sd"; let n = 0; const all = Number(q.get("for") ?? 20) * 2;
Element.prototype.setPointerCapture = () => undefined;
// (&rects=1: only where every button stands, once it is there: to compare before and after, to a hundredth of a pixel.)
if (q.has("rects")) { for (let i = 0; i < 80 && document.querySelectorAll("button").length < 3; i++) await wait(250); await wait(2500); const out = [...document.querySelectorAll("button")].map((b) => { const r = b.getBoundingClientRect(); return `${(b.getAttribute("aria-label") ?? b.textContent ?? "").trim().slice(0, 14)} ${[r.x, r.y, r.width, r.height].map((v) => v.toFixed(2)).join(",")}`; }).filter((t) => !/ 0.00,0.00,0.00/.test(t)); console.log(`RECTS ${sport} arcade ${q.get("arcade")} ${innerWidth}x${innerHeight}: ${out.join(" | ")}`); document.title = "done"; await wait(1e6); }
for (let i = 0; i < all; i++) {
  await wait(500); edges(`${i / 2} s`);
  if (i % 8 === 7) { document.title = `snap:${name}-${++n}`; while (document.title !== "snapped") await wait(20); }
  // (Onward: whatever button says so, else a tap in the middle.)
  if (i % 5 === 4) { const b = [...document.querySelectorAll("button")].find((x) => /^(Kick ?off|Start|Play|Continue|Next|Got it|Receive|Skip|Run it|Snap|Tip off)/i.test((x.textContent ?? "").trim())); if (b) (console.log("TAP", b.textContent?.trim().slice(0, 30)), b.click()); else { const el = document.elementFromPoint(innerWidth / 2, innerHeight * 0.45); for (const t of ["pointerdown", "pointerup"]) el?.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerId: 3, clientX: innerWidth / 2, clientY: innerHeight * 0.45, pointerType: "touch", isPrimary: true })); (el as HTMLElement | null)?.click?.(); } }
}
document.title = "done";
