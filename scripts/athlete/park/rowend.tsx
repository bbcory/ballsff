// A PROPOSAL, wired to nothing: the end of a game of basketball's ONE ON ONE, a row of wins, in football's clothes (park/menu/one-end.tsx).
// rowend.html?won=7-3,7-5,7-2&lost=5-7&best=4&at=1000 (won: every win of this row, oldest first; lost: the game that ended it; best: his best before)
import "@/styles.css";
import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { CSS, END } from "@/components/park/menu/one-end";
const q = new URLSearchParams(location.search), won = (q.get("won") ?? "").split(",").filter(Boolean), lost = q.get("lost"), best = Number(q.get("best") ?? 0), at = Number(q.get("at") ?? 1000);
const word = (row: number) => {
  if (!lost) return row > best ? "New best" : `${row === best ? "One" : best + 1 - row} more for a new best`;
  if (!row) { const [a, b] = lost.split("-").map(Number); return `${b! - a!} short`; }
  return row > best ? "Your best row" : row === best ? "Even with your best" : best - row <= 5 ? `${best - row} short of your best` : "";
};
function RowEnd() {
  const [told, setTold] = useState(false);
  useEffect(() => { const t = setTimeout(() => setTold(true), END.word); return () => clearTimeout(t); }, []);
  const row = won.length, first = !lost && row > best, open = lost ? 0 : Math.max(0, best + 1 - row);
  const all = [...won.map((s) => ({ s, k: "won" })), ...(lost && row ? [{ s: lost, k: "lost" }] : []), ...Array.from({ length: open }, (_, i) => ({ s: i === open - 1 ? String(best + 1) : "", k: i === open - 1 ? "goal" : "open" }))].slice(-7), now = all.findLastIndex((x) => x.k === "won" || x.k === "lost");
  return (
    <div className="absolute inset-0 select-none overflow-hidden">
      <style>{CSS}</style>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_oklab,var(--background)_62%,transparent),color-mix(in_oklab,var(--background)_84%,transparent))]" />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-[clamp(.35rem,2dvh,1rem)] py-2">
        <span className={`flex h-11 items-center gap-2.5 ${lost && row ? "mb-4" : ""} ${all.length ? "" : "hidden"}`}>
          {all.map((x, i) => (
            <span key={i} className={`relative grid h-11 w-11 place-items-center rounded-full font-display text-xl leading-none ${i === now ? "one-ball" : ""} ${x.k === "won" ? (i === now && first ? "bg-warning text-warning-foreground" : "bg-foreground text-background") : x.k === "goal" ? "border-2 border-dashed border-warning text-warning" : "border-2 border-foreground/35 text-foreground/70"}`}>
              {x.s}
              {x.k === "lost" && <small className="absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap font-sans text-[13px] font-bold leading-none text-foreground/85">Lost</small>}
            </span>
          ))}
        </span>
        <span className="relative">
          {told && first && [0, 90].map((ms) => <i key={ms} className="one-ring absolute left-1/2 top-1/2 aspect-square w-[min(92vw,34rem)] rounded-full border-[6px] border-warning" style={{ animationDelay: `${ms}ms`, opacity: 0 }} />)}
          <span key={String(told && first)} className={`relative block font-display text-[clamp(8rem,46dvh,13rem)] leading-[.82] tabular-nums ${first ? "text-warning" : "text-foreground"} ${told && first ? "one-slam" : "one-hit"}`}>{row || lost}</span>
        </span>
        <span className={`h-8 font-display text-3xl leading-none ${told ? "one-word" : "invisible"} ${first ? "text-warning" : "text-foreground/85"}`}>{word(row)}</span>
        <span className="one-call grid h-14 min-w-[14rem] place-items-center rounded-2xl bg-primary px-8 font-display text-3xl leading-none text-primary-foreground">{lost ? "Again" : "Next man"}</span>
      </div>
      <span className="absolute right-3 top-3 grid h-11 place-items-center rounded-xl bg-background/85 px-4 text-[14px] font-bold">Done</span>
    </div>
  );
}
const back = new Image(); back.src = `/pic/${q.get("pic") ?? "cage.png"}`; await back.decode().catch(() => console.log("NO BACKGROUND"));
const box = document.getElementById("root")!; box.style.cssText = `position:fixed;inset:0;background:url(${back.src}) center/cover`;
createRoot(box).render(<div className="rebuild gmd" style={{ position: "absolute", inset: 0 }}><RowEnd /></div>);
await new Promise((ok) => setTimeout(ok, at)); for (const a of document.getAnimations()) a.pause(); document.title = "done";
