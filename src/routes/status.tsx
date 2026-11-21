import { WorldToggle } from "@/components/live/world-toggle";
import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown, ClipboardList, HeartPulse, ListFilter, PersonStanding, Search, Users, X } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { sportPrefsQuery } from "@/lib/sports-scores-queries";

import { APP_NAME } from "@/lib/app-config";
import { sportConfig, type SportKey } from "@/lib/sports-config";
import { getMyStatusRoster } from "@/lib/status-board.functions";
import { statusBoardQuery, statusExtrasQuery } from "@/lib/status-queries";
import { StatusBodySheet } from "@/components/status/status-body-sheet";
import { Thumb } from "@/components/status/thumb";
import { matchInjury } from "@/lib/injury-library";
import { injuryOutlook, plainRead } from "@/lib/injury-outlook";
import { OutlookBar } from "@/components/status/injury-detail";
import { LEVEL_LABEL, LEVEL_ORDER, STATUS_SPORTS, isCollegeStatusSport, isJustUpdated, isStatusSport, levelTone, returnLabel, type NextGame, type StatusEntry, type StatusExtra } from "@/lib/status-board";

// Only leagues with a real injury feed — no tabs that can never show anything.
const BOARD_SPORTS = STATUS_SPORTS.map((k) => sportConfig(k));

