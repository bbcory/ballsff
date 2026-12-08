/**
 * Scouting hub home: the gold menu (plan: Claude doc "BB Sports — Dynasty Scouting Hub Plan",
 * Phase 1). Shown on the Trades tab of a football dynasty league while lib/scouting-hub
 * hubState says scouting. One phone screen: your picks, then one row per section, each with a
 * live line so the menu says something before it is tapped. Rookie Board, My Picks and
 * Teams are the hub's own screens (rookie-board.tsx, my-picks.tsx); the other rows open the existing Prospects and league mock screens
 * until their sections are built (Phases 3 to 6).
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowLeftRight, CalendarDays, ChevronRight, ClipboardList, Flag, History, ListOrdered, Swords, Users, X, type LucideIcon } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { dynastyOverviewQuery, hubLeagueQuery, rookieFitQuery } from "@/lib/dynasty-queries";
import { myProspectsQuery, prospectBoardQuery, prospectsHomeQuery } from "@/lib/prospects.functions";
import { commonNeed, pickChip } from "@/lib/scouting-hub";

type OverviewPick = { id: string; season: number; round: number; slot: number | null; projectedSlot?: number | null; originalTeamId: string; currentTeamId: string; used: boolean };
const NOTE_KEY = "bb-hub-note-seen";

export function ScoutingHubHome({ incomingOffers, onTrades }: { incomingOffers: number; onTrades: (() => void) | null }) {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const myTeamId = activeLeague?.myTeamId ?? null;
  const home = useQuery(prospectsHomeQuery("nfl"));
  const board = useQuery(prospectBoardQuery("nfl"));
  const overview = useQuery(dynastyOverviewQuery(activeLeagueId));
  const fit = useQuery(rookieFitQuery(activeLeagueId));
  const league = useQuery(hubLeagueQuery(activeLeagueId));
  const year = home.data?.year ?? board.data?.year ?? 0;
  const mine = useQuery({ ...myProspectsQuery("nfl", year), enabled: year > 0 });
  const [note, setNote] = useState(() => { try { return !localStorage.getItem(NOTE_KEY); } catch { return false; } });
  const dismiss = () => { setNote(false); try { localStorage.setItem(NOTE_KEY, "1"); } catch { /* storage unavailable */ } };

  const viaOf = useMemo(() => new Map((league.data?.mine ?? []).flatMap((m) => (m.from ? [[m.pickId, m.from] as const] : []))), [league.data]);
  // This class's picks that you hold, in draft order; a pick from another team names it.
  const picks = useMemo(() => {
    const d = overview.data as unknown as { enabled?: boolean; picks?: OverviewPick[] } | undefined;
    if (!d?.enabled || !d.picks || !myTeamId) return [];
    const open = d.picks.filter((k) => !k.used && k.currentTeamId === myTeamId);
    const first = open.length ? Math.min(...open.map((k) => k.season)) : 0;
    return open
      .filter((k) => k.season === first)
      .sort((a, b) => a.round - b.round || (a.slot ?? a.projectedSlot ?? 99) - (b.slot ?? b.projectedSlot ?? 99))
      .map((k) => ({ id: k.id, season: k.season, label: pickChip(k), from: viaOf.get(k.id) ?? null }));
  }, [overview.data, myTeamId, viaOf]);

  const top = useMemo(() => {
    const rows = (board.data?.rows ?? []) as { name: string; pos: string; rank?: number | null; grade?: { rank: number } | null }[];
    return rows.find((r) => r.grade?.rank === 1) ?? rows.find((r) => r.rank === 1) ?? null;
  }, [board.data]);
  const nextPick = league.data?.mine[0] ?? null;
  const need = league.data ? commonNeed(league.data.teams) : null;
  const fitTop = fit.data?.rows.find((r) => r.rank.league === 1) ?? null;
  const riser = home.data?.risers?.[0] ?? null;
  const faller = home.data?.fallers?.[0] ?? null;
  const ranked = mine.data?.board.length ?? 0;
  const starred = mine.data?.watch.length ?? 0;

  const rows: { key: string; icon: LucideIcon; title: string; line: string; to: string; search: Record<string, string> }[] = [
    { key: "picks", icon: Flag, title: "My Picks", line: nextPick ? (nextPick.targets[0] ? `${nextPick.label} next. ${nextPick.targets[0].name} should be there.` : `${nextPick.label} is your next pick`) : picks.length ? `${picks[0]!.label} is your next pick` : "Where you pick and who should be there", to: "/trades", search: { hub: "picks" } },
    { key: "board", icon: ListOrdered, title: "Rookie Board", line: fitTop ? `Top for this league: ${fitTop.name}, ${fitTop.pos}` : top ? `Top of the class: ${top.name}, ${top.pos}` : "The class ranked for this league and your team", to: "/trades", search: { hub: "board" } },
    { key: "mock", icon: Swords, title: "Mock Draft", line: "Your league's rookie draft and the NFL mock", to: "/scouting", search: { ...(activeLeagueId ? { league: activeLeagueId } : {}), tab: "rookie-mock" } },
    { key: "week", icon: CalendarDays, title: "This Week", line: riser || faller ? [riser && `Up: ${riser.name}`, faller && `Down: ${faller.name}`].filter(Boolean).join(" · ") : "Who moved up and down the board", to: "/prospects", search: { tab: "stock" } },
    { key: "teams", icon: Users, title: "Teams", line: need ? `${need.teams} of ${league.data!.teams.length} teams are short at ${need.pos}` : "Every team's picks and needs", to: "/trades", search: { hub: "teams" } },
    { key: "mine", icon: ClipboardList, title: "My Board", line: ranked || starred ? [ranked && `${ranked} ranked`, starred && `${starred} starred`].filter(Boolean).join(" · ") : "Start your own ranking", to: "/prospects", search: { tab: "mine" } },
    { key: "past", icon: History, title: "Class History", line: "How past classes like this one turned out", to: "/prospects", search: { tab: "past" } },
  ];

  return (
    <div className="space-y-3">
      {note && (
        <div className="panel flex items-start gap-2 border-primary/40 p-3">
          <p className="min-w-0 flex-1 text-[12px] leading-snug text-muted-foreground"><span className="font-bold text-foreground">This tab is Scouting until your rookie draft is done.</span> {onTrades ? "Trades is one tap away on the switch above." : "The Trades switch comes back when trading reopens. Past trades are in the League menu."}</p>
          <button type="button" aria-label="Dismiss" onClick={dismiss} className="-m-1 shrink-0 p-1 text-muted-foreground"><X className="h-4 w-4" /></button>
        </div>
      )}
      {incomingOffers > 0 && onTrades && (
        <button type="button" onClick={onTrades} className="panel flex w-full items-center gap-3 p-3 text-left">
          <ArrowLeftRight className="h-4 w-4 shrink-0 text-primary" />
          <span className="min-w-0 flex-1 text-sm font-semibold">{incomingOffers} trade {incomingOffers === 1 ? "offer" : "offers"} waiting on you</span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </button>
      )}
      <header className="relative overflow-hidden rounded-2xl border border-primary/40 bg-[image:var(--gradient-trade-hq)] p-3.5">
        <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-primary">{activeLeague?.name ?? "Dynasty"}</p>
        <h1 className="font-display text-2xl uppercase leading-none [html[data-design=premium]_&]:text-[34px]">Scouting</h1>
        <p className="mt-1 text-[11px] text-muted-foreground">{year ? `${year} rookie class` : "The rookie class"}{home.data?.count ? ` · ${home.data.count} prospects` : ""}</p>
        {picks.length > 0 ? (
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {picks.map((k) => (
              <span key={k.id} className="rounded-lg border border-primary/50 bg-primary/10 px-2 py-1 text-center leading-none">
                <span className="block font-display text-[15px] tabular-nums text-primary">{k.label}</span>
                {k.from && <span className="mt-0.5 block text-[8px] font-bold uppercase tracking-wide text-muted-foreground">via {k.from}</span>}
              </span>
            ))}
          </div>
        ) : overview.data ? (
          <p className="mt-2 text-[11px] text-muted-foreground">You don't hold a pick in the next rookie draft.</p>
        ) : null}
      </header>
      <nav className="overflow-hidden rounded-2xl border border-border bg-card">
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.key}>
              <Link to={r.to as never} search={r.search as never} className="flex items-center gap-3 px-3 py-3 transition-colors active:bg-surface-2">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary/10 text-primary"><r.icon className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-lg uppercase leading-none">{r.title}</span>
                  <span className="mt-1 block truncate text-[11px] text-muted-foreground">{r.line}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-primary/70" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
