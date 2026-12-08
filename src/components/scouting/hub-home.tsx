/**
 * Scouting hub home: the gold menu (plan: Claude doc "BB Sports — Dynasty Scouting Hub Plan",
 * Phase 1). Shown on the Trades tab of a football dynasty league while lib/scouting-hub
 * hubState says scouting. Your picks and roster rooms, the top of your board, one row per section (each with a
 * live line so the menu says something before it is tapped), then the week's movers. Rookie Board, My Picks and
 * Teams are the hub's own screens (rookie-board.tsx, my-picks.tsx); the other rows open the existing Prospects and league mock screens
 * until their sections are built (Phases 3 to 6).
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowLeftRight, ArrowUp, CalendarDays, ChevronRight, ClipboardList, Flag, History, ListOrdered, Swords, Users, X, type LucideIcon } from "lucide-react";

import { Headshot } from "@/components/draft-night/parts";
import { useActiveLeague } from "@/lib/active-league";
import { FIT_POS } from "@/lib/rookie-fit";
import { dynastyOverviewQuery, hubLeagueQuery, rookieFitQuery } from "@/lib/dynasty-queries";
import { myProspectsQuery, prospectBoardQuery, prospectsHomeQuery } from "@/lib/prospects.functions";
import { commonNeed, pickChip } from "@/lib/scouting-hub";

type OverviewPick = { id: string; season: number; round: number; slot: number | null; projectedSlot?: number | null; originalTeamId: string; currentTeamId: string; used: boolean };
const NOTE_KEY = "bb-hub-note-seen";

export function ScoutingHubHome({ incomingOffers, onTrades, standalone = false }: { incomingOffers: number; onTrades: (() => void) | null; standalone?: boolean }) {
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
  const rooms = league.data?.teams.find((t) => t.mine)?.rooms ?? null;
  const rules = fit.data?.rules;
  const ruleLine = rules ? [rules.superflex ? "Superflex" : "One quarterback", rules.ppr >= 0.9 ? "full point per catch" : rules.ppr <= 0.1 ? "no points per catch" : "half point per catch", rules.tePremium > 0 ? `TE premium +${rules.tePremium}` : null, `${rules.teams} teams`].filter(Boolean).join(" · ") : "";
  const targets = [...(fit.data?.rows ?? [])].sort((a, b) => a.rank.mine - b.rank.mine).slice(0, 8);
  const movers = [...(home.data?.risers ?? []).slice(0, 3).map((m) => ({ ...m, up: true })), ...(home.data?.fallers ?? []).slice(0, 3).map((m) => ({ ...m, up: false }))];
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
    { key: "mock", icon: Swords, title: "Mock Draft", line: league.data?.order.length ? `Run your ${league.data.order.length}-pick rookie draft, or make your own picks` : "Run your league's rookie draft", to: "/trades", search: { hub: "mock" } },
    { key: "week", icon: CalendarDays, title: "This Week", line: riser || faller ? [riser && `Up: ${riser.name}`, faller && `Down: ${faller.name}`].filter(Boolean).join(" · ") : "Games coming up, last game lines, who moved", to: "/trades", search: { hub: "week" } },
    { key: "teams", icon: Users, title: "Teams", line: need ? `${need.teams} of ${league.data!.teams.length} teams are short at ${need.pos}` : "Every team's picks and needs", to: "/trades", search: { hub: "teams" } },
    { key: "mine", icon: ClipboardList, title: "My Board", line: ranked || starred ? [ranked && `${ranked} ranked`, starred && `${starred} starred`].filter(Boolean).join(" · ") : "Start your own ranking", to: "/trades", search: { hub: "mine" } },
    { key: "past", icon: History, title: "Class History", line: "How past classes like this one turned out", to: "/trades", search: { hub: "past" } },
  ];

  return (
    <div className="space-y-3">
      {note && !standalone && (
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
        {rooms && (
          <div className="mt-2.5 grid grid-cols-4 gap-1.5">
            {FIT_POS.map((pos) => {
              const r = rooms[pos];
              return (
                <div key={pos} className={`rounded-lg border px-1 py-1 text-center ${r.state === "thin" ? "border-destructive/50 bg-destructive/10 text-destructive" : r.state === "full" ? "border-success/40 bg-success/10 text-success" : "border-border bg-background/40 text-foreground/80"}`}>
                  <p className="text-[9px] font-black leading-none">{pos}</p>
                  <p className="mt-0.5 font-display text-[15px] leading-none">{r.state === "thin" ? "Short" : r.state === "full" ? "Deep" : "Set"}</p>
                </div>
              );
            })}
          </div>
        )}
        {ruleLine && <p className="mt-2 text-[10px] text-muted-foreground">{ruleLine}</p>}
      </header>
      {targets.length > 0 && (
        <section>
          <p className="mb-1.5 px-1 text-[9px] font-black uppercase tracking-[0.16em] text-primary">Top of your board</p>
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
            {targets.map((t) => (
              <Link key={t.id} to="/trades" search={{ hub: "player", p: t.id } as never} className="w-[104px] shrink-0 rounded-xl border border-border bg-card p-2 text-center active:bg-surface-2">
                <span className="relative mx-auto block h-12 w-12">
                  <Headshot src={t.headshot} name={t.name} className="h-12 w-12 text-sm" />
                  <span className="num absolute -left-1.5 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-black text-primary-foreground">{t.rank.mine}</span>
                </span>
                <span className="mt-1 block truncate text-[12px] font-bold leading-tight">{t.name.split(" ").slice(-1)[0]}</span>
                <span className="block truncate text-[10px] text-muted-foreground">{t.pos} · {t.school}</span>
                <span className={`mt-1 inline-block rounded px-1.5 text-[8px] font-black uppercase leading-4 tracking-wide ${t.tag === "Need" ? "bg-success/15 text-success" : t.tag === "Luxury" ? "bg-destructive/10 text-destructive" : "bg-surface-2 text-muted-foreground"}`}>{t.letter ? `${t.letter} · ` : ""}{t.tag}</span>
              </Link>
            ))}
          </div>
        </section>
      )}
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
      {movers.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-border bg-card">
          <p className="border-b border-border px-3 py-2 text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">Movers in this week's NFL mock</p>
          <ul className="divide-y divide-border">
            {movers.map((m) => {
              const inner = (
                <>
                  {m.up ? <ArrowUp className="h-4 w-4 shrink-0 text-success" /> : <ArrowDown className="h-4 w-4 shrink-0 text-destructive" />}
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{m.name} <span className="font-normal text-muted-foreground">{m.pos}</span></span>
                  <span className="num shrink-0 text-xs text-muted-foreground">pick {m.from} to <span className="font-bold text-foreground">{m.to}</span></span>
                </>
              );
              return (
                <li key={`${m.name}${m.up}`}>
                  {m.prospectId ? <Link to="/trades" search={{ hub: "player", p: m.prospectId } as never} className="flex items-center gap-2 px-3 py-2">{inner}</Link> : <span className="flex items-center gap-2 px-3 py-2">{inner}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
