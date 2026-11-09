import { useState } from "react";
import { RotateCcw } from "lucide-react";

import type { GuideVisual } from "@/lib/sport-guides";

/**
 * Drawings and tap-through demos for the sport guides. Plain SVG in theme
 * colours (theme fill and stroke tokens), so they follow light/dark mode and cost no images.
 */

const line = "stroke-foreground/50";
const soft = "fill-surface-2";
const turf = "fill-success/15";
const mark = "fill-primary";
const label = "fill-muted-foreground text-[9px] font-semibold";

function Frame({ children, caption }: { children: React.ReactNode; caption?: string }) {
  return (
    <figure className="my-3 overflow-hidden rounded-xl border border-border bg-card p-2">
      {children}
      {caption && <figcaption className="px-1 pt-1.5 text-[11px] leading-snug text-muted-foreground">{caption}</figcaption>}
    </figure>
  );
}

function Btn({ children, onClick, tone = "default" }: { children: React.ReactNode; onClick: () => void; tone?: "default" | "good" | "bad" }) {
  const cls = tone === "good" ? "bg-success/15 text-success" : tone === "bad" ? "bg-destructive/10 text-destructive" : "bg-surface-2";
  return (
    <button type="button" onClick={onClick} className={`h-9 rounded-lg px-3 text-[12px] font-semibold active:opacity-70 ${cls}`}>
      {children}
    </button>
  );
}

/* ------------------------------------------------------------------ football */

function FootballField() {
  const yards = [10, 20, 30, 40, 50, 40, 30, 20, 10];
  return (
    <Frame caption="100 yards between the goal lines, 10-yard end zones at each end. Numbers count up to the 50 from both sides.">
      <svg viewBox="0 0 360 150" className="w-full" role="img" aria-label="Football field">
        <rect x="0" y="10" width="360" height="120" rx="6" className={turf} />
        <rect x="0" y="10" width="30" height="120" className="fill-primary/25" />
        <rect x="330" y="10" width="30" height="120" className="fill-destructive/20" />
        {Array.from({ length: 11 }, (_, i) => 30 + i * 30).map((x) => (
          <line key={x} x1={x} y1="10" x2={x} y2="130" className={line} strokeWidth={x === 180 ? 1.6 : 0.8} />
        ))}
        {yards.map((y, i) => (
          <text key={i} x={60 + i * 30} y="76" textAnchor="middle" className="fill-foreground/60 text-[11px] font-bold">{y}</text>
        ))}
        {Array.from({ length: 50 }, (_, i) => 30 + i * 6).map((x) => (
          <g key={x}>
            <line x1={x} y1="54" x2={x} y2="58" className={line} strokeWidth="0.6" />
            <line x1={x} y1="92" x2={x} y2="96" className={line} strokeWidth="0.6" />
          </g>
        ))}
        <text x="15" y="74" textAnchor="middle" transform="rotate(-90 15 74)" className="fill-foreground text-[9px] font-bold">END ZONE</text>
        <text x="345" y="74" textAnchor="middle" transform="rotate(90 345 74)" className="fill-foreground text-[9px] font-bold">END ZONE</text>
        <text x="180" y="146" textAnchor="middle" className={label}>midfield (the 50)</text>
      </svg>
    </Frame>
  );
}

