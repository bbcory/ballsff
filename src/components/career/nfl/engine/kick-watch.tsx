/**
 * Career · Football, new look: a kick since his last down (punt, field goal, extra point, kickoff; his team's or theirs), seen from behind the kicker for a few seconds. Nothing is
 * decided here: the game has kicked already (lib/career/nfl/engine/kicks.ts), this only shows how it came out. One tap skips it.
 */
import { useEffect, useRef, useState } from "react";
import { haptic } from "@/lib/haptics";
import type { Kick } from "@/lib/career/nfl/engine/kicks";
import type { Lineup } from "@/lib/rebuild/depth";
import type { Kit } from "@/components/rebuild/gameday/draw";
import { kickUnit } from "@/components/rebuild/gameday/kick-unit";
import { isPaused } from "@/components/rebuild/gameday/sideways";
import { KICK_CAMS, kickCam, type CamKind } from "@/components/rebuild/gameday/kick-cam";
import type { KickSet } from "@/components/rebuild/gameday/kick-set";
import type { Stage } from "@/components/rebuild/gameday/stage3d";

/** Seconds: long enough to read what it is, the ball in the air, and a breath after. */
export const LOOK = 1.1, AFTER = 1;
export const AIR = { fg: 1.8, punt: 2.4, xp: 1.3, ko: 2.3 } as const;
/** The small ones are quick: seconds before it is kicked, and after it is over. */
export const look = (k: Kick) => (k.kind === "xp" ? 0.5 : k.kind === "ko" ? 0.7 : LOOK), after = (k: Kick) => (k.kind === "xp" ? 0.6 : k.kind === "ko" ? 0.8 : AFTER);
export const air = (k: Kick) => (k.onside ? 1.1 : AIR[k.kind]);
/** A punt brought back: yards a second, and how much of it is seen at most (seconds). */
const BACK = 7, SEEN = 1.5;
export const backFor = (k: Kick): number => (k.back && k.back > 0 ? Math.min(SEEN, k.back / BACK) : 0);
/** No field on this phone, or it never comes: gone after this long all the same. */
const MOST = 11;
/** A kick this far off (yards from the middle) is wide, for the picture only. */
const WIDE = 5.4;

const spot = (yl: number) => (yl === 50 ? "midfield" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);
/** What it is: "4th & 6 on own 36", or a kick on an earlier down because the clock is running out. */
export const why = (k: Kick) => (k.kind === "xp" ? "After the touchdown" : k.kind === "ko" ? "Kickoff" : k.togo ? `4th & ${k.togo} on ${spot(k.yl)}` : `${k.left} ${k.left === 1 ? "second" : "seconds"} left`);
export const what = (k: Kick) => (k.kind === "xp" ? (k.ours ? "Our extra point" : "Their extra point") : k.kind === "ko" ? (k.onside ? (k.ours ? "We try to get it back" : "Watch the short one") : k.ours ? "We kick off" : "They kick off") : k.kind === "fg" ? `${k.far}-yard field goal${k.forWhat ? ` to ${k.forWhat}` : ""}` : k.ours ? "We punt" : "They punt");

/** Where the ball comes down: over the bar, wide of it, short of it, or as far down the field as he punted it. */
export function landing(k: Kick): { x: number; y: number; peak: number; short: boolean } {
  const posts = 110 - k.yl;
  if (k.kind === "punt") return { x: 24, y: Math.min(k.far, posts - 11), peak: 17, short: false };
  if (k.kind === "ko") return { x: k.onside ? 26 : 22, y: k.far, peak: k.onside ? 2.2 : 20, short: false };
  if (k.kind === "xp") return { x: 20 + (k.good ? 0.5 : WIDE), y: posts + 6, peak: 6, short: false };
  const short = !k.good && k.far >= 55, way = k.left % 2 ? 1 : -1;
  return { x: 20 + (k.good ? way * 0.8 : short ? way * 2 : way * WIDE), y: short ? posts - 9 : posts + 6, peak: short ? 6 : 7.5, short };
}
const saidKo = (k: Kick, down: boolean) => (k.onside ? ((k.onside === "got") === k.ours ? "We get the ball" : "They get the ball") : k.touchback ? "Touchback, ball on the 35" : !down ? "Here he comes" : k.td ? "All the way back! Touchdown" : `Out to ${(k.to ?? 30) > 50 ? `the other ${100 - k.to!}` : k.to === 50 ? "midfield" : `the ${k.to}`}`);
/** How it came out. A punt that is brought back in two steps: how far it went, and once he is down how much of that he got back. */
export const said = (k: Kick, down = true) => (k.kind === "ko" ? saidKo(k, down) : k.kind === "xp" ? (k.good ? "It's good" : "No good") : k.kind === "punt" ? (k.touchback ? "Into the end zone" : k.back === null ? `${k.far} yards, fair catch` : !down ? `${k.far} yards` : k.back > 0 ? `${k.far} yards, ${k.back} back` : `${k.far} yards, no return`) : k.good ? "It's good" : landing(k).short ? "Short" : "Wide");

