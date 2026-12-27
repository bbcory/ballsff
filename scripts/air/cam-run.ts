/**
 * Football, arcade: what the receiver's three cameras cost him after the catch. ONE ON ONE at the Lot (run-on.ts: he catches it, then it is him and the
 * corner to the end zone), feel B, with a thumb that sits on the PICTURE: what the thumb says goes through the camera's own rule (catch-cam.ts
 * `CatchCam.thumb`) before the game gets it, and the picture turns under it as it does on the phone.
 *
 *   bun scripts/air/cam-run.ts [balls] [early] [qbEarly] [secs] [open, degrees]      (catch-cam.ts END and TURN.secs, to try another end of the swing)
 *
 * Three thumbs:
 *   knows    holds his thumb where it is while the picture turns, rolls it for a small change the way the picture he saw a quarter second ago shows
 *            it, and puts it down anew by that picture for a big one (more than 60 degrees). Somebody who has played a few balls.
 *   follows  pushes where the picture of a quarter second ago shows it, all the time: he turns his thumb round after the picture. (Checking's finger.)
 *   at once  the same with no delay: nobody, the best a thumb that follows the picture could do.
 */
import { CatchCam, CATCH_VIEWS, END, seesOf, TURN, type CatchView } from "../../src/components/rebuild/gameday/catch-cam";
import type { CamWant } from "../../src/components/rebuild/gameday/stage3d";
import { AirPractice } from "../../src/lib/rebuild/play/air-practice";
import { duel, type Duel } from "./run-on";

type Finger = "knows" | "follows" | "at once";
const wrap = (x: number) => Math.atan2(Math.sin(x), Math.cos(x));
const BEHIND = { fx: 0, fy: 0, back: 8, height: 5, ahead: 7, speed: 7, flip: false, lift: 0, pan: 1, orbit: 0, round: 2 } as unknown as CamWant;

/** Every `run` of the game goes through a thumb on the picture from here on. Returns what to call after every step, and the worst he was off. */
function through(view: CatchView, finger: Finger) {
  const lag = finger === "at once" ? 0 : 15, plain = AirPractice.prototype.run;
  let cam = new CatchCam(view), of: AirPractice | null = null, turned: number[] = [0], thumb: number | null = null, meant = 0;
  const off = { sum: 0, n: 0, worst: 0 };
  AirPractice.prototype.run = function (this: AirPractice, dx: number, dy: number) {
    if (this !== of) (of = this), (cam = new CatchCam(view)), cam.shot(seesOf(this), BEHIND, 1 / 60, true), (turned = [cam.turned]), (thumb = null);
    const len = Math.hypot(dx, dy), h = this.heading;
    if (len < 0.1) return (thumb = null), cam.thumb(0, 0), plain.call(this, dx, dy);
    // As from behind him (air-practice.ts `thumb`), and as the picture he saw shows it.
    const want = Math.atan2(dy * Math.cos(h) + dx * Math.sin(h), dx * Math.cos(h) - dy * Math.sin(h)), saw = turned[Math.max(0, turned.length - 1 - lag)]!;
    const by = wrap(want - meant);
    if (finger !== "knows" || thumb === null || Math.abs(by) > Math.PI / 3) thumb = want + saw;
    // (A roll: the thumb's tip goes the way his way has to go in that picture.)
    else if (by !== 0) thumb += by * (Math.cos(meant + saw - thumb) < 0 ? -1 : 1);
    meant = want;
    const [x, y] = cam.thumb(Math.cos(thumb) * len, Math.sin(thumb) * len), got = Math.atan2(y, x), miss = Math.abs(wrap(got - want));
    if (this.carry && !this.carry.over) (off.sum += miss), off.n++, (off.worst = Math.max(off.worst, miss));
    return plain.call(this, x * Math.cos(h) + y * Math.sin(h), y * Math.cos(h) - x * Math.sin(h));
  };
  return { off, each: (s: AirPractice) => { if (s === of) cam.shot(seesOf(s), BEHIND, 1 / 60), turned.push(cam.turned); }, done: () => void (AirPractice.prototype.run = plain) };
}

const td = (d: Duel) => d.run?.over === "touchdown";
/** The catch game's points for one ball (run-on.ts), and the part of them that comes after the catch (the touchdown). */
const pts = (d: Duel) => (d.run ? (1 + (d.end.over ? 1 : 0) + (td(d) ? 3 : 0)) * (d.end.perfect ? 2 : 1) : 0);
const after = (d: Duel) => (d.run && td(d) ? 3 * (d.end.perfect ? 2 : 1) : 0);

if (import.meta.main) {
  const N = Number(process.argv[2]) || 120;
  const arg = (n: number, or: number) => (process.argv[n] === undefined ? or : Number(process.argv[n]));
  Object.assign(END, { early: arg(3, END.early), qbEarly: arg(4, END.qbEarly) });
  (TURN as { secs: number }).secs = arg(5, TURN.secs);
  (TURN as { open: number }).open = (arg(6, (TURN.open * 180) / Math.PI) * Math.PI) / 180;
  console.log(`feel B, ${N} balls a level (0.2, 0.5, 0.9) and way of cutting (one cut in time; at once, then one in time; every one in time) | end of the swing: ball ${END.early} s early, QB ${END.qbEarly} s early, the swing takes ${TURN.secs} s, going for a ball the thumb means the picture from ${Math.round((TURN.open * 180) / Math.PI)} degrees`);
  for (const finger of ["knows", "follows", "at once"] as const) {
    let base = { all: 0, after: 0 };
    for (const view of CATCH_VIEWS) {
      const t = through(view, finger), o: Duel[] = [];
      for (const level of [0.2, 0.5, 0.9]) for (const cut of ["good", "start", "twice"] as const) o.push(...duel("B", level, "good", cut, N, "covered", undefined, t.each));
      t.done();
      const got = o.filter((d) => d.run), feet = got.filter((d) => d.run!.over !== "down"), sum = (f: (d: Duel) => number) => o.reduce((a, d) => a + f(d), 0), n = o.length / 100;
      const all = sum(pts) / n, aft = sum(after) / n;
      if (view === "behind") base = { all, after: aft };
      console.log(`${finger.padEnd(8)} ${view.padEnd(7)} caught ${Math.round((100 * got.length) / o.length)}% | touchdowns of those on their feet ${Math.round((100 * feet.filter(td).length) / Math.max(1, feet.length))}% | points a 100 balls ${Math.round(all)} (${Math.round((100 * all) / base.all - 100)}%), after the catch ${Math.round(aft)} (${Math.round((100 * aft) / Math.max(1, base.after) - 100)}%) | off his way while he runs: ${(((t.off.sum / Math.max(1, t.off.n)) * 180) / Math.PI).toFixed(1)} deg on average, ${Math.round((t.off.worst * 180) / Math.PI)} at worst`);
    }
  }
}
