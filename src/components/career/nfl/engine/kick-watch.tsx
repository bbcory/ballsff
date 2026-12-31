/**
 * Career · Football, new look: a kick since his last down (punt, field goal, extra point, kickoff; his team's or theirs), seen from behind the kicker for a few seconds. Nothing is
 * decided here: the game has kicked already (lib/career/nfl/engine/kicks.ts), this only shows how it came out. One tap skips it.
 */
import { useEffect, useRef, useState } from "react";
import { gameBuzz } from "@/lib/buzz";
import { holdBreath, hushKick, kickSounds } from "@/components/rebuild/gameday/audio/kicks";
import type { Kick } from "@/lib/career/nfl/engine/kicks";
import type { Lineup } from "@/lib/rebuild/depth";
import type { Kit } from "@/components/rebuild/gameday/draw";
import { kickUnit } from "@/components/rebuild/gameday/kick-unit";
import { standsStill } from "@/components/rebuild/gameday/sideways";
import { cue, planReturn, returnStep, SET, type Man, type ReturnKick, type Told } from "@/components/rebuild/gameday/kick-return";
import { breaksDown } from "@/components/rebuild/gameday/kick-cover";
import { KickTalk } from "@/components/rebuild/gameday/kick-talk";
import { FOOT_AT, HAS_IT, HOLDER_FACES, PICKED_AT, holderSpot, kickerSpot } from "@/components/rebuild/gameday/kick-team";
import { arcadeFootball } from "@/components/rebuild/athlete/football-set";
import { want } from "@/components/rebuild/athlete/packs";
import { KICK_CAMS, BLOCK_CUT, blockedCam, kickCam, type CamKind } from "@/components/rebuild/gameday/kick-cam";
import type { KickSet } from "@/components/rebuild/gameday/kick-set";
import type { Stage } from "@/components/rebuild/gameday/stage3d";

/** Seconds: long enough to read what it is, the ball in the air, and a breath after. */
export const LOOK = 1.1, AFTER = 1;
export const AIR = { fg: 1.8, punt: 2.4, xp: 1.3, ko: 2.3 } as const;
/** The small ones are quick: seconds before it is kicked, and after it is over. */
export const look = (k: Kick) => (k.kind === "xp" || k.kind === "ko" ? 1 : LOOK), after = (k: Kick) => (k.kind === "xp" ? 0.6 : k.kind === "ko" ? 0.8 : AFTER);
export const air = (k: Kick) => (k.onside ? 1.1 : AIR[k.kind]);
/** A kick brought back: yards a second, and how long that is seen (seconds). He goes down where the game says he did, so a longer one is run faster, and one no man could run in that time gets a little more of it. */
const BACK = 7, SEEN = 2.6, SPRINT = 10.4, LONGEST = 4.5;
export const paceFor = (k: Kick): number => Math.min(SPRINT, Math.max(BACK, (k.back ?? 0) / SEEN));
export const backFor = (k: Kick): number => (k.back && k.back > 0 ? Math.min(k.td ? SEEN : LONGEST, k.back / paceFor(k)) : 0);
/** A blocked one is over this long after the foot. */
export const BLOCKED = PICKED_AT + HAS_IT;
/** No field on this phone, or it never comes: gone after this long all the same. */
const MOST = 13;
/** A kick this far off (yards from the middle) is wide, for the picture only. */
const WIDE = 5.4;

const spot = (yl: number) => (yl === 50 ? "midfield" : yl < 50 ? `own ${yl}` : `opp ${100 - yl}`);
/** What it is: "4th & 6 on own 36", or a kick on an earlier down because the clock is running out. */
export const why = (k: Kick) => (k.kind === "xp" ? "After the touchdown" : k.kind === "ko" ? "Kickoff" : k.togo ? `4th & ${k.togo} on ${spot(k.yl)}` : `${k.left} ${k.left === 1 ? "second" : "seconds"} left`);
export const what = (k: Kick) => (k.kind === "xp" ? (k.ours ? "Our extra point" : "Their extra point") : k.kind === "ko" ? (k.onside ? (k.ours ? "We try to get it back" : "Watch the short one") : k.ours ? "We kick off" : "They kick off") : k.kind === "fg" ? `${k.ours ? "Our" : "Their"} ${k.far}-yard field goal${k.forWhat ? ` to ${k.forWhat}` : ""}` : k.ours ? "We punt" : "They punt");

