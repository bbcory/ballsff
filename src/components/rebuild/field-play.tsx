/**
 * Rebuild — the mini field: each play drawn from above in about a second.
 * Offense always moves left to right. Dots are players (filled = offense,
 * ringed = defense), the small white dot is the ball. It's a picture of what
 * the play log says happened, not a second simulation.
 */
import { useEffect, useRef, useState } from "react";
import type { PlayLog } from "@/lib/rebuild/sim";
import type { Team } from "@/lib/rebuild/types";

const W = 120;
const H = 50;
const SPAN = 36; // yards across the view
const PX = W / SPAN;

type Pt = [number, number]; // [yards from line of scrimmage, 0..1 across]

interface Look {
  o: Pt[]; // 11 offense: 5 OL, QB, RB, WR1, WR2, slot/TE2, TE
  d: Pt[]; // 11 defense: 4 DL, 2 LB, 2 CB, nickel, 2 S
}

function formationDots(f: PlayLog["f"]): Pt[] {
  const ol: Pt[] = [0.42, 0.46, 0.5, 0.54, 0.58].map((y) => [-0.6, y]);
  const qbBack = f === "uc" || f === "heavy" ? -1.2 : -4.5;
  const qb: Pt = [qbBack, 0.5];
  const rb: Pt = f === "empty" ? [-0.8, 0.2] : f === "gun" ? [-4.5, 0.6] : [-7, 0.5];
  const wr1: Pt = [-0.6, 0.06];
  const wr2: Pt = [-0.6, 0.94];
  const slot: Pt = f === "heavy" ? [-0.6, 0.36] : [-1.4, 0.8];
  const te: Pt = [-0.6, 0.65];
  return [...ol, qb, rb, wr1, wr2, slot, te];
}

function defenseDots(dc: string | undefined): Pt[] {
  const blitz = dc?.includes("Blitz");
  const box = dc?.includes("Stacked");
  const deep = dc?.startsWith("Deep");
  const dl: Pt[] = [0.4, 0.47, 0.53, 0.6].map((y) => [0.9, y]);
  const lb: Pt[] = blitz ? [[2, 0.4], [2, 0.6]] : [[4.5, 0.38], [4.5, 0.62]];
  const cb: Pt[] = deep ? [[8, 0.07], [8, 0.93]] : [[5.5, 0.07], [5.5, 0.93]];
  const nickel: Pt = box ? [3, 0.7] : [5, 0.8];
  const s: Pt[] = box ? [[6, 0.3], [12, 0.6]] : deep ? [[17, 0.3], [17, 0.7]] : [[12, 0.3], [12, 0.7]];
  return [...dl, ...lb, ...cb, nickel, ...s];
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.max(0, Math.min(1, t));
const ease = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));
const seg = (t: number, a: number, b: number) => ease((t - a) / (b - a));

