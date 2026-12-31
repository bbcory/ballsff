/**
 * Jump In — the final whistle. The score between the two team marks, the
 * quarter-by-quarter line, the star of your side and how the two teams compare.
 * Used by franchise games and exhibition games.
 */
import { apart } from "@/lib/rebuild/team-colors";
import { yds } from "@/lib/rebuild/yards";
import { useEffect } from "react";
import { TeamMark } from "@/components/rebuild/kit";
import type { GameResult } from "@/lib/rebuild/sim";
import type { Player, StatLine, Team } from "@/lib/rebuild/types";
import { sfx } from "./sound";
import { small } from "@/components/rebuild/gameday/small";

const n = (v: number | undefined) => v ?? 0;

/** How big a game a player had, on one scale across positions. */
export function gameScore(s: StatLine): number {
  return n(s.py) / 25 + n(s.ptd) * 4 - n(s.int) * 2 + n(s.ry) / 10 + n(s.rtd) * 6 + n(s.wy) / 10 + n(s.wtd) * 6 + n(s.rc) * 0.5 + n(s.sks) * 4 + n(s.dint) * 6 + n(s.tfl) * 1.5 + n(s.tk) * 0.6 + n(s.pd) * 1.5 + n(s.ff) * 3 + n(s.dtd) * 6;
}

/** His night in one line: the part of the box score that got him here. */
export function statText(s: StatLine): string {
  const parts: string[] = [];
  if (n(s.pa) >= 8) parts.push(`${n(s.pc)}/${n(s.pa)}, ${yds(n(s.py))}${n(s.ptd) ? `, ${n(s.ptd)} TD` : ""}${n(s.int) ? `, ${n(s.int)} INT` : ""}`);
  if (n(s.ra) >= 4 || n(s.rtd) > 0) parts.push(`${n(s.ra)} car, ${yds(n(s.ry))}${n(s.rtd) ? `, ${n(s.rtd)} TD` : ""}`);
  if (n(s.rc) > 0) parts.push(`${n(s.rc)} rec, ${yds(n(s.wy))}${n(s.wtd) ? `, ${n(s.wtd)} TD` : ""}`);
  if (!parts.length) {
    const d: string[] = [];
    if (n(s.tk)) d.push(`${n(s.tk)} tkl`);
    if (n(s.sks)) d.push(`${n(s.sks)} sack${n(s.sks) === 1 ? "" : "s"}`);
    if (n(s.dint)) d.push(`${n(s.dint)} INT`);
    if (n(s.pd)) d.push(`${n(s.pd)} PD`);
    if (n(s.ff)) d.push(`${n(s.ff)} FF`);
    if (d.length) parts.push(d.join(", "));
  }
  return parts.slice(0, 2).join(" · ");
}

/** The best game on one side. */
export function starOf(res: GameResult, side: 0 | 1): { id: string; line: StatLine } | null {
  let best: { id: string; line: StatLine; v: number } | null = null;
  for (const [id, line] of Object.entries(res.players)) {
    if (res.side[id] !== side) continue;
    const v = gameScore(line);
    if (!best || v > best.v) best = { id, line, v };
  }
  return best && best.v > 0 ? { id: best.id, line: best.line } : null;
}

/** Light enough to show up on a dark screen. */
function bright(hex: string): boolean {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return true;
  return 0.299 * parseInt(m[1]!, 16) + 0.587 * parseInt(m[2]!, 16) + 0.114 * parseInt(m[3]!, 16) > 70;
}

/** Confetti in a team's colors (any too dark to see are left out). */
export function winBurst(colors: (string | undefined)[]) {
  burst(colors.filter((c): c is string => !!c && bright(c)));
}

function burst(colors: string[]) {
  if (typeof document === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 90; i++) {
    const el = document.createElement("i");
    el.className = "g-confetti-bit";
    el.style.left = `${Math.random() * 100}vw`;
    el.style.background = colors[i % colors.length] ?? "#ffffff";
    el.style.zIndex = "90";
    el.style.setProperty("--dx", `${(Math.random() - 0.5) * 40}vw`);
    el.style.setProperty("--rot", `${Math.round((Math.random() - 0.5) * 1440)}deg`);
    el.style.setProperty("--dur", `${1.8 + Math.random() * 1.8}s`);
    el.style.animationDelay = `${Math.random() * 0.5}s`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 4400);
  }
}