export function KickWatch({ kick, kit, who, onDone }: { kick: Kick; /** The kicking team in front. */ kit: Kit; who: { off: Lineup; def: Lineup }; onDone: () => void }) {
  const gl = useRef<HTMLCanvasElement | null>(null);
  const [call, setCall] = useState<"" | "there" | "over">("");
  const done = useRef(onDone);
  done.current = onDone;
  const gone = useRef(false);
  const go = () => {
    if (gone.current) return;
    gone.current = true;
    done.current();
  };
  useEffect(() => {
    const at = gl.current;
    if (!at) return;
    let cv: HTMLCanvasElement = at, dead = false, raf = 0, st: Stage | null = null, back: (() => void) | undefined;
    const { fake, ball, sim } = kickUnit(kick.kind === "xp" ? "fg" : kick.kind, kick.yl, who, !!kick.onside), ko = kick.kind === "ko", fg = kick.kind === "fg" || kick.kind === "xp", end = landing(kick), from = ko ? 0 : fg ? -7 : -13, dur = air(kick), runs = backFor(kick), wait = look(kick);
    const man = sim.byId.get("R") as { x: number; y: number; vx: number; vy: number; dir: number; pose: string } | undefined, stood = man ? [man.x, man.y] as const : null;
    // (New cameras, behind their switch: the cuts, and what stands around the kick.)
    const camKind: CamKind = kick.onside ? "onside" : ko ? "kickoff" : kick.kind === "xp" ? "xp" : kick.kind === "punt" ? "punt" : "fg";
    const shot = { kind: camKind, from, hang: dur, posts: 110 - kick.yl, seed: kick.q * 61 + kick.left };
    let set: KickSet | null = null, cut = -1;
    // (Time passes with or without a picture.)
    let t = 0, all = 0, prev = performance.now(), kicked = false, told = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000));
      prev = now;
      if (isPaused()) return;
      all += dt;
      if (st?.up || all > 5) t += dt;
      const k = Math.max(0, Math.min(1, (t - wait - 0.22) / dur));
      if (st && t >= wait && !kicked && (kicked = true)) st.play("K", "kick", 0.5);
      if (k > 0) {
        fake.phase = "air";
        ball.x = 20 + (end.x - 20) * k;
        ball.y = from + (end.y - from) * k;
        ball.z = 4 * end.peak * k * (1 - k) + (fg && !end.short ? 3 * k : 0);
        // (The ring on the grass where it comes down: far out of sight for a kick at the posts, nobody waits for it there.)
        ball.air = k < 1 ? { x0: 20, y0: from, x1: end.x, y1: fg ? 400 : end.y, t: k * dur, dur, peak: end.peak, to: "", kind: "lob" } : null;
      }
      // (Who gets it: under it as it comes down, and back with it as far as he got.)
      if (man && stood && k > 0 && !kick.touchback && !kick.onside) {
        const [x0, y0] = [man.x, man.y], late = Math.max(0, t - wait - 0.22 - dur), under = Math.min(1, k / 0.8);
        man.x = stood[0] + (end.x - stood[0]) * under;
        man.y = stood[1] + (end.y - stood[1]) * under - Math.min(late, runs) * BACK;
        if (dt > 0) (man.vx = (man.x - x0) / dt), (man.vy = (man.y - y0) / dt);
        man.dir = Math.PI;
        man.pose = k > 0.88 && !late ? "catch" : Math.hypot(man.vx, man.vy) > 0.5 ? "run" : "set";
        // (Nobody on a kickoff may move before it comes down; then they all go for him.)
        if (ko && late > 0 && late < runs) for (const e of (fake as unknown as { ents: { id: string; side: string; x: number; y: number; vx: number; vy: number; dir: number; pose: string }[] }).ents) {
          if (e.id === "R" || e.id === "K") continue;
          const [dx, dy] = [man.x - e.x, man.y - e.y], far = Math.hypot(dx, dy) || 1, v = e.side === "o" ? 6.5 : 3.5;
          (e.vx = (dx / far) * v), (e.vy = (dy / far) * v), (e.x += e.vx * dt), (e.y += e.vy * dt), (e.dir = Math.atan2(e.vx, e.vy)), (e.pose = "run");
        }
        if (late > 0) (ball.held = "R"), (ball.x = man.x), (ball.y = man.y), (ball.z = 1.1);
      }
      if (k > (fg ? 0.78 : 0.97) && !told && (told = 1)) setCall("there"), fg && st?.gladFor(kick.good ? "o" : "d"), fg && set?.say(kick.good ? "good" : "no");
      set?.tick(dt);
      if (told === 1 && t > wait + 0.22 + dur + runs && (told = 2)) setCall("over");
      if (st) {
        const pr = Math.min(2, devicePixelRatio || 1), posts = 110 - kick.yl;
        if (cv.width !== Math.round(cv.clientWidth * pr)) st.resize(cv.clientWidth, cv.clientHeight, pr);
        // (With the ball: a field goal to where the posts are big enough to see it go through, a punt to the man who gets it.)
        const y = k <= 0 ? (fg ? -10 : -15) : fg ? Math.min(-10 + Math.max(0, ball.y) * 0.7, Math.max(-10, posts - 30)) : -15 + (Math.max(0, end.y - 13) + 15) * Math.min(1, k * 1.15) ** 1.6;
        if (KICK_CAMS.on) {
          const c = kickCam(shot, t - wait - 0.22, ball, man && !kick.touchback && !kick.onside ? man : undefined, { w: cv.clientWidth, h: cv.clientHeight });
          st.aim(c.want, dt, t < 0.05 || c.cut !== cut);
          cut = c.cut;
        } else st.aim({ fx: fg ? 20 : 20 + (end.x - 20) * k * 0.6, fy: y, back: 11, height: fg ? 8 : 8 - 2.6 * k, ahead: fg ? 40 : 40 - 22 * k, flip: false, lift: 0, speed: k > 0 ? 7 : 3 }, dt, t < 0.05);
        st.frame(sim, kit, { clock: t, shake: 0, toGo: 0, side: "o" }, dt);
      }
      if (t > wait + 0.22 + dur + runs + after(kick) || all > MOST) go();
    };
    raf = requestAnimationFrame(loop);
    void import("@/components/rebuild/gameday/stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
      if (dead || !m.canStage()) return;
      const lent = m.borrowStage(cv);
      [st, cv, back] = [lent.stage, lent.canvas, lent.back];
      if (KICK_CAMS.on && (fg || ko))
        void import("@/components/rebuild/gameday/kick-set").then(({ kickSet }) => {
          if (dead || !st) return;
          set = kickSet(ko ? { kind: "tee", y: from, x: 20 } : { kind: "goal", y: shot.posts });
          st.put3d(set.group, 20, 0);
        });
    });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      // (The stadium is lent: nothing of this kick stays in it.)
      if (set) st?.take3d(set.group), set.dispose();
      st = null;
      back?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const name = (kick.kind === "punt" ? who.off.P : who.off.K)?.n;
  return (
    <button type="button" aria-label={`${kick.text}. Tap to skip`} className="absolute inset-0 z-30 block h-full w-full select-none bg-background" onPointerDown={() => (haptic("light"), go())}>
      <canvas ref={gl} className="absolute inset-0 block h-full w-full" />
      <span className="pointer-events-none absolute left-[calc(1rem+var(--side-l,0px))] top-[calc(.75rem+var(--safe-top,0px))] flex flex-col items-start gap-1.5">
        <span className="jp-chip">
          {why(kick)}
        </span>
        <span className="jump-slam jp-result bg-background/90 px-4 py-1.5 font-display text-[1.7rem] uppercase leading-none text-foreground">{call ? said(kick, call === "over") : what(kick)}</span>
        {name && !call && <span className="jp-chip">{name}</span>}
      </span>
      <span className="pointer-events-none absolute bottom-[calc(.75rem+var(--safe-bottom,0px))] right-4 rounded-md bg-background/80 px-2 py-1 text-[13px] text-muted-foreground">Tap to skip</span>
    </button>
  );
}
