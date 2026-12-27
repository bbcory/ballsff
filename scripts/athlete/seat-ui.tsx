// The ride and his seat as the career shows them (components/career/seat.tsx), alone: seat-ui.html?sport=nfl[&bench=1]. window.SEEN says when it went on to the game.
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import type { GameAsk } from "@/lib/career/contract";
localStorage.setItem("bb-arcade", "1");
const { RideAndSeat } = await import("@/components/career/seat");
const q = new URLSearchParams(location.search), nfl = q.get("sport") === "nfl";
const look = { skin: "#8d5a3c", head: "", face: {}, hair: { style: "short", color: "#17120f" }, beard: { style: "none", color: "#17120f" }, brow: { style: 1, color: "#17120f" }, eye: "#3a2718", frame: "", flesh: {}, marks: {}, shape: {}, tattoos: {} };
const ask = { sport: nfl ? "nfl" : "nba", mode: "moments", level: "pro", seed: 11, home: true, role: q.has("bench") ? { starter: false, share: 0.1 } : { starter: true, share: 0.8 }, trust: 60, chem: 60, player: { id: "seat-me", sport: nfl ? "nfl" : "nba", first: "Jordan", last: "Rivers", num: "7", body: { ht: 76, wt: 212, hand: "right" }, look, gear: {} }, us: { name: "Harbor", ab: "HAR", c: "#1f5fae", c2: "#f0b84a", ovr: 80, roster: [] }, them: { name: "Summit", ab: "SUM", c: "#8a1538", c2: "#f4f4f2", ovr: 80, roster: [] } } as unknown as GameAsk;
const t0 = performance.now(), seen: number[] = []; Object.assign(window, { SEEN: seen });
const Page = () => { const [on, set] = useState(true); return on ? <RideAndSeat ask={ask} onDone={() => (seen.push(Math.round(performance.now() - t0)), set(false))} /> : <p style={{ padding: 40 }}>THE GAME</p>; };
createRoot(document.getElementById("root")!).render(<Page />); document.title = "up";
