import { useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, HeartPulse, ListFilter, PersonStanding, Users } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { SPORTS, isSportKey, type SportKey } from "@/lib/sports-config";
import { getStatusBoardData } from "@/lib/status-board.functions";
import { StatusBodySheet } from "@/components/status/status-body-sheet";
import { matchInjury } from "@/lib/injury-library";
import { LEVEL_LABEL, LEVEL_ORDER, isJustUpdated, levelTone, returnLabel, type StatusEntry } from "@/lib/status-board";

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
  const [bodyRow, setBodyRow] = useState<StatusEntry | null>(null);

  const fresh = useMemo(() => rows.filter((r) => isJustUpdated(r.updated)).sort((a, b) => b.updated.localeCompare(a.updated)), [rows]);
  const groups = useMemo(() => {
    const map = new Map<string, { title: string; logo?: string; rows: StatusEntry[] }>();
    if (group === "status") {
      for (const lvl of LEVEL_ORDER) map.set(lvl, { title: LEVEL_LABEL[lvl], rows: [] });
      for (const r of rows) map.get(r.level)!.rows.push(r);
    } else {
      for (const r of [...rows].sort((a, b) => a.teamName.localeCompare(b.teamName))) {
        const g = map.get(r.teamId) ?? { title: r.teamName, logo: r.teamLogo, rows: [] };
        g.rows.push(r);
        map.set(r.teamId, g);
      }
      for (const g of map.values()) g.rows.sort((a, b) => LEVEL_ORDER.indexOf(a.level) - LEVEL_ORDER.indexOf(b.level));
    }
    return [...map.values()].filter((g) => g.rows.length);
  }, [rows, group]);

  return (
    <main className="min-h-[100dvh] bg-background pb-[max(2rem,var(--safe-bottom))]">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/95 pt-[var(--safe-top)] backdrop-blur">
        <div className="flex items-center gap-2.5 px-3 pb-2 pt-2">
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
              <button key={g} type="button" title={`Group by ${g}`} aria-label={`Group by ${g}`} aria-pressed={group === g} onClick={() => void navigate({ search: (p) => ({ ...p, group: g }) })} className={`flex h-7 w-7 items-center justify-center rounded-md ${group === g ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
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
          <p className="py-10 text-center text-sm text-muted-foreground">Loading report…</p>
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
            {fresh.length > 0 && (
              <section className="mb-4">
                <h2 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Just updated · {fresh.length}</h2>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {fresh.slice(0, 20).map((r) => (
                    <PlayerLink key={`f-${r.athleteId}-${r.name}`} sport={sport} row={r} className="panel flex w-40 shrink-0 flex-col gap-1 p-2.5">
                      <span className="truncate text-[13px] font-semibold">{r.name}</span>
                      <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                        <Chip row={r} /> {r.teamCode} · {ago(r.updated)}
                      </span>
                      {returnLabel(r.returnDate) && <span className="truncate text-[11px] font-semibold">{returnLabel(r.returnDate).replace("Expected back", "Back")}</span>}
                    </PlayerLink>
                  ))}
                </div>
              </section>
            )}
            {groups.map((g) => (
              <section key={g.title} className="mb-4">
                <h2 className="mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  {g.logo && <img src={g.logo} alt="" className="h-4 w-4 object-contain" />}
                  {g.title} <span className="text-muted-foreground/60">{g.rows.length}</span>
                </h2>
                <div className="panel divide-y divide-border/60 overflow-hidden">
                  {g.rows.map((r) => (
                    <div key={`${r.athleteId}-${r.name}`} className={`flex items-center ${player && player === r.athleteId ? "bg-primary/10" : ""}`}>
                    <PlayerLink sport={sport} row={r} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-3">
                      <span className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-surface-2">
                        {r.headshot && <img src={r.headshot} alt="" className="h-full w-full object-cover" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14px] font-semibold">{r.name}</span>
                        {returnLabel(r.returnDate) && (
                          <span className="block truncate text-[12px] font-semibold text-foreground/90">{returnLabel(r.returnDate)}</span>
                        )}
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {[r.position, r.teamCode, r.reason].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-0.5">
                        <Chip row={r} />
                        {r.updated && <span className="text-[10px] text-muted-foreground">{ago(r.updated)}</span>}
                      </span>
                    </PlayerLink>
                    <button type="button" aria-label={`Show ${r.name}'s injury on the body`} onClick={() => setBodyRow(r)} className="ml-1 mr-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-destructive">
                      <PersonStanding className={`h-4 w-4 ${matchInjury(r.reason, r.detail) ? "" : "opacity-40"}`} />
                    </button>
                    </div>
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
