// Football Park as the app opens it (components/park/football/page.tsx), in what the closet kept: footreal.html?outfit=print&play=Pitch&s=0.35&n=12&to=x
// Taps Play, picks the play, snaps, and runs up the field with a thumb of its own (&stand=1: holds the ball until they get him). A row of pictures of the field.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { SQUAD_NOW } from "@/components/park/clothes/park-outfits";
import { loadPrints, outfitText, streetReady } from "@/components/park/clothes/wear";
import { ParkPlay } from "@/components/park/play";
import { FootballPark } from "@/components/park/football/page";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), N = Number(q.get("n") ?? 12), gap = Number(q.get("s") ?? 0.35), hoops = q.has("hoops");
localStorage.setItem("bb-park-outfit", outfitText({ ...SQUAD_NOW["you"]!, top: "hoodie", topA: "#c22f2f", topB: "#f4f4f2", back: "skull", front: "none", printC: "#f4f4f2", number: false, low: "cargo", lowA: "#1b1e26", hat: "bandana", hatA: "#1b1e26", hatB: "#f4f4f2", shoes: "hightop", gloves: "both", gloveC: "#1b1e26" }));
// (The field can be copied after it was drawn; a made-up finger can be held.)
const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, k: string, o?: object) { return (get as any).call(this, k, /webgl/.test(k) ? { ...o, preserveDrawingBuffer: true } : o); } as never;
Element.prototype.setPointerCapture = () => undefined; Element.prototype.releasePointerCapture = () => undefined;
const root = createRootRoute({ component: () => (hoops ? <ParkPlay onClose={() => undefined} /> : <FootballPark onClose={() => undefined} />) }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
const app = createRoot(document.getElementById("root")!); app.render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
const wait = (s: number) => new Promise((ok) => setTimeout(ok, s * 1000)), until = async (what: string, f: () => unknown, s: number) => { for (let i = 0; i < s * 10; i++) { if (f()) return true; await wait(0.1); } console.log("never:", what); return false; };
const button = (t: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === t || b.getAttribute("aria-label")?.startsWith(t));
await until("clothes", () => streetReady(1) && streetReady(2), 20); await loadPrints(); await until("Play", () => button("Play"), 15); button("Play")!.click();
await until("field", () => document.querySelector("canvas"), 25);
const field = () => [...document.querySelectorAll("canvas")].sort((a, b) => b.width * b.height - a.width * a.height)[0]!;
const finger = (type: string, x: number, y: number) => { const c = field(), r = c.getBoundingClientRect(), at = { clientX: r.x + r.width * x, clientY: r.y + r.height * y }; (document.elementFromPoint(at.clientX, at.clientY) ?? c).dispatchEvent(new PointerEvent(type, { ...at, bubbles: true, pointerId: 7, pointerType: "touch", buttons: type === "pointerup" ? 0 : 1, isPrimary: true })); };
const W = 560, H = 260, cols = 4, out = document.createElement("canvas"); out.width = W * cols; out.height = Math.ceil(N / cols) * H; const g = out.getContext("2d")!;
if (!hoops) { const play = q.get("play") ?? "Pitch"; await until("the plays", () => button(play), 30); await wait(1.5); button(play)?.click(); await wait(1.2); finger("pointerdown", 0.25, 0.6); await wait(0.06); finger("pointerup", 0.25, 0.6); await wait(0.4); if (!q.has("stand")) { finger("pointerdown", 0.22, 0.7); finger("pointermove", 0.22, 0.6); } } else await wait(6);
for (let i = 0; i < N; i++) { if (!hoops && !q.has("stand")) finger("pointermove", 0.23 + 0.01 * (i % 2), 0.35); const c = field(), h = (c.width * H) / W; g.drawImage(c, 0, Math.max(0, (c.height - h) / 2), c.width, Math.min(h, c.height), (i % cols) * W, Math.floor(i / cols) * H, W, H); await wait(gap); }
await fetch(`/shot?name=park-menu/${q.get("to") ?? "footreal"}`, { method: "POST", body: await new Promise<Blob>((ok) => out.toBlob((x) => ok(x!))) });
// (&closet=1: then the game is left and the closet opened, on the same page, as he would.)
if (q.has("closet")) {
  app.unmount(); await wait(0.3); const t0 = performance.now(), { Closet } = await import("@/components/park/menu/closet");
  createRoot(document.body.appendChild(document.createElement("div"))).render(<div className="rebuild gmd"><Closet onClose={() => undefined} /></div>);
  await wait(0.5); await until("the player in the closet", () => !document.body.textContent?.includes("Getting your player"), 40); const he = performance.now() - t0;
  await until("the first four pictures", () => document.querySelectorAll("button img").length >= 4, 40); console.log(`closet after a game: he is there after ${Math.round(he)} ms, four pictures after ${Math.round(performance.now() - t0)} ms`);
}
document.title = "done";