export function FinalScreen({
  res,
  home,
  away,
  mySide,
  players,
  sound,
  note,
  actions,
}: {
  res: GameResult;
  home: Team | undefined;
  away: Team | undefined;
  mySide: 0 | 1;
  players: Player[];
  sound: boolean;
  /** One line under the score (what happened last). */
  note?: string | undefined;
  actions: { label: string; onClick: () => void; primary?: boolean }[];
}) {
  const mine = mySide === 0 ? res.hs : res.as;
  const theirs = mySide === 0 ? res.as : res.hs;
  const won = mine > theirs;
  const me = mySide === 0 ? home : away;
  useEffect(() => {
    if (won) {
      if (sound) sfx.cheer(true);
      // Team colors, minus any too dark to see on this screen (a black trim would look like holes).
      burst([me?.c, me?.c2, "#ffffff", "#ffd21f"].filter((c): c is string => !!c && bright(c)));
    } else if (mine < theirs && sound) sfx.groan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const star = starOf(res, mySide);
  const starP = star ? players.find((p) => p.id === star.id) : undefined;
  const qs = Math.max(res.team[0].q.length, res.team[1].q.length, 4);
  const rows: [string, number, number, boolean?][] = [
    ["Total yards", res.team[0].yds, res.team[1].yds],
    ["Passing", res.team[0].py, res.team[1].py],
    ["Rushing", res.team[0].ry, res.team[1].ry],
    ["First downs", res.team[0].fd, res.team[1].fd],
    ["Turnovers", res.team[0].to, res.team[1].to, true],
  ];
  const sides: [Team | undefined, number, 0 | 1][] = [
    [away, res.as, 1],
    [home, res.hs, 0],
  ];
  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-background" style={{ backgroundImage: `radial-gradient(120% 60% at 50% 0%, ${me?.c ?? "#1b5e31"}55, transparent 70%)` }}>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-[calc(1rem+var(--safe-bottom,0px))] pt-[calc(1.25rem+var(--safe-top,0px))]">
        <div className={`text-center ${small("text-[11px]")} font-bold uppercase tracking-[0.3em] text-muted-foreground`}>Final{res.ot ? " · overtime" : ""}</div>
        <div className="mt-1 animate-in zoom-in-75 fade-in text-center font-display text-[3.4rem] uppercase leading-none duration-300">{won ? "You win" : mine < theirs ? "You lose" : "A tie"}</div>

        <div className="mt-4 flex items-center justify-center gap-4">
          {sides.map(([t, pts, side], i) => (
            <div key={side} className={`flex flex-1 items-center gap-3 ${i === 0 ? "justify-end" : "flex-row-reverse justify-end"}`}>
              <div className={i === 0 ? "text-right" : "text-left"}>
                <div className={`${small("text-[11px]")} font-bold uppercase tracking-wider text-muted-foreground`}>{t?.ab}{side === mySide ? " · you" : ""}</div>
                <div className={`font-display text-5xl leading-none tabular-nums ${pts >= (side === 0 ? res.as : res.hs) ? "" : "text-muted-foreground"}`}>{pts}</div>
              </div>
              <TeamMark team={t} size={52} />
            </div>
          ))}
        </div>

        <div className="mt-4 overflow-hidden rounded-xl border border-border bg-surface text-xs tabular-nums">
          {sides.map(([t, pts, side]) => (
            <div key={side} className="flex items-center border-b border-border px-3 py-1.5 last:border-b-0">
              <span className="w-12 font-semibold">{t?.ab}</span>
              {Array.from({ length: qs }, (_, q) => (
                <span key={q} className="flex-1 text-center text-muted-foreground">{res.team[side].q[q] ?? 0}</span>
              ))}
              <span className="w-8 text-right font-display text-base leading-none">{pts}</span>
            </div>
          ))}
        </div>

        {starP && star && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-primary/50 bg-primary/10 p-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary font-display text-lg leading-none text-primary-foreground">{starP.p}</span>
            <div className="min-w-0">
              <div className={`${small("text-[10px]")} font-bold uppercase tracking-widest text-primary`}>Your star of the game</div>
              <div className="truncate font-display text-xl leading-tight">{starP.n}</div>
              <div className="truncate text-xs text-muted-foreground">{statText(star.line)}</div>
            </div>
          </div>
        )}

        <div className="mt-3 rounded-xl border border-border bg-surface p-3">
          {rows.map(([label, h, a, lowWins]) => {
            const total = Math.max(1, h + a);
            const awayBetter = lowWins ? a < h : a > h;
            const homeBetter = lowWins ? h < a : h > a;
            return (
              <div key={label} className="py-1">
                <div className="flex items-baseline justify-between text-xs tabular-nums">
                  <span className={awayBetter ? "font-bold" : "text-muted-foreground"}>{a}</span>
                  <span className={`${small("text-[10px]")} font-semibold uppercase tracking-wider text-muted-foreground`}>{label}</span>
                  <span className={homeBetter ? "font-bold" : "text-muted-foreground"}>{h}</span>
                </div>
                <div className="mt-0.5 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
                  <span className="rounded-full" style={{ width: `${(a / total) * 100}%`, background: away?.c ?? "#888", minWidth: 4 }} />
                  <span className="flex-1 rounded-full" style={{ background: home ? apart(away?.c, home) : "#888", minWidth: 4 }} />
                </div>
              </div>
            );
          })}
        </div>

        {note && <p className="mt-3 text-center text-xs text-muted-foreground">{note}</p>}

        <div className="mt-auto grid gap-2 pt-4" style={{ gridTemplateColumns: `repeat(${Math.min(2, actions.length)}, minmax(0, 1fr))` }}>
          {actions.map((a) => (
            <button key={a.label} type="button" onClick={a.onClick} className={`h-12 rounded-xl text-sm font-semibold ${a.primary ? "bg-primary text-primary-foreground" : "border border-border bg-surface"}`}>
              {a.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
