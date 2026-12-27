// After a friends' game, with a made-up room: park/end.html?s=won|lost|guest|wait|versus&tap=Leave
import "@/styles.css";
import { edges } from "./edges";
import { createRoot } from "react-dom/client";
import { TEAM_OUTFITS } from "@/components/park/clothes/team-outfits";
import { outfitText } from "@/components/park/clothes/wear";
import { RoomLook, type RoomSeatView, type RoomView } from "@/components/park/menu/room-look";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), s = q.get("s") ?? "won", no = () => undefined, guest = s === "guest";
const f = (name: string, you: boolean, mine: boolean, pts: number, reb: number, ast: number, stl: number, blk: number, tpm: number) => ({ name, you, mine, s: { pts, reb, ast, stl, blk, tpm } });
const three = [f("Cory", true, true, 11, 3, 2, 0, 0, 3), f("Tommy K", false, true, 1, 2, 5, 1, 0, 0), f("Maximilian the Second", false, true, 9, 4, 0, 0, 3, 0)];
const seat = (name: string, o: Partial<RoomSeatView> = {}): RoomSeatView => ({ name, kind: "person", you: false, host: false, ready: false, ...o });
const room: RoomView = {
  at: "in", code: "KWRTB", host: !guest, by: guest ? "Tommy K" : "Cory", team: "rattlers", playedOne: true, make: no, join: no, pick: no, ready: no, start: no, leave: no, again: no, nextTeam: no, closeAfter: no,
  seats: [seat("Cory", { you: true, host: !guest }), seat("Tommy K", { host: guest, outfit: outfitText(TEAM_OUTFITS["light"]![1]!) }), seat("Maximilian the Second")],
  after: { won: s !== "lost", score: s === "lost" ? [18, 21] : [22, 20], team: "rattlers", next: s === "lost" || s === "versus" ? null : "deep", mine: s === "guest" || s === "wait" ? "in" : "ask", waitingFor: s === "wait" ? ["Maximilian the Second"] : [], versus: s === "versus", people: s === "versus" ? [...three, f("Dre", false, false, 12, 6, 1, 0, 0, 1), f("Big Mo", false, false, 8, 1, 0, 0, 0, 0), f("Sam", false, false, 0, 0, 0, 0, 0, 0)] : three.map((p, k) => ({ ...p, inNext: s === "wait" && k < 2 })) },
};
if (q.has("gym")) Object.assign(room.after!, { team: "gym", next: null, gym: s === "lost" ? { stays: false, row: 0 } : { stays: true, row: 3 } });
// (&at=none|in|looking|closed: the room before a game, its door, or its bad ends, in place of the end.)
if (q.has("at")) { room.after = null as never; room.at = q.get("at") as never; if (q.has("one")) room.seats = [room.seats[0]!]; }
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RoomLook room={room} onClose={no} /></div>);
setTimeout(() => { const t = q.get("tap"); if (t) [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === t)?.click(); }, 2600);
setTimeout(() => (q.has("edges") && edges("room"), (document.title = "done")), 4500);
// (&foot=1: football's door for two phones, before anybody is in.)
if (q.has("foot")) { const { FootFriends } = await import("@/components/park/foot-friends"), F = FootFriends as never as (p: object) => JSX.Element; const d = document.createElement("div"); document.body.append(d); createRoot(d).render(<F me={null} onClose={no} makeWire={() => ({})} name="Cory" />); }
