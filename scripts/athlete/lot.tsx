// Park football, the played game, on a page of its own: lot.html?arcade=1&team=night&seed=1
// (served by scripts/park/vite.lot.config.ts). Never shipped.
//   two=1&seat=0 (or 1): two people, as Park online's link would hand the game to this screen: the door is made and stepped here, outside
//   the screen, and every choice and press goes through `drive`. The other seat's person is "there" and presses nothing.
//   practice=1: catch practice instead of a game.
//   today=1: with practice=1, Today's man switched on for this page.
//   frames=1: a stand-in for the browser's frame clock, for a pane that is not on screen (looking only).
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { LotFootball, type LotDrive } from "@/components/park/football/game";
import { LotDoor } from "@/lib/park/football/lot/door";
import type { FootballPos } from "@/lib/career/contract";
import { testPlayer } from "@/lib/career/nfl/world/testkit";
import { FOOT_RULES } from "@/lib/park/football/rules";
import { lotPlayer } from "@/lib/park/football/you";
import { TODAY } from "@/lib/park/today";
import { AirPractice } from "@/lib/rebuild/play/air-practice";

// (This test page only: the practice's ball in the air can be read by a script that plays it, ?practice=1. `window.__one` is the one being stepped.)
{
  const P = AirPractice.prototype as unknown as { step: (...a: unknown[]) => unknown };
  const step = P.step;
  P.step = function (this: AirPractice, ...a: unknown[]) {
    (window as unknown as { __one?: AirPractice }).__one = this;
    return step.apply(this, a);
  };
}

const q = new URLSearchParams(location.search);
// (This test page only, ?today=1: Today's man as if he were switched on, to look at him as the corner.)
if (q.get("today")) TODAY.on = true;
// to=8: a short game, to see the end of one.
// ?me=QB (or WR, CB...): a made-up career player of that position instead of the stand-in, as the page would hand him over.
const me = q.get("me") ? lotPlayer({ ...testPlayer(q.get("me") as FootballPos, 72, { seed: 5 }), first: "Cory", last: "Rines", num: "12" }) : undefined;
const rules = q.get("to") || q.get("air") ? { ...FOOT_RULES, ...(q.get("to") ? { to: Number(q.get("to")) } : {}), ...(q.get("air") ? { air: Number(q.get("air")) } : {}) } : undefined;
if (q.get("frames")) {
  window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 16) as unknown as number;
  window.cancelAnimationFrame = (id) => clearTimeout(id);
}
let drive: LotDrive | undefined;
if (q.get("two")) {
  const seat = (Number(q.get("seat") ?? 0) ? 1 : 0) as 0 | 1;
  const other = lotPlayer({ ...testPlayer("CB", 72, { seed: 9 }), first: "Far", last: "Phone", num: "7" });
  const door = new LotDoor(q.get("team") ?? "night", Number(q.get("seed") ?? 1), me, 0, rules, undefined, false, other);
  door.seat(1, true);
  drive = { door: null, seat, step: false, them: q.get("them") ?? undefined, note: q.get("note") ?? undefined, call: (play, mine) => void door.call(seat, play, mine), snap: () => void door.snap(seat), tryFor: (n) => void door.tryFor(seat, n), press: (what, ...a) => void door.press(seat, what, ...a), stick: (x, y) => door.stick(seat, x, y) };
  // (Arrives a moment later, as a far phone's door does; then sixty steps a second, a few at a time.)
  setTimeout(() => (drive!.door = door), 1500);
  setInterval(() => { for (let i = 0; i < 3 && drive!.door; i++) door.step(); }, 50);
}
function Page() {
  return (
    <div className="rebuild gmd">
      <LotFootball team={q.get("team") ?? "night"} seed={Number(q.get("seed") ?? 1)} rules={rules} me={me} drive={drive} practice={!!q.get("practice")} onLeave={() => location.reload()} />
    </div>
  );
}
const root = createRootRoute({ component: Page });
const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
document.title = "lot";