/** Where the ball comes down: over the bar, wide of it, short of it, or as far down the field as he punted it. */
export function landing(k: Kick): { x: number; y: number; peak: number; short: boolean } {
  const posts = 110 - k.yl;
  if (k.kind === "punt") return { x: 24, y: Math.min(k.far, posts - 11), peak: 17, short: false };
  if (k.kind === "ko") return { x: k.onside ? 26 : 22, y: k.far, peak: k.onside ? 2.2 : 20, short: false };
  if (k.kind === "xp") return { x: 20 + (k.good ? 0.5 : WIDE), y: posts + 6, peak: 6, short: false };
  const short = !k.good && k.far >= 55, way = k.left % 2 ? 1 : -1;
  return { x: 20 + (k.good ? way * 0.8 : short ? way * 2 : way * WIDE), y: short ? posts - 9 : posts + 6, peak: short ? 6 : 7.5, short };
}
const saidKo = (k: Kick, down: boolean) => (k.onside ? ((k.onside === "got") === k.ours ? "We get the ball" : "They get the ball") : k.touchback ? `Touchback, ball on the ${k.to ?? 35}` : !down ? "Here he comes" : k.td ? "All the way back! Touchdown" : `Out to ${(k.to ?? 30) > 50 ? `the other ${100 - k.to!}` : k.to === 50 ? "midfield" : `the ${k.to}`}`);
/** How it came out. A punt that is brought back in two steps: how far it went, and once he is down how much of that he got back. */
export const said = (k: Kick, down = true) => (k.blocked ? "Blocked!" : k.kind === "ko" ? saidKo(k, down) : k.kind === "xp" ? (k.good ? "It's good" : "No good") : k.kind === "punt" ? (k.touchback ? "Into the end zone" : k.back === null ? `${k.far} yards, fair catch` : !down ? `${k.far} yards` : k.back > 0 ? `${k.far} yards, ${k.back} back` : `${k.far} yards, no return`) : k.good ? "It's good" : landing(k).short ? "Short" : "Wide");

