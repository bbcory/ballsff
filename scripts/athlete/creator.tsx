// The creator's look screen by itself: /creator.html?s=nba|nfl
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { LookEditor, PLAIN_LOOK } from "@/components/career/look-editor";
import { GEAR } from "@/lib/career/nba/world/gear";
import { FOOTBALL_GEAR } from "@/lib/career/nfl/world/gear";
const sport = (new URLSearchParams(location.search).get("s") ?? "nba") as "nba" | "nfl";
function Page() {
  const [look, setLook] = useState(PLAIN_LOOK);
  const [gear, setGear] = useState<Record<string, Record<string, string>>>({ home: {} });
  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100dvh", padding: "1.2rem .9rem .9rem", boxSizing: "border-box" }} className="bg-background text-foreground">
      <LookEditor player={{ id: "me", last: "HOLLOWAY", num: "4", body: { ht: 78, wt: 212, arm: 82, hand: "right" }, look, gear, sport }} colors={{ c: "#8a1538", c2: "#f4f4f2", word: "MORRIS" }} gear={sport === "nba" ? GEAR : FOOTBALL_GEAR} onLook={setLook} onGear={setGear} />
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Page />);
