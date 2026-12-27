// Five on five's call screen at the Lot, on its real screen: park/five.html?go=call|pick|unc|young (call: a teammate throws; pick: the four; a name: chosen, then a play called).
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { LotFootball } from "@/components/park/football/game";
localStorage.setItem("bb-arcade", "1"); if (!sessionStorage.getItem("once")) { sessionStorage.setItem("once", "1"); location.reload(); }
localStorage.removeItem("bb.park.two.qb");
const go = new URLSearchParams(location.search).get("go") ?? "call";
const root = createRootRoute({ component: () => <LotFootball team="night" seed={7} onLeave={() => undefined} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const button = async (re: RegExp) => { for (let i = 0; i < 600; i++) { const b = [...document.querySelectorAll("button")].find((x) => re.test(x.textContent ?? "") || re.test(x.getAttribute("aria-label") ?? "")); if (b) return b; await wait(100); } throw new Error(`no button ${re}`); };
(await button(/ throws/)).click(); await wait(600);
if (go !== "call") { (await button(/ throws · change/)).click(); await wait(600); }
if (go === "unc" || go === "young") { (await button(go === "unc" ? /Unc/ : /Junior/)).click(); await wait(2500); }
await wait(2500);
console.log(`FIVE ${go}: ${[...document.querySelectorAll("button")].map((b) => b.textContent).filter(Boolean).join(" | ")}`);
document.title = "done";
