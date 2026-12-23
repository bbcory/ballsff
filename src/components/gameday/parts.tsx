/** Gameday's shared pieces: the bar, the sport switch, the two sides of a matchup, points into a division. */
import type { CSSProperties, ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronsUpDown } from "lucide-react";
import { Stage, TeamObject } from "@/components/rebuild/app/stage";
import { teamVars } from "@/components/rebuild/ui";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import { SPORTS, type SportKey } from "@/lib/rebuild/app";
import { powerOf as powerFor } from "@/lib/gameday/power";
import type { Team } from "@/lib/rebuild/types";
import { RANKED_SPORTS, rankOf, type RankedSport } from "@/lib/gameday/ranked";

export const teamOf = (sport: RankedSport, i: number | null | undefined) => (i == null ? undefined : APP_TEAMS[sport][i]);
export const varsOf = (sport: SportKey, i: number | null | undefined): CSSProperties => teamVars((i == null ? undefined : APP_TEAMS[sport][i]) as unknown as Team | undefined);

/** Franchise on one side, Gameday on the other: the two halves of the Rebuild section. */
export function HalfSwitch({ on }: { on: "franchise" | "gameday" }) {
  return (
    <nav aria-label="Rebuild sections" className="rx-half">
      <Link to="/rebuild" search={{}} data-on={on === "franchise" ? "1" : undefined}>
        Franchise
      </Link>
      <Link to="/rebuild" search={{ at: "gameday" }} data-on={on === "gameday" ? "1" : undefined}>
        Gameday
      </Link>
    </nav>
  );
}
export function GamedayBar({ switcher = true }: { /** False for someone here on an invite who can't open Rebuild yet. */ switcher?: boolean }) {
  return (
    <header data-app-bar className="border-b border-border bg-background/95 pt-[var(--safe-top)]">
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
    <div role="group" aria-label="Sport" className="rx-sports">
      {RANKED_SPORTS.map((k) => (
        <button key={k} type="button" aria-pressed={k === sport} onClick={() => onPick(k)}>
          {SPORTS[k].name}
        </button>
      ))}
    </div>
  );
}

export interface SideInfo {
  team: number | null | undefined;
  /** The big words. A team's nickname unless you say otherwise. */
  who?: ReactNode;
  line?: ReactNode;
  score?: number | undefined;
  lost?: boolean | undefined;
  onClick?: (() => void) | undefined;
  /** Running through teams while we look for someone. */
  spin?: boolean;
}
/** You on the left, them on the right, each in their own light. `full`: the whole screen, them at the top. */
export function Duel({ sport, me, foe, full = false, enter = false, head, mid, children }: { sport: RankedSport; me: SideInfo; foe: SideInfo; full?: boolean; /** Slide in. */ enter?: boolean; /** Above the two of them. */ head?: ReactNode; /** Between them. */ mid?: ReactNode; children?: ReactNode }) {
  const side = (s: SideInfo, them: boolean) => {
    const t = teamOf(sport, s.team);
    const inside = (
      <>
        <TeamObject sport={sport} ab={t?.ab} left={them} />
        <span className="rx-side-text">
          {s.score !== undefined && <span className="rx-side-score">{s.score}</span>}
          <span className="rx-side-who">
            {s.who ?? t?.nick}
            {s.onClick && <ChevronsUpDown className="ml-1 inline h-4 w-4 align-[.05em] opacity-60" aria-hidden />}
          </span>
          {s.line && <span className="rx-side-line">{s.line}</span>}
        </span>
      </>
    );
    const props = { className: "rx-side", "data-foe": them ? "1" : undefined, "data-spin": s.spin ? "1" : undefined, "data-lost": s.lost ? "1" : undefined };
    return s.onClick ? (
      <button type="button" onClick={s.onClick} {...props}>
        {inside}
      </button>
    ) : (
      <div {...props}>{inside}</div>
    );
  };
  return (
    <Stage kind="gameday" a={teamOf(sport, me.team)?.c} b={teamOf(sport, foe.team)?.c ?? "var(--surface-3)"} className={full ? "rx-stage-full" : ""}>
      {head}
      <div className={`rx-duel ${full ? "rx-duel-full" : ""} ${enter ? "rx-duel-in" : ""} ${head ? "" : "!mt-0"}`}>
        {side(me, false)}
        {side(foe, true)}
        {mid}
      </div>
      {children}
    </Stage>
  );
}

/** How far into the division, 0 to 100. */
export function PointsBar({ rating, from }: { rating: number; /** Where it was before a game: the bar runs from there. */ from?: number | undefined }) {
  const r = rankOf(rating);
  const was = from === undefined ? undefined : rankOf(from);
  const start = !was ? r.points : was.name === r.name ? was.points : rating > (from ?? 0) ? 0 : 100;
  const wide = (n: number) => `${r.tier === "elite" ? 100 : n}%`;
  return (
    <div className="rx-meter" role="img" aria-label={r.tier === "elite" ? `${r.points} points` : `${r.points} of 100 points`}>
      <i style={{ width: wide(r.points), "--rx-from": wide(start) } as CSSProperties} data-run={was ? "1" : undefined} />
    </div>
  );
}

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="rx-sheet-back" onClick={onClose}>
      <div className="rx-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl leading-none">{title}</h2>
          <button type="button" onClick={onClose} className="rx-alt rx-alt-sm">
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Every team, best first where we rate them, on a grid of their helmets, balls or pucks. */
export function TeamPicker({ sport, value, skip, rated = true, onPick }: { sport: SportKey; value?: number | null | undefined; skip?: number | null | undefined; /** Show how good each team is and sort by it. */ rated?: boolean; onPick: (i: number) => void }) {
  const list = APP_TEAMS[sport].map((t, i) => ({ t, i, p: rated ? powerFor(sport as RankedSport, i) : 0 })).filter((x) => x.i !== skip).sort((a, b) => b.p - a.p || a.t.n.localeCompare(b.t.n));
  return (
    <div className="rx-teams">
      {list.map(({ t, i, p }) => (
        <button key={i} type="button" onClick={() => onPick(i)} aria-pressed={i === value} aria-label={rated ? `${t.n}, ${p} overall` : t.n} className="rx-team" style={varsOf(sport, i)}>
          <TeamObject sport={sport} ab={t.ab} small />
          <b>{t.nick}</b>
          {rated && <i>{p}</i>}
        </button>
      ))}
    </div>
  );
}
