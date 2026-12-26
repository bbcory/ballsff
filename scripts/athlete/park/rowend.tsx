// The end of a game of basketball's ONE ON ONE (park/menu/row-end.tsx; no game opens it yet), over a still of the Cage.
// rowend.html?won=7-3,7-5,7-2&lost=5-7&best=4&at=1000 (won: every win of this row, oldest first; lost: the game that ended it; best: his best before)
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { RowEnd, type Score } from "@/components/park/menu/row-end";
const q = new URLSearchParams(location.search), score = (s: string) => s.split("-").map(Number) as unknown as Score, won = (q.get("won") ?? "").split(",").filter(Boolean).map(score), lost = q.get("lost");
const back = new Image(); back.src = `/pic/${q.get("pic") ?? "place-cage-wide.png"}`; await back.decode().catch(() => console.log("NO BACKGROUND"));
const box = document.getElementById("root")!; box.style.cssText = `position:fixed;inset:0;background:url(${back.src}) center/cover`;
createRoot(box).render(<div className="rebuild gmd" style={{ position: "absolute", inset: 0 }}><RowEnd won={won} lost={lost ? score(lost) : null} against={q.get("against") ?? undefined} tells={q.get("tells") ?? undefined} best={Number(q.get("best") ?? 0)} again={q.has("again")} onNext={() => console.log("next")} onLeave={() => console.log("done tapped")} /></div>);
await new Promise((ok) => setTimeout(ok, Number(q.get("at") ?? 1000))); for (const a of document.getAnimations()) a.pause(); document.title = "done";
