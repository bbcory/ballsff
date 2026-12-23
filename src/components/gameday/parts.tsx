/** Gameday's shared pieces: the two sides of a matchup, points into a division. */
import { useRef, type CSSProperties, type ReactNode } from "react";
import { haptic } from "@/lib/haptics";
import { Stage, TeamObject } from "@/components/rebuild/app/stage";
import { teamVars } from "@/components/rebuild/ui";
import { APP_TEAMS } from "@/lib/rebuild/app-teams";
import type { SportKey } from "@/lib/rebuild/app";
import { powerOf as powerFor } from "@/lib/gameday/power";
import type { Team } from "@/lib/rebuild/types";
import { rankOf, type RankedSport } from "@/lib/gameday/ranked";

export const teamOf = (sport: RankedSport, i: number | null | undefined) => (i == null ? undefined : APP_TEAMS[sport][i]);
export const varsOf = (sport: SportKey, i: number | null | undefined): CSSProperties => teamVars((i == null ? undefined : APP_TEAMS[sport][i]) as unknown as Team | undefined);

export interface SideInfo {
  team: number | null | undefined;
  /** The big words. A team's nickname unless you say otherwise. */
  who?: ReactNode;
  line?: ReactNode;
  score?: number | undefined;
  lost?: boolean | undefined;
  onClick?: (() => void) | undefined;
  /** Swiped to the next team (1) or the one before (-1). */
  onSwipe?: ((by: 1 | -1) => void) | undefined;
  /** Running through teams while we look for someone. */
  spin?: boolean;
}
/** You on the left, them on the right, each in their own light. `full`: the whole screen, them at the top. */
export function Duel({ sport, me, foe, full = false, enter = false, head, mid, children }: { sport: RankedSport; me: SideInfo; foe: SideInfo; full?: boolean; /** Slide in. */ enter?: boolean; /** Above the two of them. */ head?: ReactNode; /** Between them. */ mid?: ReactNode; children?: ReactNode }) {
  const from = useRef(0);
  const swiped = useRef(false);
  const side = (s: SideInfo, them: boolean) => {
    const t = teamOf(sport, s.team);
    const inside = (
      <>
        <TeamObject key={s.onSwipe ? (t?.ab ?? "x") : "same"} sport={sport} ab={t?.ab} left={them} className={s.onSwipe ? "rx-swap" : ""} />
        <span className="rx-side-text">
          {s.score !== undefined && <span className="rx-side-score">{s.score}</span>}
          <span className="rx-side-who">
            {s.who ?? t?.nick}
          </span>
          {s.line && <span className="rx-side-line">{s.line}</span>}
        </span>
      </>
    );
    const props = { className: "rx-side", "data-foe": them ? "1" : undefined, "data-spin": s.spin ? "1" : undefined, "data-lost": s.lost ? "1" : undefined };
    return s.onClick ? (
      <button
        type="button"
        {...props}
        onClick={() => {
          // The end of a swipe isn't a tap.
          if (swiped.current) return void (swiped.current = false);
          s.onClick?.();
        }}
        onTouchStart={(e) => {
          swiped.current = false;
          from.current = e.touches[0]!.clientX;
        }}
        onTouchEnd={(e) => {
          const by = e.changedTouches[0]!.clientX - from.current;
          if (!s.onSwipe || Math.abs(by) < 36) return;
          swiped.current = true;
          haptic("light");
          s.onSwipe(by < 0 ? 1 : -1);
        }}
      >
        {inside}
      </button>
    ) : (
      <div {...props}>{inside}</div>
    );
  };
  return (
    <Stage kind="gameday" a={teamOf(sport, me.team)?.c} b={teamOf(sport, foe.team)?.c ?? "var(--surface-3)"} className={full ? "rx-stage-full" : ""}>
      {head}
      <div data-no-swipe-back className={`rx-duel ${full ? "rx-duel-full" : ""} ${enter ? "rx-duel-in" : ""} ${head ? "" : "!mt-0"}`}>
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

export { Sheet } from "@/components/rebuild/app/sheet";

/** Teams best first, or by name. */
function inOrder(sport: SportKey, rated: boolean): number[] {
  const p = (i: number) => (rated ? powerFor(sport as RankedSport, i) : 0);
  return APP_TEAMS[sport].map((_, i) => i).sort((a, b) => p(b) - p(a) || APP_TEAMS[sport][a]!.n.localeCompare(APP_TEAMS[sport][b]!.n));
}
/** The next team along when you swipe, past the one that's taken. */
export function nextTeam(sport: RankedSport, from: number | undefined, by: 1 | -1, skip?: number): number {
  const list = inOrder(sport, true).filter((i) => i !== skip);
  const at = from === undefined ? (by === 1 ? -1 : 0) : list.indexOf(from);
  return list[(at + by + list.length) % list.length]!;
}

/** Every team, best first where we rate them, on a grid of their helmets, balls or pucks. */
export function TeamPicker({ sport, value, skip, rated = true, onPick }: { sport: SportKey; value?: number | null | undefined; skip?: number | null | undefined; /** Show how good each team is and sort by it. */ rated?: boolean; onPick: (i: number) => void }) {
  const list = inOrder(sport, rated).map((i) => ({ t: APP_TEAMS[sport][i]!, i, p: rated ? powerFor(sport as RankedSport, i) : 0 })).filter((x) => x.i !== skip);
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