/** Tap a play, watch the down and distance change. */
function FootballDowns() {
  const [s, setS] = useState({ down: 1, togo: 10, spot: 25, msg: "1st & 10 at your own 25. Pick a play." });
  const reset = () => setS({ down: 1, togo: 10, spot: 25, msg: "1st & 10 at your own 25. Pick a play." });
  const play = (gain: number, what: string) =>
    setS((p) => {
      if (p.msg.startsWith("Turnover") || p.msg.startsWith("Touchdown")) return p;
      const spot = Math.min(100, Math.max(1, p.spot + gain));
      if (spot >= 100) return { ...p, spot: 100, msg: "Touchdown! 6 points. Now kick for 1 or go for 2." };
      const togo = p.togo - gain;
      if (togo <= 0) {
        const next = Math.min(10, 100 - spot);
        return { down: 1, togo: next, spot, msg: `${what} — that's a first down! Fresh set of four tries.` };
      }
      if (p.down === 4) return { ...p, spot, msg: "Turnover on downs. They didn't make it on 4th, so the other team takes over right here." };
      return { down: p.down + 1, togo, spot, msg: `${what}. Now ${ord(p.down + 1)} & ${togo}.` };
    });
  const pos = 30 + (s.spot / 100) * 300;
  const goal = 30 + (Math.min(100, s.spot + s.togo) / 100) * 300;
  const where = s.spot === 50 ? "the 50" : s.spot < 50 ? `your ${s.spot}` : `their ${100 - s.spot}`;
  return (
    <Frame caption="Try it: you get four plays to gain 10 yards. The yellow line is the first-down marker.">
      <svg viewBox="0 0 360 70" className="w-full" role="img" aria-label="Down and distance demo">
        <rect x="0" y="10" width="360" height="50" rx="6" className={turf} />
        <rect x="330" y="10" width="30" height="50" className="fill-destructive/20" />
        {Array.from({ length: 11 }, (_, i) => 30 + i * 30).map((x) => (
          <line key={x} x1={x} y1="10" x2={x} y2="60" className={line} strokeWidth="0.7" />
        ))}
        <line x1={pos} y1="8" x2={pos} y2="62" className="stroke-primary" strokeWidth="2.5" />
        {s.spot < 100 && <line x1={goal} y1="8" x2={goal} y2="62" className="stroke-warning" strokeWidth="2.5" />}
        <ellipse cx={pos} cy="35" rx="7" ry="4.5" className="fill-warning/80 stroke-foreground/60" />
      </svg>
      <div className="mt-2 flex items-baseline justify-between px-1">
        <span className="font-display text-xl">{s.spot >= 100 ? "TOUCHDOWN" : `${ord(s.down)} & ${s.togo >= 100 - s.spot ? "Goal" : s.togo}`}</span>
        <span className="text-[11px] text-muted-foreground">Ball on {where}</span>
      </div>
      <p className="px-1 text-[12px]">{s.msg}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Btn onClick={() => play(3, "Run for 3 yards")}>Run (+3)</Btn>
        <Btn tone="good" onClick={() => play(12, "Pass for 12 yards")}>Pass (+12)</Btn>
        <Btn tone="bad" onClick={() => play(0, "Incomplete pass")}>Incomplete</Btn>
        <Btn tone="bad" onClick={() => play(-7, "Sacked for a 7-yard loss")}>Sack (−7)</Btn>
        <button type="button" onClick={reset} aria-label="Start over" className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-2"><RotateCcw className="h-4 w-4" /></button>
      </div>
    </Frame>
  );
}

