// The play picker over a real picture of the Lot: park/plays.html?mine=1&color=%23e8702a (mine: he throws). The old boxes in the picture are covered by a strip of the field.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { PlayPicker, PlayPic } from "@/components/park/menu/play-pic";
import { PARK_PLAYS } from "@/lib/park/football/plays";
const q = new URLSearchParams(location.search), mine = q.get("mine") === "1", color = q.get("color") ?? "#1d4ed8", big = q.has("big");
const me = (p: { id: string }) => (mine && p.id !== "pitch" ? "QB" : "SLOT") as "QB" | "SLOT";
const pic = "url(/pic/lot-behind.jpg)";
createRoot(document.getElementById("root")!).render(
  <div className="rebuild gmd" style={{ position: "fixed", inset: 0, background: `${pic} 0 0 / 844px 390px no-repeat #1b2230` }}>
    {big ? <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: 8, background: "#5b2233" }}>{PARK_PLAYS.map((p) => <div key={p.id} style={{ background: "#0b0f1788" }}><PlayPic play={p} me={me(p)} color={color} className="w-full" /></div>)}</div> : (
      <>
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 88, background: `${pic} 0 -214px / 844px 390px` }} />
        <div style={{ position: "absolute", left: 72, bottom: 6, width: 598 }}><PlayPicker plays={PARK_PLAYS} me={me} color={color} onPick={() => undefined} /></div>
      </>
    )}
  </div>,
);
setTimeout(() => (document.title = "done"), 1500);
