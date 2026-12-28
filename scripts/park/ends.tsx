// The screens a friend's game can end on, one at a time, for pictures (ends-shoot.ts). No app, no backend. Never shipped.
//   /ends.html?s=left-hoops | left-foot | card-cage | card-foot | card-left | card-three | wait-two
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { FriendWait, LeftGame } from "@/components/park/kept-game";
import { RoomEnd } from "@/components/park/menu/room-end";
import { TwoRoom } from "@/components/park/two-room";
/* eslint-disable @typescript-eslint/no-explicit-any */

/** The longest name a room carries (16 letters). */
const LONG = "Maximiliana Wong";
const no = () => undefined;
const seat = (name: string, you: boolean, host: boolean) => ({ name, kind: "person", you, host, ready: false });
const computer = { name: "Computer", kind: "computer", you: false, host: false, ready: true };
const s = (pts: number) => ({ pts, reb: 2, ast: 1, stl: 1, blk: 0, tpm: 1 });
/** The friend's phone, back after being away: the game is over and the card is up. */
const after = { won: false, score: [3, 8] as [number, number], team: "sunday", next: null, mine: "ask", waitingFor: [] };
const room = {
  at: "in",
  host: false,
  by: LONG,
  team: "sunday",
  seats: [seat("Sam", true, false), computer, computer],
  others: [seat(LONG, false, true), computer, computer],
  after: { ...after, versus: true },
  again: no,
  leave: no,
} as any;
const say = { title: "With a friend", head: "", line: "", who: "", more: "" } as any;
const three = {
  ...room,
  seats: [seat(LONG, false, true), seat("Sam", true, false), computer],
  others: [],
} as any;

const SCREENS: Record<string, () => React.ReactNode> = {
  "left-hoops": () => <LeftGame who={LONG} score={[3, 5]} back={no} />,
  "left-foot": () => <LeftGame who={LONG} score={[6, 14]} back={no} />,
  "card-cage": () => <TwoRoom room={room} onClose={no} say={say} />,
  "card-foot": () => <TwoRoom room={{ ...room, after: { ...after, won: true, score: [26, 20], versus: true } }} onClose={no} say={say} />,
  "card-left": () => <TwoRoom room={{ ...room, makerLeft: LONG, after: { ...after, versus: true } }} onClose={no} say={say} />,
  "card-three": () => (
    <RoomEnd
      room={three}
      after={{
        ...after,
        score: [18, 21],
        people: [
          { name: LONG, you: false, mine: true, s: s(11) },
          { name: "Sam", you: true, mine: true, s: s(7) },
        ],
      } as any}
    />
  ),
  "wait-two": () => (
    <div className="fixed inset-0 bg-background">
      <FriendWait never carryOn={no} leave={no} />
    </div>
  ),
};
createRoot(document.getElementById("root")!).render(<>{SCREENS[new URLSearchParams(location.search).get("s") ?? "left-hoops"]?.()}</>);