/** Where every dot (and the ball) is at time t (0–1) of the play. */
function frame(p: PlayLog, t: number): { o: Pt[]; d: Pt[]; ball: Pt | null; ballZ: number; carrier: number } {
  const o = formationDots(p.f).map((x) => [...x] as Pt);
  const d = defenseDots(p.dc).map((x) => [...x] as Pt);
  const lane = 0.5 + (p.ln ?? 0) * 0.38;
  const k = p.k;
  const gain = p.y ?? 0;
  const pass = k === "pass" || k === "inc" || k === "int" || k === "sack" || k === "scr";
  const qbRun = k === "run" && p.ln === 0.3;
  // Which dot carries / is thrown to.
  let carrier = 6; // RB
  if (pass) carrier = (p.ln ?? 0) <= -0.9 ? 7 : (p.ln ?? 0) >= 0.9 ? 8 : (p.ln ?? 0) > 0.45 ? 9 : (p.ln ?? 0) > 0.1 ? 10 : 6;
  if (qbRun || k === "kneel") carrier = 5;
  let ball: Pt | null = [o[5]![0], o[5]![1]];
  let ballZ = 0;
  const go = seg(t, 0.12, 1);
  // Everyone surges a little after the snap.
  for (let i = 0; i < 5; i++) o[i]![0] += 0.8 * go;
  for (let i = 0; i < 4; i++) d[i]![0] -= 0.6 * go;
  if (k === "run" || k === "kneel") {
    const c = o[carrier]!;
    const [sx, sy] = c;
    const end = Math.max(-3, gain);
    const tt = seg(t, 0.15, 0.9);
    if (tt < 0.25) {
      c[0] = lerp(sx, 0, tt * 4);
      c[1] = lerp(sy, lane, tt * 4);
    } else {
      c[0] = lerp(0, end, (tt - 0.25) / 0.75);
      c[1] = lane;
    }
    ball = [c[0], c[1]];
    // Linebackers and safeties close on the ball.
    for (const i of [4, 5, 9, 10, 8]) d[i] = [lerp(d[i]![0], c[0] + 0.8, tt * 0.9), lerp(d[i]![1], c[1], tt * 0.9)];
  } else if (k === "sack") {
    const tt = seg(t, 0.12, 0.6);
    o[5]![0] = lerp(o[5]![0], o[5]![0] - 2, tt);
    d[0] = [lerp(d[0]![0], o[5]![0] + 0.4, tt), lerp(d[0]![1], 0.5, tt)];
    ball = [o[5]![0], o[5]![1]];
  } else if (pass) {
    const qb = o[5]!;
    const drop = seg(t, 0.12, 0.35);
    qb[0] = lerp(qb[0], qb[0] - (p.f === "uc" || p.f === "heavy" ? 5 : 2), drop);
    const tg = o[carrier]!;
    const air = p.a ?? (k === "int" ? 14 : k === "inc" ? 10 : Math.max(2, gain * 0.6));
    const route = seg(t, 0.12, 0.6);
    const catchAt: Pt = [air, lane];
    tg[0] = lerp(tg[0], catchAt[0], route);
    tg[1] = lerp(tg[1], catchAt[1], route);
    // Coverage follows the target.
    const cov = carrier === 7 ? 6 : carrier === 8 ? 7 : 8;
    d[cov] = [lerp(d[cov]![0], catchAt[0] + 1, route), lerp(d[cov]![1], catchAt[1], route)];
    const flight = seg(t, 0.42, 0.62);
    if (t < 0.42) ball = [qb[0], qb[1]];
    else if (t <= 0.62) {
      ball = [lerp(qb[0], catchAt[0], flight), lerp(qb[1], catchAt[1], flight)];
      ballZ = Math.sin(flight * Math.PI) * (air > 18 ? 9 : 4);
    } else if (k === "pass" || k === "scr") {
      const run = seg(t, 0.62, 0.95);
      tg[0] = lerp(catchAt[0], gain, run);
      ball = [tg[0], tg[1]];
      d[cov] = [lerp(d[cov]![0], tg[0] + 0.7, run), lerp(d[cov]![1], tg[1], run)];
    } else if (k === "int") {
      const run = seg(t, 0.62, 0.95);
      d[cov] = [lerp(catchAt[0], catchAt[0] - 6, run), catchAt[1]];
      ball = [d[cov]![0], d[cov]![1]];
    } else {
      ball = t < 0.8 ? [catchAt[0] + 1, catchAt[1] + 0.03] : null;
    }
  } else {
    ball = null;
  }
  return { o, d, ball, ballZ, carrier };
}

