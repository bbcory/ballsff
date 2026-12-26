// The invite and waiting screens with a made-up room: park/room.html?s=door|join|host|full|guest|none
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { RoomLook, type RoomSeatView, type RoomView } from "@/components/park/menu/room-look";
import { TEAM_OUTFITS } from "@/components/park/clothes/team-outfits";
import { outfitText } from "@/components/park/clothes/wear";
localStorage.setItem("bb-arcade", "1");
const q = new URLSearchParams(location.search), s = q.get("s") ?? "door", no = () => undefined;
const seat = (o: Partial<RoomSeatView>): RoomSeatView => ({ name: "Dre", kind: "person", you: false, host: false, ready: false, ...o }), pc = seat({ kind: "computer", name: "Computer", ready: true });
// (&men: friends with career players of their own, a very big one and one with long braids.)
const own = q.has("men") ? [{ j: "50", ht: 86, wt: 330, look: { skin: "#46281b", hero: { head: "n", face: {}, hair: { style: "cornrows", color: "#120e0c" }, beard: { style: "full", color: "#120e0c" }, frame: "wide" } } }, { j: "3", ht: 75, wt: 190, look: { skin: "#c78d63", hero: { head: "k", face: {}, hair: { style: "longbraids", color: "#6b2f1a" }, frame: "lean" } } }] as unknown as NonNullable<RoomSeatView["man"]>[] : [];
const him = outfitText({ ...TEAM_OUTFITS["light"]![1], topA: "#7a3fd1" });
const seats = s === "host" ? [seat({ name: "Cory", you: true, host: true }), seat({ outfit: him }), pc] : s === "full" ? [seat({ name: "Cory", you: true, host: true }), seat({ outfit: him, ready: true }), seat({ name: "Big Mo" })] : [seat({ name: "Dre", host: true, outfit: him }), seat({ name: "Cory", you: true }), pc];
const room: RoomView = { at: s === "door" || s === "join" ? "door" : s === "none" || s === "offline" ? s : "in", code: "KWRTB", seats, host: s === "host" || s === "full", by: s === "guest" ? "Dre" : "Cory", team: s === "guest" ? "watch" : "rattlers", playedOne: false, make: no, join: no, pick: no, ready: no, start: no, leave: no, share: async () => "copied" };
// (s=both: people on both teams, as the maker; s=bothguest: as somebody who may switch.)
if (s === "both" || s === "bothguest") Object.assign(room, { at: "in", code: "KWRTB", host: s === "both", by: "Cory", team: "rattlers", versus: true, setVersus: no, swap: no, seats: s === "both" ? [seat({ name: "Cory", you: true, host: true }), seat({ name: "Tommy K", ready: true }), pc] : [seat({ name: "Dre", you: true, outfit: him }), pc, pc], others: s === "both" ? [seat({ name: "Dre", ready: true }), seat({ name: "Big Mo" }), pc] : [seat({ name: "Cory", host: true }), seat({ name: "Tommy K", ready: true }), pc] });
if (s === "host") Object.assign(room, { versus: false, setVersus: no, others: [], swap: no });
if (own.length) room.seats.filter((x) => x.kind === "person").forEach((x, i) => (x.man = own[i % 2]));
// (&gym: the choice between three on three and the Old Gym, the gym picked.)
if (q.has("gym")) Object.assign(room, { mode: q.get("gym") || "gym", setMode: no, setVersus: undefined });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RoomLook room={room} onClose={no} /></div>);
setTimeout(() => { if (s === "join") [...document.querySelectorAll("button")].find((b) => /code/.test(b.textContent ?? ""))?.click(); }, 800);
// (&tap=Send the code: pressed once it is up; &tap=back leaves.)
setTimeout(() => { const t = q.get("tap"); if (t) [...document.querySelectorAll("button")].find((b) => (t === "back" ? b === document.querySelector("button") : b.textContent?.trim() === t))?.click(); }, 3900);
setTimeout(() => (document.title = "done"), 4500);
