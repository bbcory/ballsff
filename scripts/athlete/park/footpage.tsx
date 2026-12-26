// The football side of the Park page with a made-up record: park/footpage.html?s=new|on|cut
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { Sheet } from "@/components/gameday/parts";
import { FootballSide } from "@/components/park/menu/football-side";
localStorage.setItem("bb-arcade", "1");
const s = new URLSearchParams(location.search).get("s") ?? "new", no = () => undefined;
const who = <div className="rounded-2xl border border-border bg-surface p-3"><p className="font-display text-2xl leading-none">Marcus Bell</p><p className="mt-1 text-[13px] text-muted-foreground">Your career player, WR (the page's own card goes here)</p></div>;
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><Sheet title="Park" onClose={no}><FootballSide who={who} record={s === "new" ? {} : { night: [2, 0], moving: [1, 1], cold: [0, 1] }} last={s === "new" ? "" : "moving"} cut={s === "cut" ? { foe: "cold", score: [13, 12] } : null} onPlay={no} onKeep={no} /></Sheet></div>);
setTimeout(() => (document.title = "done"), 2500);
