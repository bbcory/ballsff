/**
 * League menu rework, phases 3-5 (Dec 11, 2026; plan https://claude.ai/artifact/BfcioAGe1a6fog75qm1SzY).
 *
 *   StandingTile / WaiversTile / CapTile   small live tiles in the HomeTile shape. Each hides when it
 *                                          has nothing to say. On Home (beside the playoff race, 1.01
 *                                          race and trade deadline tiles) and in the League menu.
 *   ThisWeekTiles                          the League menu's "This week" block: those tiles together.
 *   ShortcutChips                          a row of chips to menu screens, by menu key, so a shortcut
 *                                          always carries the same name and icon as the menu entry.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { HomeTile } from "@/components/league/home/home-tile";
import { PickRaceTile } from "@/components/dynasty/pick-race";
import { PlayoffRaceTile } from "@/components/league/playoff-mode";
import { TradeDeadlineTile } from "@/components/league/trade-deadline";
import { useLeagueMenuSections } from "@/components/league/league-menu-shared";
import { useActiveLeague } from "@/lib/active-league";
import { capSheetQuery } from "@/lib/dynasty-queries";
import { leagueBundleQuery, leagueSettingsQuery, leagueWaiversQuery, standingsQuery } from "@/lib/engine-queries";
import { standingLine } from "@/lib/league-pulse";

export function StandingTile({ leagueId, myTeamId }: { leagueId: string | null; myTeamId: string | null }) {
  const q = useQuery(standingsQuery(leagueId));
  const d = q.data as { standings?: { id: string; wins: number; losses: number; ties: number; roto?: unknown }[]; field?: number } | undefined;
  const settings = useQuery(leagueSettingsQuery(leagueId));
  const line = standingLine(d?.standings ?? [], myTeamId, d?.field ?? settings.data?.settings?.schedule?.playoff_teams ?? 0);
  if (!line) return null;
  return <HomeTile to="/standings" label="Standings" value={line.record} tone={line.inField ? "text-success" : ""} sub={line.sub} />;
}

export function WaiversTile({ leagueId, myTeamId }: { leagueId: string | null; myTeamId: string | null }) {
  const q = useQuery(leagueWaiversQuery(leagueId));
  const pending = (q.data?.claims ?? []).filter((c) => c.status === "pending" && c.teamId === myTeamId).length;
  if (!pending) return null;
  return <HomeTile to="/waivers" label="Waivers" value={String(pending)} sub={`claim${pending === 1 ? "" : "s"} pending`} />;
}

export function CapTile({ leagueId }: { leagueId: string | null }) {
  const settings = useQuery(leagueSettingsQuery(leagueId));
  const on = Boolean(settings.data?.settings?.dynasty?.contractsEnabled) && (settings.data?.settings?.format === "dynasty" || settings.data?.settings?.format === "keeper");
  const q = useQuery(capSheetQuery(leagueId, null, on));
  const t = on && q.data?.enabled ? q.data.team : null;
  if (!t) return null;
  const expiring = t.rows.filter((r) => r.status === "expiring").length;
  return <HomeTile to="/dynasty" search={{ tab: "cap" }} label="Cap room" value={t.room < 0 ? `-$${-t.room}` : `$${t.room}`} tone={t.room < 0 ? "text-destructive" : "text-dynasty"} sub={expiring ? `${expiring} contract${expiring === 1 ? "" : "s"} expiring` : `$${t.used} used`} />;
}

/** The League menu's "This week" block. Renders nothing at all when no tile applies. */
export function ThisWeekTiles() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const myTeamId = bundle.data?.myTeamId ?? null;
  const football = (activeLeague?.sport ?? "nfl") === "nfl";
  if (!activeLeagueId) return null;
  return (
    <div className="[&:has(.tiles:empty)]:hidden">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">This week</p>
      <div className="tiles grid grid-cols-2 gap-2 [&>*]:border [&>*]:border-primary/30">
        <StandingTile leagueId={activeLeagueId} myTeamId={myTeamId} />
        {!activeLeague?.isKnockout && !activeLeague?.isPlayoff && <PlayoffRaceTile leagueId={activeLeagueId} myTeamId={myTeamId} />}
        {activeLeague?.isDynasty && football && <PickRaceTile leagueId={activeLeagueId} myTeamId={myTeamId} />}
        <WaiversTile leagueId={activeLeagueId} myTeamId={myTeamId} />
        <CapTile leagueId={activeLeagueId} />
        <TradeDeadlineTile leagueId={activeLeagueId} />
      </div>
    </div>
  );
}

/** Chips to menu screens by key. Keys this league's menu doesn't have are skipped, so one list works for every league type. */
export function ShortcutChips({ keys, className = "" }: { keys: string[]; className?: string }) {
  const { sections } = useLeagueMenuSections();
  const by = new Map(sections.flatMap((s) => s.items).map((i) => [i.key, i]));
  const items = keys.flatMap((k) => (by.has(k) ? [by.get(k)!] : []));
  if (!items.length) return null;
  return (
    <nav aria-label="Related screens" className={`-mx-1 flex gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${className}`}>
      {items.map((item) => (
        <Link key={item.key} to={item.to} {...(item.search ? { search: item.search as never } : {})} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 text-[12px] font-semibold active:bg-card">
          <item.icon className="h-3.5 w-3.5 text-primary" />{item.label}
        </Link>
      ))}
    </nav>
  );
}
