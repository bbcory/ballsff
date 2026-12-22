/** Gameday's shared pieces: the bar, the sport switch, a side of the matchup, points into a division. */
import type { CSSProperties, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import { teamVars } from "@/components/rebuild/ui";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { SPORTS } from "@/lib/rebuild/app";
import { powerOf as powerFor } from "@/lib/gameday/power";
import type { Team } from "@/lib/rebuild/types";
import { RANKED_SPORTS, rankOf, type Rank, type RankedSport } from "@/lib/gameday/ranked";

export const teamOf = (sport: RankedSport, i: number | null | undefined) => (i == null ? undefined : APP_TEAMS[sport][i]);
export const varsOf = (sport: RankedSport, i: number | null | undefined): CSSProperties => teamVars(teamOf(sport, i) as unknown as Team | undefined);

/** Franchise on one side, Gameday on the other: the two halves of the Rebuild section. */
export function HalfSwitch({ on }: { on: "franchise" | "gameday" }) {
  const cls = (a: boolean) => `flex h-9 items-center px-3 text-[13px] font-semibold ${a ? "bg-foreground text-background" : "text-muted-foreground active:text-foreground"}`;
  return (
    <nav aria-label="Rebuild sections" className="flex border border-border">
      <Link to="/rebuild" search={{}} aria-current={on === "franchise" ? "page" : undefined} className={cls(on === "franchise")}>
        Franchise
      </Link>
      <Link to="/rebuild" search={{ at: "gameday" }} aria-current={on === "gameday" ? "page" : undefined} className={cls(on === "gameday")}>
        Gameday
      </Link>
    </nav>
  );
}
export function GamedayBar({ switcher = true }: { /** False for someone here on an invite who can't open Rebuild yet. */ switcher?: boolean }) {
  return (
    <header data-app-bar className="gmd-bar">
      <div className="mx-auto flex h-14 max-w-xl items-center justify-between gap-3 px-3 desk:max-w-4xl">
        <Link to="/" className="-ml-1 flex h-10 items-center gap-0.5 pr-2 text-[13px] font-semibold text-muted-foreground active:text-foreground">
          <ChevronLeft className="h-4 w-4" aria-hidden />
          BB Sports
        </Link>
        {switcher && <HalfSwitch on="gameday" />}
      </div>
    </header>
  );
}

export function SportSwitch({ sport, onPick }: { sport: RankedSport; onPick: (s: RankedSport) => void }) {
  return (
    <div role="group" aria-label="Sport" className="grid grid-cols-2 border border-border">
      {RANKED_SPORTS.map((k) => (
        <button key={k} type="button" aria-pressed={k === sport} onClick={() => onPick(k)} className={`h-11 text-[15px] font-semibold ${k === sport ? "bg-foreground text-background" : "text-muted-foreground"}`}>
          {SPORTS[k].name}
        </button>
      ))}
    </div>
  );
}

/** One half of a matchup: a slab of a team's color with its letters as big as they go. */
export function Side({ sport, team, top = false, line, rank, big, onClick, spin }: { sport: RankedSport; team: number | null | undefined; top?: boolean; /** Under the team name. */ line?: ReactNode; rank?: Rank | null | undefined; /** Instead of the letters: the score. */ big?: number | undefined; onClick?: (() => void) | undefined; /** Running through teams while we look for someone. */ spin?: boolean }) {
  const t = teamOf(sport, team);
  const inside = (
    <>
      <span aria-hidden={big === undefined} className="gmd-side-ab" data-score={big === undefined ? undefined : "1"}>
        {big ?? t?.ab ?? ""}
      </span>
      <span className="gmd-side-text">
        <span className="gmd-side-who">{t ? t.nick : top ? line : "Pick your team"}</span>
        {line && (t || !top) && <span className="mt-1 block text-[13px] font-semibold opacity-85">{line}</span>}
        {rank && <span className="mt-0.5 block text-[13px] font-semibold opacity-85">{rank.name}</span>}
      </span>
    </>
  );
  const props = { className: "gmd-side", "data-top": top ? "1" : undefined, "data-empty": t ? undefined : "1", "data-spin": spin ? "1" : undefined, style: varsOf(sport, team) };
  return onClick ? (
    <button type="button" onClick={onClick} {...props}>
      {inside}
    </button>
  ) : (
    <div {...props}>{inside}</div>
  );
}

/** How far into the division, 0 to 100. */
export function PointsBar({ rating, from }: { rating: number; /** Where it was before a game: the bar runs from there. */ from?: number | undefined }) {
  const r = rankOf(rating);
  const was = from === undefined ? undefined : rankOf(from);
  const start = !was ? r.points : was.name === r.name ? was.points : rating > (from ?? 0) ? 0 : 100;
  const wide = (n: number) => `${r.tier === "elite" ? 100 : n}%`;
  return (
    <div className="gmd-meter" role="img" aria-label={r.tier === "elite" ? `${r.points} points` : `${r.points} of 100 points`}>
      <i style={{ width: wide(r.points), "--gmd-from": wide(start) } as CSSProperties} data-run={was ? "1" : undefined} />
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="gmd-sheet-back" onClick={onClose}>
      <div className="gmd-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl leading-none">{title}</h2>
          <button type="button" onClick={onClose} className="h-10 border border-border px-3 text-sm font-semibold">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function TeamPicker({ sport, value, skip, onPick }: { sport: RankedSport; value?: number | null | undefined; skip?: number | null | undefined; onPick: (i: number) => void }) {
  const list = APP_TEAMS[sport].map((t, i) => ({ t, i, p: powerFor(sport, i) })).filter((x) => x.i !== skip).sort((a, b) => b.p - a.p || a.t.n.localeCompare(b.t.n));
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {list.map(({ t, i, p }) => (
        <button key={i} type="button" onClick={() => onPick(i)} aria-pressed={i === value} className={`flex h-14 items-center gap-2 border-l-4 bg-surface pl-2 pr-3 text-left ${i === value ? "ring-2 ring-foreground" : ""}`} style={{ ...varsOf(sport, i), borderLeftColor: "var(--tm)" }}>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center bg-[var(--tm)] font-display text-sm leading-none text-[var(--tm-on)]">{t.ab}</span>
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">{t.nick}</span>
          <span className="font-display text-xl leading-none">{p}</span>
        </button>
      ))}
    </div>
  );
}
