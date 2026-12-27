// TWO ON TWO's words on its real screen: park/two-new.html?what=pick|walk|move|throw|cover|end (with &qb=me, &cover=1, &tougher=1 as the thing needs).
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { LotFootball } from "@/components/park/football/game";
localStorage.setItem("bb-arcade", "1"); if (!sessionStorage.getItem("once")) { sessionStorage.setItem("once", "1"); location.reload(); }
const what = new URLSearchParams(location.search).get("what") ?? "pick";
for (const k of ["bb.park.two.qb", "bb.park.two.me", "bb.park.two.taught.throw", "bb.park.two.taught.cover"]) localStorage.removeItem(k);
if (what === "walk" || what === "end") localStorage.setItem("bb.park.two.qb", "calm");
if (what === "move" || what === "throw") (localStorage.setItem("bb.park.two.me", "1"), localStorage.setItem("bb.park.two.qb", "calm"));
const root = createRootRoute({ component: () => <LotFootball team="night" seed={7} practice two onLeave={() => undefined} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const seen = async (re: RegExp, ms = 90000) => { for (let i = 0; i < ms / 50; i++) { if (re.test(document.body.innerText) && !/Loading the field|Getting the field/.test(document.body.innerText)) return true; await wait(50); } console.log(`NOT SEEN ${re}`); return false; };
if (what === "pick") await seen(/Who throws/);
if (what === "walk") await seen(/room|face/);
if (what === "move") await seen(/\bMove\b/);
if (what === "throw") await seen(/Throw: tap/);
if (what === "cover") { await seen(/Or cover him/); [...document.querySelectorAll("button")].find((b) => /Or cover/.test(b.textContent ?? ""))!.click(); await seen(/Stay on him/); }
if (what === "end") await seen(/Next:/);
await wait(what === "throw" || what === "move" ? 60 : 500);
console.log(`TWO ${what}: ${document.body.innerText.replace(/\s+/g, " ").slice(0, 200)}`);
document.title = "done";
