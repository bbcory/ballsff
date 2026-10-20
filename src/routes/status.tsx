import { WorldToggle } from "@/components/live/world-toggle";
import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, HeartPulse, ListFilter, PersonStanding, Users } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { SPORTS, isSportKey, type SportKey } from "@/lib/sports-config";
import { getStatusBoardData, getStatusExtrasData } from "@/lib/status-board.functions";
import { StatusBodySheet } from "@/components/status/status-body-sheet";
import { matchInjury } from "@/lib/injury-library";
import { LEVEL_LABEL, LEVEL_ORDER, isJustUpdated, levelTone, returnLabel, type NextGame, type StatusEntry, type StatusExtra } from "@/lib/status-board";

const BOARD_SPORTS = SPORTS.filter((s) => s.key !== "ufc" && s.key !== "soccer");

export const Route = createFileRoute("/status")({
  validateSearch: (s: Record<string, unknown>) => ({
    sport: (isSportKey(s["sport"]) ? s["sport"] : "nfl") as SportKey,
    group: (s["group"] === "team" ? "team" : "status") as "team" | "status",
    player: typeof s["player"] === "string" ? (s["player"] as string).slice(0, 24) : undefined,
  }),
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
  const q = useQuery({
    queryKey: ["status-board", sport],
    queryFn: () => getStatusBoardData({ data: { sport } }),
    staleTime: 5 * 60_000,
  });
  const rows = q.data?.rows ?? [];
  const xq = useQuery({
    queryKey: ["status-extras", sport],
    queryFn: () => getStatusExtrasData({ data: { sport } }),
    staleTime: 5 * 60_000,
  });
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
      const rank = (r: StatusEntry) => extras[r.athleteId]?.rostered ?? -1;
      for (const g of map.values()) g.rows.sort((a, b) => rank(b) - rank(a));
    } else {
      for (const r of [...rows].sort((a, b) => a.teamName.localeCompare(b.teamName))) {
        const g = map.get(r.teamId) ?? { title: r.teamName, logo: r.teamLogo, rows: [] };
        g.rows.push(r);
        map.set(r.teamId, g);
      }
      for (const g of map.values()) g.rows.sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
    }
    return [...map.values()].filter((g) => g.rows.length);
  }, [rows, group, extras]);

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
            <h1 className="truncate font-display text-xl uppercase leading-none tracking-tight">Status</h1>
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


      </header>

      <div className="mx-auto max-w-2xl px-3 pt-3">
        {q.isLoading ? (
          <div className="space-y-2 pt-2">{[0, 1, 2, 3].map((i) => <div key={i} className="panel h-28 animate-pulse" />)}</div>
        ) : rows.length === 0 ? (
          sport === "ncaaf" || sport === "ncaam" || sport === "ncaaw" ? (
            <div className="py-16 text-center text-sm text-muted-foreground">
              <p className="font-semibold text-foreground">No college injury report available</p>
              <p className="mx-auto mt-1 max-w-xs">Colleges aren't required to publish injury reports, so ESPN doesn't have a list for them. Players will show here when one is posted.</p>
            </div>
          ) : (
            <p className="py-16 text-center text-sm text-muted-foreground">No notable injuries right now.</p>
          )
        ) : (
          <>
            <div className="mb-4 grid grid-cols-4 gap-1.5">
              {(["out", "doubtful", "questionable", "fresh"] as const).map((k) => {
                const n = k === "fresh" ? fresh.length : k === "questionable" ? rows.filter((r) => r.level !== "out" && r.level !== "doubtful").length : rows.filter((r) => r.level === k).length;
                const tone = k === "out" ? "text-destructive" : k === "fresh" ? "text-primary" : "text-warning";
                return (
                  <div key={k} className="panel px-2 py-2 text-center">
                    <div className={`font-display text-xl leading-none ${tone}`}>{n}</div>
                    <div className="mt-1 text-[9px] font-bold uppercase tracking-[0.14em] text-muted-foreground">{k === "fresh" ? "New 24h" : k === "questionable" ? "Game-time" : LEVEL_LABEL[k]}</div>
                  </div>
                );
              })}
            </div>

            {(news.length > 0 || returning.length > 0) && (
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
                  {g.logo && <img src={g.logo} alt="" className="h-4 w-4 object-contain" />}
                  {g.title} <span className="text-muted-foreground/60">{g.rows.length}</span>
                </h2>
                <div className="space-y-2">
                  {g.rows.map((r) => (
                    <PlayerCard key={`${r.athleteId}-${r.name}`} sport={sport} row={r} ex={extras[r.athleteId]} game={games[r.teamId]} highlight={!!player && player === r.athleteId} onBody={() => setBodyRow(r)} />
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
      {row.headshot ? <img src={row.headshot} alt="" className="h-full w-full object-cover" /> : null}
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

function PlayerCard({ sport, row: r, ex, game, highlight, onBody }: { sport: SportKey; row: StatusEntry; ex?: StatusExtra | undefined; game?: NextGame | undefined; highlight: boolean; onBody: () => void }) {
  const tone = levelTone(r.level);
  const back = returnLabel(r.returnDate);
  const onDays = ex?.since ? daysBetween(ex.since, new Date().toISOString()) : null;
  const rec = ex?.recovery;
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
            {back && <span className="mt-0.5 block truncate text-[12px] font-semibold text-foreground">{back}</span>}
          </span>
        </PlayerLink>
        <button type="button" aria-label={`Show ${r.name}'s injury on the body`} onClick={onBody} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-destructive">
          <PersonStanding className={`h-4 w-4 ${matchInjury(r.reason, r.detail) ? "" : "opacity-40"}`} />
        </button>
      </div>
      {r.detail.length > 24 && <p className="line-clamp-2 mx-4 mb-2.5 overflow-hidden text-[12px] leading-snug text-muted-foreground">{r.detail}</p>}
      <div className="grid grid-cols-2 gap-1.5 px-3 pb-3">
        <Fact label="Next game" value={game ? gameLabel(game) : "—"} sub={PLAY_ODDS[r.level]} />
        <Fact label="Timeline" value={onDays != null ? (onDays === 0 ? "Listed today" : `On report ${onDays}d`) : "—"} sub={r.updated ? `Updated ${ago(r.updated)}` : undefined} />
        <Fact label="Typical recovery" value={rec ? `~${rec.median} ${rec.median === 1 ? "wk" : "wks"}` : "—"} sub={rec ? `${rec.low}–${rec.high} wks · ${rec.cases} cases${rec.playedThrough != null ? ` · ${rec.playedThrough}% played` : ""}` : "Not enough past cases"} />
        <Fact
          label="Fantasy"
          value={ex?.rostered != null ? `${ex.rostered}% rostered${ex.rosteredChange ? ` (${ex.rosteredChange > 0 ? "+" : ""}${ex.rosteredChange})` : ""}` : "—"}
          sub={ex?.fillIn ? `Next up: ${ex.fillIn.name}${ex.fillIn.rostered != null ? ` · ${ex.fillIn.rostered}%` : ""}` : ex?.proj != null ? `${ex.proj} proj pts` : undefined}
        />
      </div>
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