export function FieldPlay({ play, offTeam, defTeam, name, ms = 1400, className = "" }: { play: PlayLog | undefined; offTeam: Team | undefined; defTeam: Team | undefined; name?: (id: string) => string; ms?: number; className?: string }) {
  const [t, setT] = useState(1);
  const raf = useRef(0);
  const key = play ? `${play.q}-${play.t}-${play.txt}` : "";
  useEffect(() => {
    if (!play) return;
    const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setT(1);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const v = Math.min(1, (now - start) / ms);
      setT(v);
      if (v < 1) raf.current = requestAnimationFrame(step);
    };
    setT(0);
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ms]);
  if (!play) return null;
  const special = ["punt", "fg", "fgx", "ko", "xp", "xpx", "two", "twox", "pen", "end", "safety", "turnover"].includes(play.k);
  const los = special ? play.yl : play.yl - (play.y ?? 0);
  const fr = frame(play, t);
  // The view follows a long run or catch.
  const base = Math.max(-10, Math.min(74, los - 9));
  const ballAt = los + (fr.ball?.[0] ?? 0);
  const left = Math.min(74, Math.max(base, ballAt - SPAN + 6));
  const X = (yardsFromLos: number) => (los + yardsFromLos - left) * PX;
  const Y = (f: number) => 3 + f * (H - 6);
  const oc = offTeam?.c ?? "#3b82f6";
  const dc = defTeam?.c ?? "#ef4444";
  const lines: number[] = [];
  for (let yd = Math.ceil(left / 5) * 5; yd <= left + SPAN; yd += 5) lines.push(yd);
  const firstDown = play.dn > 0 && !special ? los + play.tg : null;
  // On the field: just the headline. The full line is printed under the field.
  const full = special ? play.txt.replace(/^[A-Z]\.\w+ /, "") : null;
  const label = full ? (full.split(/[:,]/)[0] as string).trim() : null;
  const carrierName = play.w && name ? name(play.w) : "";
  return (
    <div className={`overflow-hidden border border-border bg-success/20 ${className}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full">
        {/* end zones */}
        {left < 0 && <rect x={0} y={0} width={(0 - left) * PX} height={H} fill={oc} opacity={0.35} />}
        {left + SPAN > 100 && <rect x={(100 - left) * PX} y={0} width={(left + SPAN - 100) * PX} height={H} fill={dc} opacity={0.35} />}
        {lines.map((yd) => (
          <g key={yd}>
            <line x1={(yd - left) * PX} x2={(yd - left) * PX} y1={0} y2={H} className="stroke-foreground/25" strokeWidth={yd % 10 === 0 ? 0.35 : 0.18} />
            {yd % 10 === 0 && yd > 0 && yd < 100 && (
              <text x={(yd - left) * PX} y={H - 1.5} textAnchor="middle" fontSize={3} className="fill-foreground/40">
                {yd <= 50 ? yd : 100 - yd}
              </text>
            )}
          </g>
        ))}
        {!special && <line x1={X(0)} x2={X(0)} y1={0} y2={H} className="stroke-primary" strokeWidth={0.5} />}
        {firstDown != null && firstDown < 100 && <line x1={(firstDown - left) * PX} x2={(firstDown - left) * PX} y1={0} y2={H} className="stroke-warning" strokeWidth={0.5} />}
        {!special && (
          <>
            {fr.d.map(([x, y], i) => (
              <circle key={`d${i}`} cx={X(x)} cy={Y(y)} r={1.5} fill="none" stroke={dc} strokeWidth={0.7} />
            ))}
            {fr.o.map(([x, y], i) => (
              <circle key={`o${i}`} cx={X(x)} cy={Y(y)} r={i === fr.carrier ? 1.9 : 1.5} fill={oc} className={i === fr.carrier ? "stroke-foreground" : ""} strokeWidth={i === fr.carrier ? 0.5 : 0} />
            ))}
            {fr.ball && <ellipse cx={X(fr.ball[0])} cy={Y(fr.ball[1]) - fr.ballZ} rx={0.9 + fr.ballZ * 0.05} ry={0.6 + fr.ballZ * 0.04} className="fill-foreground" />}
            {t >= 0.95 && carrierName && (
              <text x={Math.min(W - 2, Math.max(2, X(fr.o[fr.carrier]![0])))} y={Math.max(5, Y(fr.o[fr.carrier]![1]) - 3)} textAnchor="middle" fontSize={3.2} className="fill-foreground font-semibold">
                {carrierName}
              </text>
            )}
          </>
        )}
        {label && (
          <text x={W / 2} y={H / 2 + 1.5} textAnchor="middle" fontSize={4} className="fill-foreground font-semibold">
            {label.length > 40 ? `${label.slice(0, 38)}…` : label}
          </text>
        )}
      </svg>
    </div>
  );
}
