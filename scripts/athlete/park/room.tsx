// The invite and waiting screens with a made-up room: park/room.html?s=door|join|host|full|guest|none
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { RoomLook, type RoomSeatView, type RoomView } from "@/components/park/menu/room-look";
import { TEAM_OUTFITS } from "@/components/park/clothes/team-outfits";
import { outfitText } from "@/components/park/clothes/wear";
localStorage.setItem("bb-arcade", "1");
const s = new URLSearchParams(location.search).get("s") ?? "door", no = () => undefined;
const seat = (o: Partial<RoomSeatView>): RoomSeatView => ({ name: "Dre", kind: "person", you: false, host: false, ready: false, ...o }), pc = seat({ kind: "computer", name: "Computer", ready: true });
const him = outfitText({ ...TEAM_OUTFITS["light"]![1], topA: "#7a3fd1" });
const seats = s === "host" ? [seat({ name: "Cory", you: true, host: true }), seat({ outfit: him }), pc] : s === "full" ? [seat({ name: "Cory", you: true, host: true }), seat({ outfit: him, ready: true }), seat({ name: "Big Mo" })] : [seat({ name: "Dre", host: true, outfit: him }), seat({ name: "Cory", you: true }), pc];
const room: RoomView = { at: s === "door" || s === "join" ? "door" : s === "none" ? "none" : "in", code: "KWRTB", seats, host: s === "host" || s === "full", by: s === "guest" ? "Dre" : "Cory", team: s === "guest" ? "watch" : "rattlers", playedOne: false, make: no, join: no, pick: no, ready: no, start: no, leave: no };
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RoomLook room={room} onClose={no} /></div>);
setTimeout(() => { if (s === "join") [...document.querySelectorAll("button")].find((b) => /code/.test(b.textContent ?? ""))?.click(); }, 800);
setTimeout(() => (document.title = "done"), 4500);
