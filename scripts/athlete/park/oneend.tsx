// ONE ON ONE's last moment over a still of the Lot: oneend.html?balls=10,5,0,4&was=14&at=900 (stopped that many milliseconds in; &tap=1: is a tap there the next go?)
import "@/styles.css";
import { createRoot } from "react-dom/client";
// (&was2=1: an older one put beside it as one-end-was.tsx, never committed. What is drawn is logged as a number: the same number, the same page.)
const { OneEnd } = (new URLSearchParams(location.search).has("was2") ? await Object.values(import.meta.glob("../../../src/components/park/menu/one-end-was.tsx"))[0]!() : await import("@/components/park/menu/one-end")) as typeof import("@/components/park/menu/one-end");
import { GOLD } from "@/lib/park/gold-gloves";
import { dayOf, today, TODAY } from "@/lib/park/today";
// (&man=12.8.15: today's man switched on, here only, with these as his last goes; &beaten=1: he has beaten him already.)
{ const g = new URLSearchParams(location.search).get("man"); localStorage.removeItem("bb.park.today"); if (g !== null) { TODAY.on = true; localStorage.setItem("bb.park.today", JSON.stringify({ goes: g.split(".").filter(Boolean).map(Number) })); const t = today()!; if (new URLSearchParams(location.search).has("beaten")) localStorage.setItem("bb.park.today", JSON.stringify({ goes: [], day: dayOf(), num: t.num, beaten: true })); console.log(`TODAY ${t.man.n} of ${t.man.team.name}, ${t.num}`); } }
if (new URLSearchParams(location.search).has("gold")) GOLD.on = true; // (&gold=1: the gold gloves switched on, here only.)
const q = new URLSearchParams(location.search), balls = (q.get("balls") ?? "10,5,0,4").split(",").map(Number), at = Number(q.get("at") ?? 1000);
const back = new Image(); back.src = "/pic/on-foot.png"; await back.decode().catch(() => undefined);
const cv = document.createElement("canvas"); cv.width = 1688; cv.height = 780; cv.getContext("2d")!.drawImage(back, 560, 0, 560, 260, 0, 0, 1688, 780);
let again = 0; const t0 = performance.now(), box = document.getElementById("root")!; box.style.cssText = `position:fixed;inset:0;background:url(${cv.toDataURL("image/jpeg")}) center/cover`;
createRoot(box).render(<div className="rebuild gmd" style={{ position: "absolute", inset: 0 }}><OneEnd balls={balls} kinds={(q.get("kinds") ?? "caught,caught,picked,caught").split(",") as never} score={balls.reduce((a, b) => a + b, 0)} was={Number(q.get("was") ?? 14)} onAgain={() => (again++, console.log(`again after ${Math.round(performance.now() - t0)} ms`))} onLeave={() => console.log("done tapped")} /></div>);
await new Promise((ok) => setTimeout(ok, at));
const drawn = box.innerHTML.replace(/\s+/g, " "); console.log(`DRAWN ${drawn.length} ${[...drawn].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 7)}`);
if (q.has("tap")) { for (const y of [40, innerHeight / 2, innerHeight - 40]) (document.elementFromPoint(120, y) as HTMLElement).click(); (document.elementFromPoint(innerWidth - 40, 34) as HTMLElement).click(); console.log(`taps on the picture that were AGAIN: ${again} (one is right: three quick taps are one next go)`); }
for (const a of document.getAnimations()) a.pause();
document.title = "done";
