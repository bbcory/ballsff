import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { presetActiveLeague } from "@/lib/active-league";
import type { LabLeague } from "@/lib/lab";

/** The BB league id behind a Lab league, or null for outside leagues. */
export function appLeagueId(league: LabLeague | null | undefined): string | null {
  return league?.provider === "app" && league.key.startsWith("app:") ? league.key.slice(4) : null;
}

type Action =
  | { kind: "lineup" }
  | { kind: "player"; name: string }
  | { kind: "trade"; teamId?: string | undefined; send?: string[] | undefined; receive?: string[] | undefined };

/**
 * Jumps from Lab advice into the BB league to act on it: set the lineup, claim
 * the player, or open Trade Build with the deal filled in. Renders nothing for
 * outside leagues (Sleeper, ESPN, MFL, manual), where we can't make moves.
 */
export function ActInLeague({ league, action, children, className }: { league: LabLeague | null | undefined; action: Action; children?: ReactNode; className?: string }) {
  const id = appLeagueId(league);
  if (!id) return null;
  const go = () => presetActiveLeague(id, "nfl");
  const cls = className ?? "inline-flex h-9 items-center gap-1 rounded-xl bg-lab px-3 text-xs font-semibold text-lab-foreground";
  const body = <>{children ?? (action.kind === "lineup" ? "Set lineup" : action.kind === "player" ? "Add in league" : "Offer this trade")}<ArrowUpRight className="h-3.5 w-3.5" /></>;
  if (action.kind === "lineup") return <Link to="/roster" onClick={go} className={cls}>{body}</Link>;
  if (action.kind === "player") return <Link to="/players" search={{ q: action.name.slice(0, 60) }} onClick={go} className={cls}>{body}</Link>;
  return (
    <Link
      to="/trades"
      search={{ tab: "build", ...(action.teamId ? { with: action.teamId } : {}), ...(action.send?.length ? { send: action.send.join(",") } : {}), ...(action.receive?.length ? { receive: action.receive.join(",") } : {}) }}
      onClick={go}
      className={cls}
    >
      {body}
    </Link>
  );
}
