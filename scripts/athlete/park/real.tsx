// The real thing: Park as the app opens it (components/park/play.tsx), a team tapped, played by nobody for a while: park/real.html?team=Rim Rattlers&at=14
// &late=1: the clothes come too late (everybody has to be in uniform, all game). Its title says "done" at that second of the game.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { ParkPlay } from "@/components/park/play";
import { street } from "@/components/rebuild/athlete/arcade";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { outfitText, streetReady } from "@/components/park/clothes/wear";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), at = Number(q.get("at") ?? 14), late = q.has("late");
if (late) { const get = window.fetch.bind(window); window.fetch = ((u: RequestInfo | URL, o?: RequestInit) => (/arcade\/street/.test(String(u)) ? new Promise((ok) => setTimeout(ok, 9000)).then(() => get(u, o)) : get(u, o))) as typeof fetch; }
// (&outfit=red: what the closet would have kept.)
if (q.get("outfit") === "print") localStorage.setItem("bb-park-outfit", outfitText({ ...SQUAD_NOW["you"]!, top: "hoodie", topA: "#c22f2f", topB: "#f4f4f2", back: "flames", front: "none", printC: "#f0b429", number: false, low: "cargo", lowA: "#1b1e26", lowX: "none", hat: "bandana", hatA: "#1b1e26", hatB: "#f4f4f2", shoes: "hightop", gloves: "both", gloveC: "#1b1e26" })); else if (q.get("outfit") === "new") localStorage.setItem("bb-park-outfit", outfitText({ ...SQUAD_NOW["you"]!, top: "jacket", topA: "#e8702a", topB: "#f4f4f2", low: "shorts", socks: "high", hat: "bucket", hatA: "#1b1e26", hatB: "#e8702a" })); else if (q.has("outfit")) localStorage.setItem("bb-park-outfit", outfitText({ ...SQUAD_NOW["you"]!, top: "hoodie", topA: "#c22f2f", topB: "#f4f4f2", topP: "stripes", low: "joggers", hat: "none", band: "wide", bandC: "#f4f4f2", glasses: "shades", shoes: "runner" })); else localStorage.removeItem("bb-park-outfit");
const root = createRootRoute({ component: () => <ParkPlay onClose={() => undefined} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<QueryClientProvider client={new QueryClient()}><RouterProvider router={router as never} /></QueryClientProvider>);
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)), until = async (f: () => unknown, s: number) => { for (let i = 0; i < s * 10 && !f(); i++) await wait(100); return !!f(); };
// (&gym=1: five on five. What the graphics card is asked for is counted, a frame at a time.)
const gl = WebGL2RenderingContext.prototype, draw = gl.drawElements; let draws = 0, corners = 0; gl.drawElements = function (m, n, t, o) { draws++; corners += n; return draw.call(this, m, n, t, o); };
const button = () => q.has("gym") ? [...document.querySelectorAll("h3")].find((h) => h.textContent?.includes("Old Gym"))?.closest("section,div")?.querySelector("button") ?? undefined : [...document.querySelectorAll("button")].find((b) => b.textContent?.includes(q.get("team") ?? "Rim Rattlers"));
await until(button, 15); if (!late) await until(() => streetReady(1) && streetReady(2), 15);
console.log(`clothes here before the tap: ${streetReady(1) && streetReady(2)}`); button()!.click();
await until(() => document.querySelector("canvas"), 20); const t0 = performance.now(); let frames = 0; draws = corners = 0; let last = performance.now(), stall = 0, sixty = 0; const tick = () => { const n = performance.now(); stall = Math.max(stall, n - last); last = n; if (++frames === 60) sixty = n - t0; requestAnimationFrame(tick); }; tick();
await wait(at * 1000);
console.log(`the first 60 pictures took ${Math.round(sixty)} ms, the longest wait ${Math.round(stall)} ms; a frame: ${Math.round(draws / frames)} draws, ${Math.round(corners / 3 / frames)} triangles; at ${at} s: ${Math.round(frames / ((performance.now() - t0) / 1000))} pictures a second on this PC; you wear ${JSON.stringify(street.of?.("you")?.["clTop"] ?? "a uniform")}, clothes here now: ${streetReady(1) && streetReady(2)}`);
document.title = "done";
