/**
 * New live feed (Nov 22, 2026) — SITE ADMIN PREVIEW ONLY until Cory switches it on.
 * Round 2 (his notes): keep the current play cards but smaller (PlayRow `compact`),
 * slim the game header down to one score row plus the thin field strip (GameHeader
 * `compact`), and add the dots + league drop-down. These are the shared pieces.
 */
import { Link } from "@tanstack/react-router";

import type { PlayerOwner } from "@/lib/live-fantasy.server";

export type OwnerMap = Record<string, PlayerOwner[]>;

/** Gold = on one of your teams, red = on this week's opponent. Nothing for anyone else. */
export function OwnerDot({ owners, mine = false }: { owners?: PlayerOwner[] | undefined; mine?: boolean }) {
  const kind = mine || owners?.some((o) => o.mine) ? "mine" : owners?.some((o) => o.rival) ? "rival" : null;
  if (!kind) return null;
  return (
    <span
      className={`ml-1 inline-block h-1.5 w-1.5 shrink-0 rounded-full align-middle ${kind === "mine" ? "bg-primary" : "bg-destructive"}`}
      role="img"
      aria-label={kind === "mine" ? "On your team" : "On your opponent's team this week"}
    />
  );
}

/** Every team that has the player in your leagues, for the card's drop-down. */
export function OwnersList({ owners }: { owners?: PlayerOwner[] | undefined }) {
  return (
    <div className="mt-1.5 border-t border-border/60 pt-1.5 text-[11.5px]">
      {owners?.length ? (
        <ul className="space-y-1">
          {owners.map((o) => (
            <li key={`${o.leagueId}:${o.teamId}`} className="flex items-center gap-1.5">
              <OwnerDot owners={[o]} />
              <span className="min-w-0 flex-1 truncate">
                <span className="text-muted-foreground">{o.league} · </span>
                <span className="font-semibold text-foreground">{o.mine ? "Your team" : o.team}</span>
                {o.rival ? <span className="text-destructive"> · your opponent this week</span> : null}
              </span>
              {o.teamId ? <Link to="/roster" search={{ team: o.teamId, league: o.leagueId } as never} className="shrink-0 font-semibold text-primary">Roster</Link> : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">Not on a team in your leagues.</p>
      )}
    </div>
  );
}

/** The admin preview switch, kept on this device. */
export const FEED_V2_KEY = "bb-feed-v2-preview";
export function readFeedV2(): boolean {
  try { return localStorage.getItem(FEED_V2_KEY) === "1"; } catch { return false; }
}
export function writeFeedV2(on: boolean) {
  try { if (on) localStorage.setItem(FEED_V2_KEY, "1"); else localStorage.removeItem(FEED_V2_KEY); } catch { /* storage off */ }
}
