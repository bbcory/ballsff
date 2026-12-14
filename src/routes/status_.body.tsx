import { useMemo } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, PersonStanding } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { sportConfig, type SportKey } from "@/lib/sports-config";
import { statusBoardQuery } from "@/lib/status-queries";
import { LEVEL_LABEL, STATUS_SPORTS, isStatusSport } from "@/lib/status-board";
import { injuriesInRegion, matchInjury, sportFamily } from "@/lib/injury-library";
import { REGIONS, REGION_LABEL, type BodyRegion } from "@/lib/injury-regions";
import { BodyViewer } from "@/components/status/body-viewer";
import { Thumb } from "@/components/status/thumb";
import { HBarList } from "@/components/charts/kit";

const BOARD_SPORTS = STATUS_SPORTS.map((k) => sportConfig(k));

export const Route = createFileRoute("/status_/body")({
  validateSearch: (s: Record<string, unknown>) => ({
    sport: (isStatusSport(s["sport"]) ? s["sport"] : "nfl") as SportKey,
    region: (REGIONS as string[]).includes(String(s["region"])) ? (s["region"] as BodyRegion) : undefined,
  }),
  loaderDeps: ({ search }) => ({ sport: search.sport }),
  loader: ({ context, deps }) => {
    if (typeof window === "undefined") return;
    void context.queryClient.prefetchQuery(statusBoardQuery(deps.sport));
    // Start downloading the 3D body while the screen opens.
    void import("@/components/status/body-3d").catch(() => null);
  },
  head: () => ({
    meta: [
      { title: `Injury Body Map | ${APP_NAME}` },
      { name: "description", content: "A 3D body map of where players are hurt right now, with plain-language injury guides." },
      { property: "og:title", content: `Injury Body Map | ${APP_NAME}` },
      { property: "og:description", content: "Tap any body part to see common injuries and who's dealing with them." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BodyPage,
});

function BodyPage() {
  const { sport, region } = Route.useSearch();
  const navigate = useNavigate({ from: "/status/body" });
  const q = useQuery(statusBoardQuery(sport));
  const fam = sportFamily(sport);

  const byRegion = useMemo(() => {
    const m = new Map<BodyRegion, { row: (typeof rows)[number]; key: string | null }[]>();
    const rows = q.data?.rows ?? [];
    for (const r of rows) {
      const hit = matchInjury(r.reason, r.detail);
      if (!hit) continue;
      const list = m.get(hit.region) ?? [];
      list.push({ row: r, key: hit.key });
      m.set(hit.region, list);
    }
    return m;
  }, [q.data]);
  const heat = useMemo(() => {
    const max = Math.max(1, ...[...byRegion.values()].map((l) => l.length));
    return Object.fromEntries([...byRegion].map(([k, l]) => [k, 0.1 + 0.9 * (l.length / max)])) as Partial<Record<BodyRegion, number>>;
  }, [byRegion]);
  const top = [...byRegion].sort((a, b) => b[1].length - a[1].length).slice(0, 6);
  const total = [...byRegion.values()].reduce((n, l) => n + l.length, 0);
  const players = region ? byRegion.get(region) ?? [] : [];
  const select = (r: BodyRegion) => void navigate({ search: (p) => ({ ...p, region: r }), replace: true });

  return (
    <main className="min-h-[100dvh] bg-background pb-[max(2rem,var(--safe-bottom))]">
      <header className="sticky top-0 z-20 border-b border-border/70 bg-background/95 pt-[var(--safe-top)] backdrop-blur">
        <div className="flex items-center gap-2 px-3 pb-2 pt-2">
          <Link to="/status" search={{ sport, group: "status", player: undefined }} aria-label="Back" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-primary/40 bg-primary/10">
            <PersonStanding className="h-[18px] w-[18px] text-primary" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-xl uppercase leading-none tracking-tight">Body map</h1>
            <p className="mt-1 truncate text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Where players are hurt</p>
          </div>
          <span className="flex h-9 min-w-[76px] shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 px-2.5 text-[11px] font-semibold uppercase text-muted-foreground">
            {total ? `${total} hurt` : "—"}
          </span>
        </div>
        <nav className="flex gap-1.5 overflow-x-auto px-3 pb-2">
          {BOARD_SPORTS.map((s) => (
            <button key={s.key} type="button" onClick={() => void navigate({ search: (p) => ({ ...p, sport: s.key }) })} className={`shrink-0 rounded-full px-3 py-1 text-[12px] font-bold uppercase ${sport === s.key ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
              {s.label}
            </button>
          ))}
        </nav>

      </header>

      <div className="mx-auto max-w-2xl space-y-3 px-3 pt-3">
        <BodyViewer height="h-[52dvh]" heat={heat} selected={region ?? null} onSelect={select} />
        {top.length > 0 && (
          <section className="rounded-2xl border border-border bg-surface-1 p-3">
            <h3 className="mb-2 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Most hurt areas</h3>
            <HBarList items={top.map(([r, l]) => ({ key: r, label: REGION_LABEL[r], value: l.length }))} active={region ?? null} onPick={(k) => select(k as BodyRegion)} />
          </section>
        )}
        {!region ? (
          <p className="text-center text-[13px] text-muted-foreground">Redder areas have more players hurt right now. Tap one to see the injuries there.</p>
        ) : (
          <>
            <h2 className="font-display text-lg uppercase">{REGION_LABEL[region]}</h2>
            <div className="panel divide-y divide-border/60 overflow-hidden">
              {injuriesInRegion(region).map((i) => (
                <details key={i.key} className="px-3 py-2.5">
                  <summary className="cursor-pointer text-[14px] font-semibold">
                    {i.name} <span className="text-[11px] text-muted-foreground">{players.filter((p) => p.key === i.key).length || ""}</span>
                  </summary>
                  <div className="mt-1.5 space-y-1.5 text-[13px]">
                    <p>{i.what}</p>
                    <p className="text-muted-foreground"><b className="text-foreground">How:</b> {i.how}</p>
                    {fam && i.effects[fam] && <p className="text-muted-foreground"><b className="text-foreground">In this sport:</b> {i.effects[fam]}</p>}
                    <p className="text-[10px] text-muted-foreground">Sources: {i.sources.slice(0, 2).join(" · ")}</p>
                  </div>
                </details>
              ))}
            </div>
            <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Players hurt here · {players.length}</h3>
            {players.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">No one on the {sport.toUpperCase()} report right now.</p>
            ) : (
              <div className="panel divide-y divide-border/60 overflow-hidden">
                {players.map(({ row }) => (
                  <Link key={`${row.athleteId}-${row.name}`} to="/live/player/$sport/$playerId" params={{ sport, playerId: row.athleteId || "0" }} search={{ date: undefined }} className="flex items-center gap-3 px-3 py-2">
                    <span className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-surface-2">{row.headshot && <Thumb src={row.headshot} px={32} />}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold">{row.name}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{[row.position, row.teamCode, row.reason].filter(Boolean).join(" · ")}</span>
                    </span>
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">{LEVEL_LABEL[row.level]}</span>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