export const Route = createFileRoute("/status")({
  validateSearch: (s: Record<string, unknown>) => ({
    sport: (isStatusSport(s["sport"]) ? s["sport"] : "nfl") as SportKey,
    group: (s["group"] === "team" ? "team" : "status") as "team" | "status",
    player: typeof s["player"] === "string" ? (s["player"] as string).slice(0, 24) : undefined,
  }),
  loaderDeps: ({ search }) => ({ sport: search.sport }),
  // Start pulling the report the moment a Status link is touched, not after the screen mounts.
  loader: ({ context, deps }) => {
    if (typeof window === "undefined") return;
    void context.queryClient.prefetchQuery(statusBoardQuery(deps.sport));
    void context.queryClient.prefetchQuery(statusExtrasQuery(deps.sport));
  },
  head: () => ({
    meta: [
      { title: `Status — Injury Report | ${APP_NAME}` },
      { name: "description", content: "Every notable injury and player status across the NFL, NBA, MLB, NHL and college." },
      { property: "og:title", content: `Status — Injury Report | ${APP_NAME}` },
      { property: "og:description", content: "Who's out, doubtful or questionable in every sport, updated through the day." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StatusPage,
});

const TONE = {
  red: "border-destructive/40 bg-destructive/15 text-destructive",
  orange: "border-warning/40 bg-warning/15 text-warning",
  yellow: "border-primary/30 bg-primary/10 text-primary",
} as const;

function ago(iso: string) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 60) return `${Math.max(1, m)}m ago`;
  if (m < 1440) return `${Math.round(m / 60)}h ago`;
  return new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function StatusPage() {
  const { sport, group, player } = Route.useSearch();
  const navigate = useNavigate({ from: "/status" });
  const q = useQuery(statusBoardQuery(sport));
  const allRows = q.data?.rows ?? [];
  const { user } = useAuth();
  const mineQ = useQuery({
    queryKey: ["status-my-roster", sport, user?.id ?? ""],
    queryFn: () => getMyStatusRoster({ data: { sport } }),
    enabled: Boolean(user),
    staleTime: 10 * 60_000,
  });
  const prefs = useQuery({ ...sportPrefsQuery, enabled: Boolean(user) });
  const myIds = useMemo(() => new Set(mineQ.data?.ids ?? []), [mineQ.data]);
  const favTeams = useMemo(() => new Set(((prefs.data?.favorites?.[sport] ?? []) as string[]).map((c) => c.toUpperCase())), [prefs.data, sport]);
  const myCount = allRows.filter((r) => myIds.has(r.athleteId)).length;
  const teamCount = allRows.filter((r) => favTeams.has((r.teamCode ?? "").toUpperCase())).length;
  const [scope, setScope] = useState<"all" | "players" | "teams">("all");
  const [level, setLevel] = useState<"any" | "out" | "doubtful" | "gtd" | "new">("any");
  const [sortBy, setSortBy] = useState<"status" | "rostered" | "recent">("status");
  const [term, setTerm] = useState("");
  useEffect(() => setTerm(""), [sport]);
  const needle = term.trim().toLowerCase();
  const activeScope = scope === "players" && myCount === 0 ? "all" : scope === "teams" && teamCount === 0 ? "all" : scope;
  const rows = useMemo(() => allRows.filter((r) => {
    if (activeScope === "players" && !myIds.has(r.athleteId)) return false;
    if (activeScope === "teams" && !favTeams.has((r.teamCode ?? "").toUpperCase())) return false;
    if (needle && !`${r.name} ${r.teamName} ${r.teamCode} ${r.position} ${r.reason}`.toLowerCase().includes(needle)) return false;
    if (level === "out") return r.level === "out";
    if (level === "doubtful") return r.level === "doubtful";
    if (level === "gtd") return r.level !== "out" && r.level !== "doubtful";
    if (level === "new") return isJustUpdated(r.updated);
    return true;
  }), [allRows, activeScope, myIds, favTeams, level, needle]);
  const xq = useQuery(statusExtrasQuery(sport));
  const extras: Record<string, StatusExtra> = xq.data?.extras ?? {};
  const games: Record<string, NextGame> = xq.data?.games ?? {};
  const returning = xq.data?.returning ?? [];
  const [bodyRow, setBodyRow] = useState<StatusEntry | null>(null);

  const fresh = useMemo(() => rows.filter((r) => isJustUpdated(r.updated)).sort((a, b) => b.updated.localeCompare(a.updated)), [rows]);
  const news = useMemo(() => {
    const score = (r: StatusEntry) => (extras[r.athleteId]?.rostered ?? 0) + (r.level === "out" ? 5 : 0);
    const pool = fresh.length ? fresh : rows.filter((r) => r.level === "out");
    return [...pool].sort((a, b) => score(b) - score(a)).slice(0, 8);
  }, [fresh, rows, extras]);
  const groups = useMemo(() => {
    const map = new Map<string, { title: string; logo?: string; rows: StatusEntry[] }>();
    if (group === "status") {
      for (const lvl of LEVEL_ORDER) map.set(lvl, { title: LEVEL_LABEL[lvl], rows: [] });
      for (const r of rows) map.get(r.level)!.rows.push(r);
      const rank = (r: StatusEntry) => (myIds.has(r.athleteId) ? 1000 : 0) + (extras[r.athleteId]?.rostered ?? -1);
      for (const g of map.values()) g.rows.sort((a, b) => sortBy === "recent" ? b.updated.localeCompare(a.updated) : rank(b) - rank(a));
    } else {
      for (const r of [...rows].sort((a, b) => a.teamName.localeCompare(b.teamName))) {
        const g = map.get(r.teamId) ?? { title: r.teamName, logo: r.teamLogo, rows: [] };
        g.rows.push(r);
        map.set(r.teamId, g);
      }
      for (const g of map.values()) g.rows.sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
    }
    if (sortBy !== "status" && group === "status") {
      const all = [...map.values()].flatMap((g) => g.rows);
      all.sort((a, b) => sortBy === "recent" ? b.updated.localeCompare(a.updated) : (extras[b.athleteId]?.rostered ?? -1) - (extras[a.athleteId]?.rostered ?? -1));
      return all.length ? [{ title: sortBy === "recent" ? "Most recent" : "Most rostered", rows: all }] : [];
    }
    return [...map.values()].filter((g) => g.rows.length);
  }, [rows, group, extras, myIds, sortBy]);

  return (
    <main className="min-h-[100dvh] bg-background pb-[max(2rem,var(--safe-bottom))]">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/95 pt-[var(--safe-top)] backdrop-blur">
        <div className="border-b border-border/60 px-2 py-1.5"><WorldToggle /></div>
        <div className="flex items-center gap-2 px-3 pb-2 pt-2">
          <Link to="/start" aria-label="Back" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-destructive/40 bg-destructive/10">
            <HeartPulse className="h-[18px] w-[18px] text-destructive" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-xl uppercase leading-none tracking-tight [html[data-design=premium]_&]:text-[26px]">Status</h1>
            <p className="mt-1 truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Injury report</p>
          </div>
          <div className="flex shrink-0 rounded-lg border border-border bg-surface-2 p-0.5">
            {(["status", "team"] as const).map((g) => (
              <button key={g} type="button" title={`Group by ${g}`} aria-label={`Group by ${g}`} aria-pressed={group === g} onClick={() => void navigate({ search: (p) => ({ ...p, group: g }) })} className={`flex h-8 w-8 items-center justify-center rounded-md ${group === g ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                {g === "status" ? <ListFilter className="h-3.5 w-3.5" /> : <Users className="h-3.5 w-3.5" />}
              </button>
            ))}
          </div>
          <Link to="/status/body" search={{ sport, region: undefined }} className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2.5 text-[11px] font-semibold uppercase text-primary">
            <PersonStanding className="h-4 w-4" /> Body
          </Link>
        </div>
        <nav className="flex gap-1.5 overflow-x-auto px-3 pb-2">
          {BOARD_SPORTS.map((s) => (
            <button key={s.key} type="button" onClick={() => void navigate({ search: (p) => ({ ...p, sport: s.key, player: undefined }) })} className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-bold uppercase ${sport === s.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
              {s.label}
            </button>
          ))}
        </nav>
        {allRows.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto px-3 pb-2 [scrollbar-width:none]">
            {([
              ["all", "All", allRows.length],
              ...(myCount > 0 ? [["players", "My players", myCount]] : []),
              ...(teamCount > 0 ? [["teams", "My teams", teamCount]] : []),
            ] as Array<[typeof scope, string, number]>).map(([k, label, n]) => (
              <button key={k} type="button" aria-pressed={activeScope === k} onClick={() => setScope(k)} className={`h-7 shrink-0 rounded-md border px-2.5 text-[11px] font-semibold ${activeScope === k ? "border-primary bg-primary/12 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}>
                {label} <span className="tabular-nums opacity-70">{n}</span>
              </button>
            ))}
            <span className="mx-0.5 h-4 w-px shrink-0 bg-border" />
            <select aria-label="Filter by status" value={level} onChange={(e) => setLevel(e.target.value as typeof level)} className="h-7 shrink-0 rounded-md border border-border bg-surface-2 px-1.5 text-[11px] font-semibold text-foreground">
              <option value="any">Any status</option><option value="out">Out</option><option value="doubtful">Doubtful</option><option value="gtd">Game-time</option><option value="new">New 24h</option>
            </select>
            <select aria-label="Sort" value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="h-7 shrink-0 rounded-md border border-border bg-surface-2 px-1.5 text-[11px] font-semibold text-foreground">
              <option value="status">Sort: Status</option><option value="rostered">Sort: Rostered %</option><option value="recent">Sort: Newest</option>
            </select>
          </div>
        )}
        {allRows.length > 0 && (
          <div className="px-3 pb-2">
            <label className="flex h-8 items-center gap-2 rounded-lg border border-border bg-surface-2 px-2.5 text-muted-foreground">
              <Search className="h-3.5 w-3.5 shrink-0" />
              <input
                type="search"
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search player, team or injury"
                aria-label="Search the injury report"
                enterKeyHint="search"
                className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
              />
              {term && (
                <button type="button" aria-label="Clear search" onClick={() => setTerm("")} className="-mr-1 rounded p-1">
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
          </div>
        )}
      </header>

      <div className="mx-auto max-w-2xl desk:max-w-4xl px-3 pt-3">
        {q.isLoading ? (
          <div className="space-y-2 pt-2">{[0, 1, 2, 3].map((i) => <div key={i} className="panel h-28 animate-pulse" />)}</div>
        ) : allRows.length > 0 && rows.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">{needle ? `Nobody on the report matches "${term.trim()}"` : activeScope === "players" ? "None of your players match" : activeScope === "teams" ? "None of your teams' players match" : "No players match these filters"}</p>
            <button type="button" onClick={() => { setLevel("any"); setScope("all"); setTerm(""); }} className="mt-3 h-8 rounded-md border border-primary/50 px-3 text-[11px] font-semibold uppercase text-primary">Show everyone</button>
          </div>
        ) : rows.length === 0 ? (
          isCollegeStatusSport(sport) ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              <p className="font-semibold text-foreground">No college injury report available</p>
              <p className="mx-auto mt-1 max-w-xs">Colleges aren't required to publish injury reports, so ESPN doesn't have a list for them. Players will show here when one is posted.</p>
            </div>
          ) : (
            <div className="py-16 text-center text-sm text-muted-foreground"><p className="font-semibold text-foreground">No notable injuries right now</p>{q.dataUpdatedAt ? <p className="mt-1 text-[11px]">Checked {ago(new Date(q.dataUpdatedAt).toISOString())}</p> : null}</div>
          )
        ) : (
          <>
            <div className="mb-4 grid grid-cols-4 gap-1.5">
              {(["out", "doubtful", "questionable", "fresh"] as const).map((k) => {
                const n = k === "fresh" ? fresh.length : k === "questionable" ? rows.filter((r) => r.level !== "out" && r.level !== "doubtful").length : rows.filter((r) => r.level === k).length;
                const tone = k === "out" ? "text-destructive" : k === "fresh" ? "text-primary" : "text-warning";
                return (
                  <div key={k} className="panel px-2 py-2 text-center">
                    <div className={`font-display text-xl leading-none [html[data-design=premium]_&]:text-[30px] ${tone}`}>{n}</div>
                    <div className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{k === "fresh" ? "New 24h" : k === "questionable" ? "Game-time" : LEVEL_LABEL[k]}</div>
                  </div>
                );
              })}
            </div>

            {fresh.length === 0 && (
              <p className="mb-4 rounded-lg border border-border/70 bg-surface-2/60 px-3 py-2 text-[12px] text-muted-foreground">
                <span className="font-semibold text-foreground">No major injury updates in the last 24 hours.</span>
                {q.dataUpdatedAt ? ` Checked ${ago(new Date(q.dataUpdatedAt).toISOString())}.` : ""}
              </p>
            )}
            {activeScope === "all" && level === "any" && !needle && (news.length > 0 || returning.length > 0) && (
              <section className="mb-5">
                <h2 className="mb-2 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Biggest news</h2>
                <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1">
                  {news.map((r) => {
                    const ex = extras[r.athleteId];
                    return (
                      <PlayerLink key={`n-${r.athleteId}`} sport={sport} row={r} className="panel relative flex w-48 shrink-0 flex-col gap-2 overflow-hidden p-3">
                        <span className={`absolute inset-x-0 top-0 h-0.5 ${BAR[levelTone(r.level)]}`} />
                        <span className="flex items-center gap-2">
                          <Headshot row={r} size="h-10 w-10" />
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold">{r.name}</span>
                            <span className="block truncate text-[11px] text-muted-foreground">{[r.position, r.teamCode].filter(Boolean).join(" · ")}</span>
                          </span>
                        </span>
                        {myIds.has(r.athleteId) && <RosterFlag />}
                        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground"><Chip row={r} /> <span className="truncate">{r.reason || "Undisclosed"}</span></span>
                        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{ago(r.updated)}{ex?.rostered != null ? ` · ${ex.rostered}% rostered` : ""}</span>
                      </PlayerLink>
                    );
                  })}
                  {returning.map((b) => (
                    <Link key={`b-${b.athleteId}`} to="/live/player/$sport/$playerId" params={{ sport, playerId: b.athleteId }} search={{ date: undefined }} className="panel relative flex w-48 shrink-0 flex-col gap-2 overflow-hidden p-3">
                      <span className="absolute inset-x-0 top-0 h-0.5 bg-success" />
                      <span className="block truncate text-[13px] font-semibold">{b.name}</span>
                      <span className="text-[11px] text-muted-foreground">{[b.position, b.teamCode].filter(Boolean).join(" · ")}</span>
                      <span className="w-fit rounded border border-success/40 bg-success/15 px-1.5 text-[10px] font-bold uppercase leading-4 text-success">Off report</span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">Missed {daysBetween(b.startedOn, b.returnedOn)} days{b.rostered != null ? ` · ${b.rostered}%` : ""}</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {groups.map((g) => (
              <section key={g.title} className="mb-5">
                <h2 className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  {g.logo && <img src={g.logo} alt="" loading="lazy" decoding="async" className="h-4 w-4 object-contain" />}
                  {g.title} <span className="text-muted-foreground/60">{g.rows.length}</span>
                </h2>
                <div className="space-y-2">
                  {g.rows.map((r) => (
                    <PlayerCard key={`${r.athleteId}-${r.name}`} sport={sport} row={r} ex={extras[r.athleteId]} game={games[r.teamId]} highlight={!!player && player === r.athleteId} mine={myIds.has(r.athleteId)} onBody={() => setBodyRow(r)} />
                  ))}
                </div>
              </section>
            ))}
          </>
        )}
      </div>
      {bodyRow && <StatusBodySheet sport={sport} row={bodyRow} onClose={() => setBodyRow(null)} />}
    </main>
  );
}

/** Fetch the 3D body code on first touch so the sheet opens with it already loading. */
function preloadBody() {
  void import("@/components/status/body-3d").catch(() => null);
}

const BAR = { red: "bg-destructive", orange: "bg-warning", yellow: "bg-primary" } as const;

function daysBetween(a: string, b: string) {
  return Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000));
}

function gameLabel(g: NextGame) {
  const t = Date.parse(g.date);
  const when = Number.isFinite(t) ? new Date(t).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" }) : "";
  return `${g.home ? "vs" : "@"} ${g.opp}${when ? ` · ${when}` : ""}`;
}

/** Chance to play, from the report's own wording only. */
const PLAY_ODDS: Record<StatusEntry["level"], string> = { out: "Won't play", doubtful: "Unlikely", questionable: "Game-time call", dtd: "Day-to-day", limited: "Likely", probable: "Likely" };

function Headshot({ row, size }: { row: StatusEntry; size: string }) {
  return (
    <span className={`${size} shrink-0 overflow-hidden rounded-full border border-border bg-surface-2`}>
      {row.headshot ? <Thumb src={row.headshot} px={48} /> : null}
    </span>
  );
}

function Fact({ label, value, sub }: { label: string; value: string; sub?: string | undefined }) {
  return (
    <div className="min-w-0 rounded-lg bg-surface-2/70 px-2.5 py-1.5">
      <div className="text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{label}</div>
      <div className="truncate text-[12px] font-semibold">{value}</div>
      {sub && <div className="truncate text-[10px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

function RosterFlag() {
  return <span className="inline-flex w-fit items-center gap-0.5 rounded border border-primary/40 bg-primary/12 px-1 text-[9px] font-bold uppercase leading-4 text-primary"><ClipboardList className="h-2.5 w-2.5" />On your roster</span>;
}

function PlayerCard({ sport, row: r, ex, game, highlight, mine, onBody }: { sport: SportKey; row: StatusEntry; ex?: StatusExtra | undefined; game?: NextGame | undefined; highlight: boolean; mine: boolean; onBody: () => void }) {
  const [open, setOpen] = useState(highlight);
  const tone = levelTone(r.level);
  const back = returnLabel(r.returnDate);
  const onDays = ex?.since ? daysBetween(ex.since, new Date().toISOString()) : null;
  const rec = ex?.recovery;
  const entry = matchInjury(r.reason, r.detail);
  const outlook = injuryOutlook({ key: entry?.key ?? null, sport, level: r.level, status: r.status, text: `${r.status} ${r.reason} ${r.detail}`, since: ex?.since ?? null, returnDate: r.returnDate, history: rec ? { low: rec.low, median: rec.median, high: rec.high, cases: rec.cases } : null });
  return (
    <article className={`panel relative overflow-hidden ${highlight ? "ring-2 ring-primary" : ""}`}>
      <span className={`absolute inset-y-0 left-0 w-1 ${BAR[tone]}`} />
      <div className="flex items-start gap-3 py-3 pl-4 pr-3">
        <PlayerLink sport={sport} row={r} className="flex min-w-0 flex-1 items-start gap-3">
          <Headshot row={r} size="h-12 w-12" />
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2">
              <span className="truncate text-[15px] font-semibold">{r.name}</span>
              <Chip row={r} />
            </span>
            <span className="block truncate text-[11px] text-muted-foreground">{[r.position, r.teamCode, r.reason || "Undisclosed"].filter(Boolean).join(" · ")}</span>
            {back ? <span className="mt-0.5 block truncate text-[12px] font-semibold text-foreground">{back}</span>
              : outlook.label && outlook.basis !== "none" ? <span className="mt-0.5 block truncate text-[12px] font-semibold text-foreground">{outlook.label}</span> : null}
            {mine && <span className="mt-1 block"><RosterFlag /></span>}
          </span>
        </PlayerLink>
        <button type="button" aria-label={`Show ${r.name}'s injury on the body`} onPointerDown={preloadBody} onClick={onBody} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-destructive">
          <PersonStanding className={`h-4 w-4 ${matchInjury(r.reason, r.detail) ? "" : "opacity-40"}`} />
        </button>
      </div>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="flex w-full items-center justify-center gap-1 border-t border-border/50 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {open ? "Less" : "Timeline, recovery & fantasy"}<ChevronDown className={`h-3 w-3 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <>
      <div className="mx-3 mb-2 rounded-lg border border-primary/30 bg-primary/[0.06] p-2.5">
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">The read</p>
        <p className="mt-1 text-[13px] leading-snug">{plainRead({ name: r.name, sport, entry, reason: r.reason, outlook, level: r.level, side: r.side })}</p>
      </div>
      <div className="mx-3 mb-2"><OutlookBar outlook={outlook} /></div>
      {r.detail.length > 24 && <p className="line-clamp-3 mx-4 mb-2.5 overflow-hidden text-[12px] leading-snug text-muted-foreground"><span className="font-semibold">Report:</span> {r.detail}</p>}
      <div className="grid grid-cols-2 gap-1.5 px-3 pb-3">
        <Fact label="Next game" value={game ? gameLabel(game) : "—"} sub={PLAY_ODDS[r.level]} />
        <Fact label="Timeline" value={onDays != null ? (onDays === 0 ? "Listed today" : `On report ${onDays}d`) : "—"} sub={r.updated ? `Updated ${ago(r.updated)}` : undefined} />
        <Fact label="Our past cases" value={rec ? `~${rec.median} ${rec.median === 1 ? "wk" : "wks"}` : "—"} sub={rec ? `${rec.low}–${rec.high} wks · ${rec.cases} cases${rec.playedThrough != null ? ` · ${rec.playedThrough}% played` : ""}` : "Not enough past cases"} />
        <Fact
          label="Fantasy"
          value={ex?.rostered != null ? `${ex.rostered}% rostered${ex.rosteredChange ? ` (${ex.rosteredChange > 0 ? "+" : ""}${ex.rosteredChange})` : ""}` : "—"}
          sub={ex?.fillIn ? `Next up: ${ex.fillIn.name}${ex.fillIn.rostered != null ? ` · ${ex.fillIn.rostered}%` : ""}` : ex?.proj != null ? `${ex.proj} proj pts` : undefined}
        />
      </div>
      </>}
    </article>
  );
}
function Chip({ row }: { row: StatusEntry }) {
  return <span className={`rounded border px-1.5 text-[10px] font-bold uppercase leading-4 ${TONE[levelTone(row.level)]}`}>{LEVEL_LABEL[row.level]}</span>;
}

function PlayerLink({ sport, row, className, children }: { sport: SportKey; row: StatusEntry; className: string; children: React.ReactNode }) {
  if (!row.athleteId) return <div className={className}>{children}</div>;
  return (
    <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId }} search={{ date: undefined }} className={className}>
      {children}
    </Link>
  );
}
