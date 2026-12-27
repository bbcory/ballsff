// The receiver's three cameras (components/rebuild/gameday/catch-cam.ts, Park courts') on the real screen: ONE ON ONE's balls at the Lot, the computer's thumbs, one ball
// of each kind. It counts on the real picture how often the ball and the landing spot are out of it, and stops at set moments for a photo
// (views-shoot.ts takes them). Never shipped.   views.html?cam=ball&kinds=fade,low,deep,short,wide&times=8   (hands=1: nobody steers, the script's own thumb is on the stick)
import "@/styles.css";
import { useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { AirPracticeScreen, type OneHooks } from "@/components/rebuild/gameday/air-practice";
import { kitFor } from "@/components/rebuild/gameday/draw";
import { setParkField } from "@/lib/park/field";
import { footballCrew } from "@/lib/park/football/brain/men";
import { lineupOf } from "@/lib/park/football/down";
import { LotGame } from "@/lib/park/football/lot/game";
import type { AirPractice, Throw } from "@/lib/rebuild/play/air-practice";
const q = new URLSearchParams(location.search), W = window as unknown as Record<string, unknown>;
localStorage.setItem("bb-arcade", "1");
localStorage.setItem("bb-foot-feel", "B");
const ONE = (q.get("kinds") ?? "fade,low,deep,short,wide").split(",") as Throw[], KINDS = Array.from({ length: Number(q.get("times") ?? 1) }, () => ONE).flat(), HANDS = q.has("hands"), PICS = q.has("pics") && !HANDS;
/** Sim steps a picture: 2 runs the game twice as fast as the clock, for a count of many balls. */
const STEP = (1000 / 60) * Number(q.get("fast") ?? 1);
// Pictures as fast as the PC makes them until a ball is thrown; from then on one for every time the script asks, a sixtieth of a second apart, so that any of them can be photographed.
let manual = false, quick = false, waiting: FrameRequestCallback[] = [], clock = 0;
setTimeout(() => (quick = true), 6000);
const native = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = (cb: FrameRequestCallback) => (manual ? waiting.push(cb) : quick ? (setTimeout(() => cb((clock = Math.max(clock + STEP, clock))), 0) as unknown as number) : native((t) => cb((clock = t))));
W["__pump"] = () => { W["__want"] = ""; const now = waiting; waiting = []; clock += STEP; for (const cb of now) cb(clock); return String(W["__want"] ?? "") || (manual ? "" : W["__done"] ? "done" : "wait"); };
/** The script's own thumb is on the stick (hands=1): which way he runs on the field in every picture (degrees, 0 = up the field, 90 = to his right), how fast, and what the ball is doing. */
const ways: { ball: number; t: number; way: number; v: number; air: boolean; has: boolean; over: boolean }[] = [];
W["__ways"] = ways;
// (A thumb made by the page has no pointer to capture.)
Element.prototype.setPointerCapture = () => undefined;
const CAM = q.get("cam") ?? "behind", PLANS = ["hold", "nudge", "quarter", "again"] as const;
/** The page's thumb: down on the stick, pushed to (x right, y up) in stick pixels, or let go. */
const stick = (kind: "down" | "to" | "up", x = 0, y = 0) => {
  const el = document.querySelector<HTMLElement>('[style*="touch-action"]');
  if (!el) return;
  const at = { bubbles: true, pointerId: 7, pointerType: "touch", isPrimary: true };
  if (kind === "down") el.dispatchEvent(new PointerEvent("pointerdown", { ...at, clientX: 82, clientY: 308 }));
  else if (kind === "to") el.dispatchEvent(new PointerEvent("pointermove", { ...at, clientX: 82 + x, clientY: 308 - y }));
  else el.dispatchEvent(new PointerEvent("pointerup", { ...at, clientX: 82, clientY: 308 }));
};
const marks: { ball: number; plan: string; at: string; way: number; v: number }[] = [];
W["__marks"] = marks;
type Row = { kind: string; n: number; ball: number; spot: number; ballLate: number; spotLate: number; late: number; man: number; end: string };
const rows: Row[] = [];
W["__rows"] = rows;
const US = { name: "Your five", nick: "You", ab: "YOU", c: "#1d5fd0", c2: "#f4f5f7" };
function Page() {
  useMemo(() => setParkField("lot"), []);
  useEffect(() => () => setParkField(null), []);
  const game = useMemo(() => new LotGame("night", 7), []);
  const [off, def] = useMemo(() => {
    const [thrower, snapper, a, b] = game.mates as [typeof game.me, typeof game.me, typeof game.me, typeof game.me];
    return [lineupOf([thrower, snapper, game.me, a, b]), lineupOf(footballCrew(game.team, 5))];
  }, [game]);
  const hooks = useMemo<OneHooks>(() => {
    let k = -1, of: AirPractice | null = null, up = false, thrown = -1, over = -1, row: Row | null = null, took = new Set<string>();
    const [w, h] = [window.innerWidth, window.innerHeight];
    const clear = (p: readonly [number, number, number, boolean]) => p[3] && p[0] > 8 && p[0] < w - 8 && p[1] > 12 && p[1] < h - 8 && !(p[0] > w - 250 && p[1] > h - 150) && !(p[0] < 150 && p[1] > h - 150);
    return {
      next: () => (++k < KINDS.length ? { mode: "covered" as const, kind: KINDS[k]!, level: 0.5, side: (k % 2 ? 1 : -1) as 1 | -1 } : ((W["__done"] = true), (manual = false), null)),
      ended: () => undefined,
      sees(s, at) {
        if (of !== s) [of, up, thrown, over, row, took] = [s, false, -1, -1, null, new Set()];
        if (HANDS) {
          // Up the field as the line-up's picture shows it: from in front of him that is DOWN on the stick.
          const plan = PLANS[k % PLANS.length]!, up = CAM === "qb" ? -40 : 40, since = thrown < 0 ? -1 : s.t - thrown, mark = (at: string) => { if (!took.has(at)) took.add(at), marks.push({ ball: k, plan, at, way: Math.round((Math.atan2(s.me.stick[0], s.me.stick[1]) * 180) / Math.PI), v: +Math.hypot(s.me.vx, s.me.vy).toFixed(1) }); };
          const once = (name: string, f: () => void) => { if (!took.has(name)) took.add(name), f(); };
          if (s.phase !== "pre") once("down", () => (stick("down"), stick("to", 0, up)));
          if (s.t > 0.8 && thrown < 0) mark("1 before the throw");
          if (since >= 0.22) mark("2 middle of the turn");
          if (since >= 0.6) mark("3 turned");
          // (0.7 s after the throw the thumb does its plan's thing, in the picture as it then is. The thumb was at "up the field" all along.)
          if (since >= 0.7 && plan === "nudge") once("plan", () => stick("to", -13, up * 0.95));
          if (since >= 0.7 && plan === "quarter") once("plan", () => stick("to", -39, up * 0.2));
          if (since >= 0.7 && plan === "again") once("plan", () => stick("up"));
          if (since >= 0.78 && plan === "again") once("plan2", () => (stick("down"), stick("to", 0, 40)));
          if (since >= 1.05) mark("4 after the thumb's move");
          if (over >= 0 && s.t - over >= 0.45) mark("5 after the ball is over, turning");
          if (over >= 0 && s.t - over >= 1) mark("6 after the ball is over, turned"), once("let go", () => stick("up"));
        }
        if (HANDS) ways.push({ ball: k, t: s.t, way: Math.round((Math.atan2(s.me.vx, s.me.vy) * 180) / Math.PI), v: Math.hypot(s.me.vx, s.me.vy), air: s.flying, has: !!s.carry, over: !!s.end });
        const b = s.free.ball, m = s.me, kind = KINDS[k]!, want = (name: string) => { if (PICS && !HANDS && !took.has(name)) took.add(name), (W["__want"] = `${kind}-${name}`); };
        if (b && s.flying && !b.loose) {
          if (thrown < 0) (thrown = s.t), (manual = PICS), rows.push((row = { kind, n: 0, ball: 0, spot: 0, ballLate: 0, spotLate: 0, late: 0, man: 0, end: "" }));
          const left = b.aim.t - s.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.35 * s.way - m.y, d = Math.hypot(dx, dy), v = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03);
          if (!HANDS && !m.leap) s.run(d < 0.12 ? 0 : (dx / d) * v, d < 0.12 ? 0 : (dy / d) * v);
          if (!HANDS && left <= 0.3 && !up) (up = true), s.press(kind === "low" || kind === "wide" || kind === "over" ? "dive" : "jump");
          const [ball, spot, head, feet] = [clear(at(b.x, b.y, b.z)), clear(at(b.aim.x, b.aim.y, 0.03)), clear(at(m.x, m.y, m.up + m.tall)), clear(at(m.x, m.y, m.up))];
          const r = row!;
          (r.n += 1), (r.ball += ball ? 0 : 1), (r.spot += spot ? 0 : 1), (r.man += head && feet ? 0 : 1);
          if (left <= 0.45) (r.late += 1), (r.ballLate += ball ? 0 : 1), (r.spotLate += spot ? 0 : 1);
          const since = s.t - thrown;
          if (since >= 0.12) want("1-turning");
          if (since >= 0.25) want("2-half-round");
          if (since >= 0.6) want("3-round");
          if (left <= 0.3) want("4-just-before");
        } else if (thrown < 0) HANDS || s.run(0, 1);
        else {
          if (over < 0) (over = s.t), row && (row.end = s.end?.kind ?? "");
          // (He has it: straight up the field.)
          if (!HANDS && s.carry && !s.carry.over) s.run(0, s.way);
          if (s.t - over >= 0.3) want("5-after");
          if (s.t - over >= 0.8) want("6-behind-again"), HANDS || (manual = false);
        }
      },
    };
  }, []);
  const them = { name: "The Lot", nick: "Lot", ab: "LOT", c: game.team.c, c2: game.team.c2 };
  // (plain=1: the practice by itself, for its row of buttons.)
  void CAM;
  return <div className="rebuild gmd"><AirPracticeScreen off={off} def={def} kit={kitFor(US, them)} onClose={() => undefined} start="covered" {...(q.has("plain") ? {} : { one: hooks })} /></div>;
}
const router = createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<RouterProvider router={router as never} />);