export function KickWatch({ kick, kit, who, onDone }: { kick: Kick; /** The kicking team in front. */ kit: Kit; who: { off: Lineup; def: Lineup }; /** `tapped`: he skipped it. */ onDone: (tapped: boolean) => void }) {
  const gl = useRef<HTMLCanvasElement | null>(null);
  const [call, setCall] = useState<"" | "there" | "over">("");
  const done = useRef(onDone);
  done.current = onDone;
  const gone = useRef(false);
  const go = (tapped = false) => {
    if (gone.current) return;
    gone.current = true;
    done.current(tapped);
  };
  useEffect(() => {
    const at = gl.current;
    if (!at) return;
    let cv: HTMLCanvasElement = at, dead = false, raf = 0, st: Stage | null = null, back: (() => void) | undefined;
    const { fake, ball, sim } = kickUnit(kick.kind === "xp" ? "fg" : kick.kind, kick.yl, who, !!kick.onside), ko = kick.kind === "ko", fg = kick.kind === "fg" || kick.kind === "xp", end = landing(kick), from = ko ? 0 : fg ? -7 : -13, dur = air(kick), runs = backFor(kick), wait = look(kick);
    const man = sim.byId.get("R") as Man | undefined, men = (fake as unknown as { ents: Man[] }).ents;
    // (A punt or a kickoff has somebody back; a kick at the posts has nobody.)
    const plan = man && !fg ? planReturn(men) : null;
    const how: ReturnKick = { kind: ko ? "ko" : "punt", fair: !ko && !kick.touchback && kick.back === null, touchback: kick.touchback, td: !!kick.td };
    const toldHim: Told = {};
    void want("nfl-kicks");
    // (The run back as it is seen: he stands a beat with it first, and the tackle wants a moment more.)
    const shown = plan && !kick.touchback && runs ? SET + runs + (how.fair || how.td ? 0 : 0.4) : 0;
    const kk = ko ? (kick.onside ? "onside" : "kickoff") : (kick.kind as "fg" | "xp" | "punt");
    const foot = wait + 0.22, K = sim.byId.get("K"), H = sim.byId.get("H"), low = new Set<string>();
    let team = false, begun = false, down = false;
    // (New cameras, behind their switch: the cuts, and what stands around the kick.)
    const camKind: CamKind = kick.onside ? "onside" : ko ? "kickoff" : kick.kind === "xp" ? "xp" : kick.kind === "punt" ? "punt" : "fg";
    const shot = { kind: camKind, from, hang: dur, posts: 110 - kick.yl, seed: kick.q * 61 + kick.left };
    const cams = KICK_CAMS.on && arcadeFootball();
    let set: KickSet | null = null, cut = -1;
    // (Time passes with or without a picture.)
    let t = 0, all = 0, prev = performance.now(), kicked = false, told = 0, sung = false;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.max(0, Math.min(0.1, (now - prev) / 1000));
      prev = now;
      if (standsStill(!!st?.up)) return hushKick();
      all += dt;
      if (st?.up || all > 5) t += dt;
      const k = Math.max(0, Math.min(1, (t - wait - 0.22) / dur));
      // (The kicking side lines up and swings: the ball leaves with the foot.)
      if (st && !begun) {
        const tall = st.tallOf("K"), held = H ? st.tallOf("H") : 0;
        // (From the first picture on, as tall as most of them: put there later, he was seen stepping back and turning round.)
        if (K) [K.x, K.y] = kickerSpot(kk, [20, from], tall || 3);
        if (H) ([H.x, H.y] = holderSpot([20, from], held || 3)), (H.dir = HOLDER_FACES);
      }
      if (st && !begun && t >= foot - FOOT_AT) {
        begun = true;
        if (kick.forWhat) holdBreath();
        team = st.kickTeam(kk, undefined, 117 - kick.yl);
        if (team && kick.blocked) st.kickBlocked(kick.blocked.by);
        if (team && !ko) {
          fake.phase = "live";
          for (const e of men) if (/^OL|^DL/.test(e.id)) e.pose = e.side === "o" ? "block" : "rush";
        }
      }
      if (team) Object.assign(fake, { t: t - foot + FOOT_AT });
      else if (st && t >= wait && !kicked && (kicked = true)) st.play("K", "kick", 0.5);
      // (Heard as the ball leaves the foot. "there" above comes at the same part of the way as the net and the crowd.)
      if (k > 0 && !sung) (sung = true), kickSounds({ hang: dur * (fg ? 0.78 : 1), ...(kick.blocked ? { end: "blocked" as const } : fg ? { end: kick.good ? ("good" as const) : ("miss" as const) } : {}), home: kick.ours });
      // (Blocked: it never gets away. The stage has the ball to the end, nobody is under it, and it is over soon.)
      if (kick.blocked && k > 0) {
        if (!told && t > foot + BLOCK_CUT) (told = 1), setCall("over"), st?.gladFor("d"), team && st?.kickDone(false, kick.kind === "fg");
      } else if (k > 0) {
        fake.phase = "air";
        ball.x = 20 + (end.x - 20) * k;
        ball.y = from + (end.y - from) * k;
        // (With a man under it, it comes down to his hands and not to his feet.)
        ball.z = 4 * end.peak * k * (1 - k) + (fg && !end.short ? 3 * k : 0) + (plan && !kick.touchback && !kick.onside ? 2.1 * k : 0);
        // (The ring on the grass where it comes down: far out of sight for a kick at the posts, nobody waits for it there.)
        ball.air = k < 1 ? { x0: 20, y0: from, x1: end.x, y1: fg ? 400 : end.y, t: k * dur, dur, peak: end.peak, to: "", kind: "lob" } : null;
      }
      // (The receiving side: the man back, the cover in its lanes and his blockers. kick-return.ts moves them.)
      if (plan && t >= foot - 1 && !kick.onside && !kick.blocked) {
        const late = Math.max(0, t - wait - 0.22 - dur), gone = t - wait - 0.22;
        if (!down) returnStep(men, plan, how, end, { k, late, gone, air: dur, dt, runs, pace: paceFor(kick) });
        if (st) for (const id of breaksDown(men, low, late > 0 && !how.fair && !how.touchback)) st.returnMove(id, "tkReady", 0.7);
        if (st && !down && plan.last.length && late >= runs + SET) {
          down = true;
          st.kickTackle(plan.last[0]!, plan.last[1]);
          for (const m of men) (m.vx = 0), (m.vy = 0), m.pose === "run" && (m.pose = "set");
        }
        // (What he does with his body: looks up, waves, takes it in or stays away, and cuts.)
        const now2 = st && man && !down ? cue(toldHim, how, plan, { left: (1 - k) * dur, k, late, gone, fast: Math.hypot(man.vx, man.vy) }) : null;
        if (now2) st!.returnMove("R", now2.move, now2.secs);
        if (kick.touchback) {
          // (Left alone, it hops on into the end zone.)
          const on = Math.min(1, late / 0.8);
          if (late > 0) (ball.y = end.y + 4 * on * (2 - on)), (ball.z = 1.2 * Math.abs(Math.sin(on * Math.PI * 2)) * (1 - on) + 0.2);
        } else if (late > 0 && man) (ball.held = "R"), (ball.x = man.x), (ball.y = man.y), (ball.z = 1.1);
      }
      if (!kick.blocked && k > (fg ? 0.78 : 0.97) && !told && (told = 1)) setCall("there"), fg && st?.gladFor(kick.good ? "o" : "d"), fg && set?.say(kick.good ? "good" : "no"), fg && team && st?.kickDone(kick.good, kick.kind === "fg");
      set?.tick(dt);
      if (!kick.blocked && told === 1 && t > foot + dur + shown && (told = 2)) setCall("over");
      if (st) {
        const pr = Math.min(2, devicePixelRatio || 1), posts = 110 - kick.yl;
        if (cv.width !== Math.round(cv.clientWidth * pr)) st.resize(cv.clientWidth, cv.clientHeight, pr);
        // (With the ball: a field goal to where the posts are big enough to see it go through, a punt to the man who gets it.)
        // (Once he has run with it the picture goes with him: a long run back ended off the side of it.)
        const run = !kick.blocked && plan && man && !how.fair && !kick.touchback && t > foot + dur + SET ? man : null;
        const y = run ? run.y - 13 : k <= 0 || kick.blocked ? (fg ? -10 : -15) : fg ? Math.min(-10 + Math.max(0, ball.y) * 0.7, Math.max(-10, posts - 30)) : -15 + (Math.max(0, end.y - 13) + 15) * Math.min(1, k * 1.15) ** 1.6;
        if (cams) {
          const c = (kick.blocked && team ? blockedCam(shot, t - wait - 0.22, st.ballSeen, { w: cv.clientWidth, h: cv.clientHeight }) : kickCam(shot, kick.blocked ? -1 : t - wait - 0.22, ball, man && !kick.touchback && !kick.onside ? man : undefined, { w: cv.clientWidth, h: cv.clientHeight }));
          st.aim(c.want, dt, k <= 0 || c.cut !== cut);
          cut = c.cut;
        } else st.aim({ fx: fg ? 20 : run ? 20 + (run.x - 20) * 0.85 : 20 + (end.x - 20) * k * 0.6, fy: y, back: 11, height: fg ? 8 : 8 - 2.6 * k, ahead: fg ? 40 : 40 - 22 * k, flip: false, lift: 0, speed: k > 0 ? 7 : 3 }, dt, t < 0.05);
        st.frame(sim, kit, { clock: t, shake: 0, toGo: 0, side: "o", kickBall: kick.blocked && team && t > foot + BLOCK_CUT ? 1 : 0 }, dt);
      }
      if (t > (kick.blocked ? foot + BLOCKED : foot + dur + shown + after(kick)) || all > MOST) go();
    };
    raf = requestAnimationFrame(loop);
    void import("@/components/rebuild/gameday/stage3d").then((m) => m.stageReady().then(() => m)).then((m) => {
      if (dead || !m.canStage()) return;
      const lent = m.borrowStage(cv);
      [st, cv, back] = [lent.stage, lent.canvas, lent.back];
      // (The last touchdown may still be on the signs: right for the extra point after our own, wrong for every other kick.)
      if (!(kick.kind === "xp" && kick.ours)) st.quiet();
      if (cams && (fg || ko))
        void import("@/components/rebuild/gameday/kick-set").then(({ kickSet }) => {
          if (dead || !st) return;
          set = kickSet(ko ? { kind: "tee", y: from, x: 20 } : { kind: "goal", y: shot.posts });
          st.put3d(set.group, 20, 0);
        });
    });
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      hushKick();
      // (The stadium is lent: nothing of this kick stays in it.)
      if (set) st?.take3d(set.group), set.dispose();
      st = null;
      back?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const name = (kick.kind === "punt" ? who.off.P : who.off.K)?.n;
  return (
    <button type="button" aria-label={`${kick.text}. Tap to skip`} className="absolute inset-0 z-30 block h-full w-full select-none bg-background" onPointerDown={() => (gameBuzz("football", "light"), go())}>
      <canvas ref={gl} className="absolute inset-0 block h-full w-full" />
      <span className="pointer-events-none absolute left-[calc(1rem+var(--side-l,0px))] top-[calc(.75rem+var(--safe-top,0px))] flex flex-col items-start gap-1.5">
        <span className="jp-chip">
          {why(kick)}
        </span>
        <span className="jump-slam jp-result bg-background/90 px-4 py-1.5 font-display text-[1.7rem] uppercase leading-none text-foreground">{call ? said(kick, call === "over") : what(kick)}</span>
        {name && !call && <span className="jp-chip">{name}</span>}
        {kick.blocked && call && <span className="jp-chip">{kick.blocked.line}</span>}
        {call === "over" && <KickTalk kick={kick} />}
      </span>
      <span className="pointer-events-none absolute bottom-[calc(.75rem+var(--safe-bottom,0px))] right-4 rounded-md bg-background/80 px-2 py-1 text-[13px] text-muted-foreground">Tap to skip</span>
    </button>
  );
}