function FootballScoring() {
  const rows: [string, number, string][] = [
    ["Touchdown", 6, "Ball into the end zone"],
    ["Extra point", 1, "Kick after a TD"],
    ["Two-point try", 2, "One play from the 2 after a TD"],
    ["Field goal", 3, "Kick through the uprights"],
    ["Safety", 2, "Defense tackles the runner in his own end zone"],
  ];
  return (
    <Frame caption="A touchdown plus the extra point is 7 — that's why you hear '7-point game' so often.">
      <ul className="space-y-1.5">
        {rows.map(([n, p, d]) => (
          <li key={n} className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/15 font-display text-lg text-primary">{p}</span>
            <span className="min-w-0"><b className="text-[13px]">{n}</b><span className="block text-[11px] text-muted-foreground">{d}</span></span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/* ------------------------------------------------------------------ basketball */

function BasketballCourt() {
  return (
    <Frame caption="Half court. Behind the arc is 3 points, inside is 2. The paint is the shaded box under the rim.">
      <svg viewBox="0 0 300 200" className="w-full" role="img" aria-label="Basketball half court">
        <rect x="5" y="5" width="290" height="190" rx="6" className="fill-warning/10 stroke-foreground/40" strokeWidth="1.2" />
        <path d="M 30 5 L 30 60 A 125 125 0 0 0 270 60 L 270 5" className="fill-primary/10 stroke-primary" strokeWidth="1.6" />
        <rect x="110" y="5" width="80" height="110" className="fill-destructive/15 stroke-foreground/40" strokeWidth="1" />
        <circle cx="150" cy="115" r="30" className="fill-none stroke-foreground/40" strokeWidth="1" strokeDasharray="4 3" />
        <line x1="130" y1="22" x2="170" y2="22" className="stroke-foreground" strokeWidth="2" />
        <circle cx="150" cy="30" r="7" className="fill-none stroke-warning" strokeWidth="2.2" />
        <text x="150" y="80" textAnchor="middle" className={label}>THE PAINT</text>
        <text x="150" y="128" textAnchor="middle" className={label}>free-throw line · 15 ft</text>
        <text x="150" y="168" textAnchor="middle" className="fill-primary text-[11px] font-bold">3 POINTS out here</text>
        <text x="58" y="100" textAnchor="middle" className="fill-foreground/70 text-[10px] font-bold">2</text>
        <text x="242" y="100" textAnchor="middle" className="fill-foreground/70 text-[10px] font-bold">2</text>
        <text x="20" y="40" textAnchor="middle" className={label}>corner</text>
      </svg>
    </Frame>
  );
}

function BasketballFouls() {
  const [fouls, setFouls] = useState(0);
  const bonus = fouls >= 5;
  return (
    <Frame caption="NBA and WNBA: from a team's 5th foul in a quarter, every foul sends the other team to the line for two. College men count per half (7 = one-and-one, 10 = two shots).">
      <div className="flex items-center gap-1.5">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={`h-6 flex-1 rounded ${i < fouls ? (i >= 4 ? "bg-destructive" : "bg-warning") : "bg-surface-2"}`} />
        ))}
      </div>
      <p className="mt-2 text-[12px]">
        Team fouls this quarter: <b>{fouls}</b> — {bonus ? <span className="font-bold text-destructive">in the bonus: two free throws on every foul</span> : `${5 - fouls} more until the bonus`}
      </p>
      <div className="mt-2 flex gap-1.5">
        <Btn tone="bad" onClick={() => setFouls((f) => Math.min(6, f + 1))}>Commit a foul</Btn>
        <Btn onClick={() => setFouls(0)}>New quarter</Btn>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ baseball */

function BaseballDiamond() {
  return (
    <Frame caption="Four bases, 90 feet apart. Touch all four, ending at home plate, to score a run.">
      <svg viewBox="0 0 300 220" className="w-full" role="img" aria-label="Baseball diamond">
        <path d="M 150 210 L 10 70 A 200 200 0 0 1 290 70 Z" className={turf} />
        <path d="M 150 200 L 85 135 L 150 70 L 215 135 Z" className="fill-warning/20 stroke-foreground/40" strokeWidth="1" />
        <circle cx="150" cy="140" r="8" className="fill-warning/40" />
        {[[150, 200, "HOME"], [215, 135, "1ST"], [150, 70, "2ND"], [85, 135, "3RD"]].map(([x, y, t]) => (
          <g key={String(t)}>
            <rect x={Number(x) - 5} y={Number(y) - 5} width="10" height="10" transform={`rotate(45 ${x} ${y})`} className="fill-background stroke-foreground" strokeWidth="1.2" />
            <text x={Number(x) + (t === "1ST" ? 22 : t === "3RD" ? -22 : 0)} y={Number(y) + (t === "HOME" ? 16 : t === "2ND" ? -10 : 4)} textAnchor="middle" className="fill-foreground text-[9px] font-bold">{t}</text>
          </g>
        ))}
        <text x="150" y="144" textAnchor="middle" className={label}>mound</text>
        <text x="150" y="30" textAnchor="middle" className={label}>outfield — over the wall is a home run</text>
        <path d="M 150 200 L 228 120" className="stroke-primary" strokeWidth="1.5" strokeDasharray="4 3" fill="none" />
      </svg>
    </Frame>
  );
}

/** Tap ball / strike / foul and watch the count. */
function BaseballCount() {
  const [c, setC] = useState({ b: 0, s: 0, msg: "New batter. 0-0." });
  const reset = () => setC({ b: 0, s: 0, msg: "New batter. 0-0." });
  const done = c.msg.startsWith("Walk") || c.msg.startsWith("Strike three");
  const ball = () => setC((p) => (done ? p : p.b === 3 ? { b: 4, s: p.s, msg: "Walk — ball four. The batter goes to first base." } : { ...p, b: p.b + 1, msg: `Ball. The count is ${p.b + 1}-${p.s}.` }));
  const strike = () => setC((p) => (done ? p : p.s === 2 ? { b: p.b, s: 3, msg: "Strike three — he's out." } : { ...p, s: p.s + 1, msg: `Strike. The count is ${p.b}-${p.s + 1}.` }));
  const foul = () => setC((p) => (done ? p : p.s === 2 ? { ...p, msg: `Foul ball with two strikes — still ${p.b}-2. A foul can't be strike three.` } : { ...p, s: p.s + 1, msg: `Foul ball counts as a strike: ${p.b}-${p.s + 1}.` }));
  return (
    <Frame caption="The count is always balls first. 3-2 is a full count.">
      <div className="flex items-center justify-center gap-5 py-1">
        <Dots n={4} on={c.b} cls="bg-success" label="B" />
        <Dots n={3} on={c.s} cls="bg-destructive" label="S" />
      </div>
      <p className="mt-1 text-center font-display text-2xl">{Math.min(c.b, 3)}-{Math.min(c.s, 2)}</p>
      <p className="px-1 text-center text-[12px]">{c.msg}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-1.5">
        <Btn tone="good" onClick={ball}>Ball</Btn>
        <Btn tone="bad" onClick={strike}>Strike</Btn>
        <Btn onClick={foul}>Foul</Btn>
        <button type="button" onClick={reset} aria-label="New batter" className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-2"><RotateCcw className="h-4 w-4" /></button>
      </div>
    </Frame>
  );
}

function Dots({ n, on, cls, label: l }: { n: number; on: number; cls: string; label: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className="mr-1 text-[11px] font-bold text-muted-foreground">{l}</span>
      {Array.from({ length: n }, (_, i) => <span key={i} className={`h-3.5 w-3.5 rounded-full ${i < on ? cls : "bg-surface-2"}`} />)}
    </span>
  );
}

function StrikeZone() {
  return (
    <Frame caption="The zone: over the plate, from the knees to about the middle of the chest. A pitch that clips the edge is a strike.">
      <svg viewBox="0 0 240 200" className="w-full" role="img" aria-label="Strike zone">
        <rect x="80" y="40" width="80" height="110" className="fill-primary/10 stroke-primary" strokeWidth="1.8" />
        {[1, 2].map((i) => (
          <g key={i}>
            <line x1={80 + (80 / 3) * i} y1="40" x2={80 + (80 / 3) * i} y2="150" className="stroke-primary/40" strokeWidth="0.8" />
            <line x1="80" y1={40 + (110 / 3) * i} x2="160" y2={40 + (110 / 3) * i} className="stroke-primary/40" strokeWidth="0.8" />
          </g>
        ))}
        <path d="M 95 185 L 145 185 L 150 177 L 120 168 L 90 177 Z" className="fill-background stroke-foreground" strokeWidth="1.2" />
        <circle cx="158" cy="62" r="7" className="fill-destructive/70" />
        <text x="174" y="65" className="fill-destructive text-[9px] font-bold">strike (edge)</text>
        <circle cx="190" cy="120" r="7" className="fill-success/70" />
        <text x="178" y="140" className="fill-success text-[9px] font-bold">ball</text>
        <text x="120" y="32" textAnchor="middle" className={label}>chest</text>
        <text x="120" y="164" textAnchor="middle" className={label}>knees</text>
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ hockey */

function HockeyRink() {
  return (
    <Frame caption="Blue lines split the rink into three zones. The red line is center ice. Goals sit just in front of the end boards.">
      <svg viewBox="0 0 360 170" className="w-full" role="img" aria-label="Hockey rink">
        <rect x="5" y="5" width="350" height="160" rx="50" className="fill-primary/5 stroke-foreground/50" strokeWidth="1.5" />
        <line x1="180" y1="5" x2="180" y2="165" className="stroke-destructive" strokeWidth="3" />
        <line x1="125" y1="5" x2="125" y2="165" className="stroke-primary" strokeWidth="4" />
        <line x1="235" y1="5" x2="235" y2="165" className="stroke-primary" strokeWidth="4" />
        <line x1="30" y1="12" x2="30" y2="158" className="stroke-destructive/70" strokeWidth="1" />
        <line x1="330" y1="12" x2="330" y2="158" className="stroke-destructive/70" strokeWidth="1" />
        <path d="M 30 75 A 10 10 0 0 1 30 95" className="fill-primary/30" />
        <path d="M 330 75 A 10 10 0 0 0 330 95" className="fill-primary/30" />
        <rect x="22" y="78" width="8" height="14" className="fill-none stroke-foreground" strokeWidth="1.2" />
        <rect x="330" y="78" width="8" height="14" className="fill-none stroke-foreground" strokeWidth="1.2" />
        <circle cx="180" cy="85" r="18" className="fill-none stroke-primary/60" strokeWidth="1" />
        {[[70, 45], [70, 125], [290, 45], [290, 125]].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="18" className="fill-none stroke-destructive/50" strokeWidth="1" />
            <circle cx={x} cy={y} r="2.5" className="fill-destructive" />
          </g>
        ))}
        <text x="65" y="90" textAnchor="middle" className={label}>DEFENSIVE ZONE</text>
        <text x="180" y="160" textAnchor="middle" className={label}>neutral zone</text>
        <text x="295" y="90" textAnchor="middle" className={label}>ATTACKING ZONE</text>
      </svg>
    </Frame>
  );
}

/** Drag-free offside demo: toggle who crosses the blue line first. */
function HockeyOffside() {
  const [skaterFirst, setSkaterFirst] = useState(true);
  return (
    <Frame caption="The puck has to cross the blue line before the attacking players' skates do.">
      <svg viewBox="0 0 320 110" className="w-full" role="img" aria-label="Offside demo">
        <rect x="0" y="5" width="320" height="100" rx="8" className="fill-primary/5" />
        <line x1="160" y1="5" x2="160" y2="105" className="stroke-primary" strokeWidth="6" />
        <text x="80" y="20" textAnchor="middle" className={label}>neutral zone</text>
        <text x="240" y="20" textAnchor="middle" className={label}>attacking zone</text>
        <g transform={`translate(${skaterFirst ? 195 : 130} 62)`}>
          <circle r="11" className="fill-warning/70 stroke-foreground/60" />
          <text y="4" textAnchor="middle" className="fill-foreground text-[10px] font-bold">A</text>
        </g>
        <ellipse cx={skaterFirst ? 135 : 185} cy="88" rx="7" ry="3.5" className="fill-foreground" />
      </svg>
      <p className={`px-1 text-[12px] font-semibold ${skaterFirst ? "text-destructive" : "text-success"}`}>
        {skaterFirst ? "Offside — the attacker (A) is over the line before the puck. Whistle, faceoff outside the zone." : "Onside — the puck crossed first, so the attacker can follow it in."}
      </p>
      <div className="mt-2 flex gap-1.5">
        <Btn tone={skaterFirst ? "bad" : "default"} onClick={() => setSkaterFirst(true)}>Skater first</Btn>
        <Btn tone={skaterFirst ? "default" : "good"} onClick={() => setSkaterFirst(false)}>Puck first</Btn>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ soccer */

function SoccerPitch() {
  return (
    <Frame caption="Foul by the defense inside its own penalty area = a penalty kick from the spot, 12 yards out.">
      <svg viewBox="0 0 360 220" className="w-full" role="img" aria-label="Soccer pitch">
        <rect x="5" y="5" width="350" height="210" rx="4" className={turf} />
        <rect x="5" y="5" width="350" height="210" className="fill-none stroke-foreground/50" strokeWidth="1.5" />
        <line x1="180" y1="5" x2="180" y2="215" className={line} strokeWidth="1.2" />
        <circle cx="180" cy="110" r="30" className="fill-none stroke-foreground/50" strokeWidth="1.2" />
        <rect x="5" y="50" width="55" height="120" className="fill-primary/10 stroke-foreground/50" strokeWidth="1.2" />
        <rect x="300" y="50" width="55" height="120" className="fill-primary/10 stroke-foreground/50" strokeWidth="1.2" />
        <rect x="5" y="85" width="18" height="50" className="fill-none stroke-foreground/50" strokeWidth="1" />
        <rect x="337" y="85" width="18" height="50" className="fill-none stroke-foreground/50" strokeWidth="1" />
        <circle cx="42" cy="110" r="2.5" className={mark} />
        <circle cx="318" cy="110" r="2.5" className={mark} />
        <rect x="0" y="95" width="5" height="30" className="fill-foreground/70" />
        <rect x="355" y="95" width="5" height="30" className="fill-foreground/70" />
        <text x="32" y="45" textAnchor="middle" className={label}>penalty area</text>
        <text x="42" y="124" textAnchor="middle" className={label}>spot</text>
        <text x="180" y="200" textAnchor="middle" className={label}>halfway line</text>
      </svg>
    </Frame>
  );
}

function SoccerOffside() {
  const [ahead, setAhead] = useState(true);
  return (
    <Frame caption="At the moment the pass is played, the attacker must not be closer to the goal than the second-to-last defender.">
      <svg viewBox="0 0 320 130" className="w-full" role="img" aria-label="Offside demo">
        <rect x="0" y="5" width="320" height="120" className={turf} />
        <rect x="300" y="45" width="20" height="40" className="fill-foreground/60" />
        <line x1="230" y1="5" x2="230" y2="125" className="stroke-warning" strokeWidth="1.5" strokeDasharray="5 4" />
        <circle cx="305" cy="65" r="8" className="fill-foreground/40" />
        <text x="305" y="68" textAnchor="middle" className="fill-background text-[8px] font-bold">GK</text>
        <circle cx="230" cy="40" r="8" className="fill-destructive/60" />
        <text x="230" y="43" textAnchor="middle" className="fill-foreground text-[8px] font-bold">D</text>
        <circle cx={ahead ? 260 : 215} cy="90" r="9" className="fill-primary" />
        <text x={ahead ? 260 : 215} y="93" textAnchor="middle" className="fill-primary-foreground text-[8px] font-bold">A</text>
        <circle cx="90" cy="70" r="9" className="fill-primary/60" />
        <path d={`M 98 72 L ${ahead ? 250 : 205} 88`} className="stroke-foreground/60" strokeWidth="1.2" strokeDasharray="3 3" fill="none" />
        <text x="232" y="120" className="fill-warning text-[9px] font-bold">2nd-to-last defender</text>
      </svg>
      <p className={`px-1 text-[12px] font-semibold ${ahead ? "text-destructive" : "text-success"}`}>
        {ahead ? "Offside — the attacker is past the last defender when the pass is played." : "Onside — level with or behind the defender when the pass leaves. Goal chance!"}
      </p>
      <div className="mt-2 flex gap-1.5">
        <Btn tone={ahead ? "bad" : "default"} onClick={() => setAhead(true)}>Attacker too early</Btn>
        <Btn tone={ahead ? "default" : "good"} onClick={() => setAhead(false)}>Times the run</Btn>
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ UFC */

function OctagonScorecard() {
  const rounds: [number, number][] = [[10, 9], [9, 10], [10, 9]];
  const a = rounds.reduce((n, r) => n + r[0], 0), b = rounds.reduce((n, r) => n + r[1], 0);
  return (
    <Frame caption="One judge's card: Red won rounds 1 and 3, Blue won round 2. Red wins this card 29–28.">
      <table className="w-full text-center text-[12px]">
        <thead className="text-[10px] uppercase tracking-widest text-muted-foreground">
          <tr><th className="py-1 text-left">Fighter</th><th>R1</th><th>R2</th><th>R3</th><th>Total</th></tr>
        </thead>
        <tbody>
          <tr className="border-t border-border"><td className="py-1.5 text-left font-semibold text-destructive">Red</td>{rounds.map((r, i) => <td key={i} className={r[0] === 10 ? "font-bold" : ""}>{r[0]}</td>)}<td className="font-display text-lg">{a}</td></tr>
          <tr className="border-t border-border"><td className="py-1.5 text-left font-semibold text-primary">Blue</td>{rounds.map((r, i) => <td key={i} className={r[1] === 10 ? "font-bold" : ""}>{r[1]}</td>)}<td className="font-display text-lg">{b}</td></tr>
        </tbody>
      </table>
    </Frame>
  );
}

/* ------------------------------------------------------------------ racing */

function RaceTrack() {
  return (
    <Frame caption="Cars start in qualifying order. Pit lane runs alongside the main straight — every stop costs time to drive through it.">
      <svg viewBox="0 0 340 170" className="w-full" role="img" aria-label="Race track">
        <rect x="20" y="20" width="300" height="130" rx="65" className="fill-none stroke-foreground/30" strokeWidth="26" />
        <rect x="20" y="20" width="300" height="130" rx="65" className="fill-none stroke-background" strokeWidth="1.5" strokeDasharray="6 6" />
        <path d="M 110 168 L 230 168" className="stroke-warning" strokeWidth="5" />
        <text x="170" y="164" textAnchor="middle" className="fill-warning text-[9px] font-bold">PIT LANE</text>
        <line x1="170" y1="138" x2="170" y2="162" className="stroke-foreground" strokeWidth="2" strokeDasharray="2 2" />
        <text x="170" y="122" textAnchor="middle" className={label}>start / finish</text>
        {[0, 1, 2, 3, 4].map((i) => (
          <rect key={i} x={196 + i * 14} y={i % 2 ? 140 : 128} width="10" height="6" rx="2" className={i === 0 ? mark : "fill-foreground/60"} />
        ))}
        <text x="170" y="90" textAnchor="middle" className={label}>one lap</text>
      </svg>
    </Frame>
  );
}

function RacePoints() {
  const pts = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
  return (
    <Frame caption="F1 points for the top 10 finishers. A win is worth more than a 2nd and a 10th combined.">
      <div className="flex h-28 items-end gap-1">
        {pts.map((p, i) => (
          <div key={i} className="flex flex-1 flex-col items-center justify-end gap-0.5">
            <span className="text-[10px] font-bold tabular-nums">{p}</span>
            <span className={`w-full rounded-t ${i === 0 ? "bg-primary" : "bg-primary/40"}`} style={{ height: `${(p / 25) * 80}px` }} />
            <span className="text-[9px] text-muted-foreground">P{i + 1}</span>
          </div>
        ))}
      </div>
    </Frame>
  );
}

/* ------------------------------------------------------------------ golf */

function GolfHole() {
  return (
    <Frame caption="A par 4: drive into the fairway, an approach shot onto the green, two putts. Three strokes would be a birdie.">
      <svg viewBox="0 0 340 150" className="w-full" role="img" aria-label="Golf hole">
        <path d="M 20 110 C 90 60, 180 140, 300 60" className="fill-none stroke-success/30" strokeWidth="44" strokeLinecap="round" />
        <path d="M 20 110 C 90 60, 180 140, 300 60" className="fill-none stroke-success/50" strokeWidth="24" strokeLinecap="round" />
        <circle cx="300" cy="60" r="26" className="fill-success/60" />
        <ellipse cx="250" cy="110" rx="22" ry="10" className="fill-warning/40" />
        <ellipse cx="140" cy="40" rx="28" ry="12" className="fill-primary/30" />
        <rect x="14" y="104" width="12" height="12" rx="2" className="fill-foreground/60" />
        <line x1="300" y1="60" x2="300" y2="30" className="stroke-foreground" strokeWidth="1.5" />
        <path d="M 300 30 L 314 35 L 300 40 Z" className="fill-destructive" />
        <circle cx="300" cy="60" r="2.5" className="fill-foreground" />
        <path d="M 20 110 Q 90 50 150 92 Q 230 40 296 62" className="fill-none stroke-foreground/60" strokeWidth="1.2" strokeDasharray="4 3" />
        <text x="20" y="132" textAnchor="middle" className={label}>tee</text>
        <text x="150" y="108" textAnchor="middle" className={label}>fairway</text>
        <text x="250" y="132" textAnchor="middle" className={label}>bunker</text>
        <text x="140" y="22" textAnchor="middle" className={label}>water</text>
        <text x="300" y="100" textAnchor="middle" className={label}>green</text>
      </svg>
    </Frame>
  );
}

/* ------------------------------------------------------------------ tennis */

function TennisCourt() {
  return (
    <Frame caption="Singles uses the inner sidelines; doubles adds the alleys. Serves have to land in the service box diagonally across.">
      <svg viewBox="0 0 340 170" className="w-full" role="img" aria-label="Tennis court">
        <rect x="10" y="10" width="320" height="150" className="fill-primary/15 stroke-foreground/70" strokeWidth="1.5" />
        <line x1="10" y1="28" x2="330" y2="28" className={line} strokeWidth="1.2" />
        <line x1="10" y1="142" x2="330" y2="142" className={line} strokeWidth="1.2" />
        <line x1="90" y1="28" x2="90" y2="142" className={line} strokeWidth="1.2" />
        <line x1="250" y1="28" x2="250" y2="142" className={line} strokeWidth="1.2" />
        <line x1="90" y1="85" x2="250" y2="85" className={line} strokeWidth="1.2" />
        <line x1="170" y1="6" x2="170" y2="164" className="stroke-foreground" strokeWidth="3" />
        <rect x="170" y="28" width="80" height="57" className="fill-warning/25" />
        <text x="210" y="60" textAnchor="middle" className={label}>service box</text>
        <text x="170" y="5" textAnchor="middle" className={label}>net</text>
        <text x="50" y="22" textAnchor="middle" className={label}>doubles alley</text>
        <circle cx="12" cy="120" r="3.5" className="fill-warning" />
        <path d="M 12 120 L 220 50" className="stroke-warning" strokeWidth="1" strokeDasharray="3 3" fill="none" />
      </svg>
    </Frame>
  );
}

const CALLS = ["Love", "15", "30", "40"];

/** Tap who won each point and hear the score called. */
function TennisScore() {
  const [s, setS] = useState({ a: 0, b: 0, games: [0, 0] as [number, number], msg: "Love-all. You're serving." });
  const reset = () => setS({ a: 0, b: 0, games: [0, 0], msg: "Love-all. You're serving." });
  const point = (who: "a" | "b") =>
    setS((p) => {
      let a = p.a + (who === "a" ? 1 : 0), b = p.b + (who === "b" ? 1 : 0);
      if ((a >= 4 || b >= 4) && Math.abs(a - b) >= 2) {
        const games: [number, number] = [p.games[0] + (a > b ? 1 : 0), p.games[1] + (b > a ? 1 : 0)];
        return { a: 0, b: 0, games, msg: a > b ? `Game to you — you held serve. Games: ${games[0]}-${games[1]}.` : `Break! They won your service game. Games: ${games[0]}-${games[1]}.` };
      }
      if (a >= 3 && b >= 3) {
        if (a === b) { a = 3; b = 3; return { ...p, a, b, msg: "Deuce. Someone has to win two in a row." }; }
        return { ...p, a, b, msg: a > b ? "Advantage you. Win the next point for the game." : "Advantage them. Hold on." };
      }
      const call = a === b ? `${CALLS[a]}-all` : `${CALLS[a]}-${CALLS[b]}`;
      return { ...p, a, b, msg: `${call}.` };
    });
  const display = s.a >= 3 && s.b >= 3 ? (s.a === s.b ? "Deuce" : s.a > s.b ? "AD-40" : "40-AD") : `${CALLS[s.a] === "Love" ? "0" : CALLS[s.a]}-${CALLS[s.b] === "Love" ? "0" : CALLS[s.b]}`;
  return (
    <Frame caption="The server's score is called first. Try getting to deuce.">
      <div className="flex items-baseline justify-between px-1">
        <span className="font-display text-3xl">{display}</span>
        <span className="text-[11px] text-muted-foreground">Games {s.games[0]}-{s.games[1]}</span>
      </div>
      <p className="px-1 text-[12px]">{s.msg}</p>
      <div className="mt-2 flex gap-1.5">
        <Btn tone="good" onClick={() => point("a")}>You win the point</Btn>
        <Btn tone="bad" onClick={() => point("b")}>They win it</Btn>
        <button type="button" onClick={reset} aria-label="Start over" className="flex h-9 w-9 items-center justify-center rounded-lg bg-surface-2"><RotateCcw className="h-4 w-4" /></button>
      </div>
    </Frame>
  );
}

function ord(n: number) {
  return n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`;
}

const VISUALS: Record<GuideVisual, () => React.ReactElement> = {
  "football-field": FootballField,
  "football-downs": FootballDowns,
  "football-scoring": FootballScoring,
  "basketball-court": BasketballCourt,
  "basketball-fouls": BasketballFouls,
  "baseball-diamond": BaseballDiamond,
  "baseball-count": BaseballCount,
  "strike-zone": StrikeZone,
  "hockey-rink": HockeyRink,
  "hockey-offside": HockeyOffside,
  "soccer-pitch": SoccerPitch,
  "soccer-offside": SoccerOffside,
  "octagon-scorecard": OctagonScorecard,
  "race-track": RaceTrack,
  "race-points": RacePoints,
  "golf-hole": GolfHole,
  "tennis-court": TennisCourt,
  "tennis-score": TennisScore,
};

export function GuideVisualView({ visual }: { visual: GuideVisual }) {
  const V = VISUALS[visual];
  return <V />;
}
