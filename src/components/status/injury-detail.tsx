import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, HeartPulse } from "lucide-react";

import type { SportKey } from "@/lib/sports-config";
import { getInjuryDetailData } from "@/lib/status-board.functions";
import { REGION_LABEL, injuryByKey, sportFamily, type BodyRegion } from "@/lib/injury-library";
import { vagueRegions } from "@/lib/body-regions";
import { LEVEL_LABEL, levelTone } from "@/lib/status-board";
import { BodyViewer } from "./body-viewer";
import { RangeBand, StageBars } from "@/components/charts/kit";
import { mean } from "@/lib/chart-series";
import { glossaryFor, injuryOutlook, plainRead, type Outlook } from "@/lib/injury-outlook";

/** Collapsible medical context for the player's current injury. Hidden when healthy. */
export function InjuryDetail({ sport, athleteId, status }: { sport: SportKey; athleteId: string; status?: string }) {
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<BodyRegion | null>(null);
  const q = useQuery({
    queryKey: ["injury-detail", sport, athleteId],
    queryFn: () => getInjuryDetailData({ data: { sport, athleteId } }),
    enabled: Boolean(athleteId && status),
    staleTime: 10 * 60_000,
  });
  const d = q.data;
  if (!d || !d.active) return null;
  const entry = injuryByKey(d.injuryKey);
  const fam = sportFamily(sport);
  const tone = levelTone(d.row.level);
  const title = entry?.name ?? (d.row.reason || "Injury");
  const vague = entry ? null : vagueRegions(d.row.reason, d.row.detail);
  const text = `${d.row.status} ${d.row.reason} ${d.row.detail}`;
  const outlook = injuryOutlook({
    key: d.injuryKey, sport, level: d.row.level, status: d.row.status, text, since: d.since, returnDate: d.row.returnDate,
    history: d.recovery ? { low: d.recovery.lowWeeks, median: d.recovery.medianWeeks, high: d.recovery.highWeeks, cases: d.recovery.cases } : null,
  });
  const read = plainRead({ name: d.row.name, sport, entry, reason: d.row.reason, outlook, level: d.row.level, side: d.row.side });
  const terms = glossaryFor(text);

  return (
    <section className="mx-2 my-2 rounded-xl border border-destructive/30 bg-surface-2/60">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left" aria-expanded={open}>
        <HeartPulse className="h-4 w-4 shrink-0 text-destructive" />
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Injury detail</span>
          <span className="block truncate text-[14px] font-semibold">{title} · {LEVEL_LABEL[d.row.level]}</span>
          {outlook.label && <span className="block truncate text-[12px] text-muted-foreground">{outlook.label}</span>}
        </span>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="space-y-3 border-t border-border/60 px-3 pb-3 pt-3 text-[13px]">
          <div className="rounded-lg border border-primary/30 bg-primary/[0.06] p-2.5">
            <h4 className="text-[10px] font-bold uppercase tracking-[0.18em] text-primary">The read</h4>
            <p className="mt-1 leading-snug">{read}</p>
          </div>
          <OutlookBar outlook={outlook} />
          {entry ? (
            <BodyViewer height="h-64" highlight={{ [entry.region]: tone }} side={d.row.side} selected={picked} onSelect={setPicked} />
          ) : vague ? (
            <BodyViewer height="h-64" highlight={Object.fromEntries(vague.regions.map((r) => [r, tone]))} selected={picked} onSelect={setPicked} />
          ) : null}
          {picked && picked !== entry?.region && (
            <p className="text-[12px] text-muted-foreground">
              {REGION_LABEL[picked]} — <Link to="/status/body" search={{ sport, region: picked }} className="text-primary">see injuries in this area ›</Link>
            </p>
          )}
          {d.row.detail && (
            <div>
              <h4 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">From the report</h4>
              <p className="mt-0.5 text-muted-foreground">{d.row.detail}</p>
            </div>
          )}
          {terms.length > 0 && (
            <div className="rounded-lg border border-border/60 bg-background/40 p-2.5">
              <h4 className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">In plain words</h4>
              {terms.map((g) => <p key={g.term} className="leading-snug"><span className="font-semibold">{g.term}:</span> <span className="text-muted-foreground">{g.plain}</span></p>)}
            </div>
          )}
          {entry ? (
            <>
              <Block label="What it is">{entry.what}</Block>
              <Block label="How it happens">{entry.how}</Block>
              {fam && entry.effects[fam] && <Block label={`Effect at ${d.row.position || "his position"}`}>{entry.effects[fam]}</Block>}
            </>
          ) : (
            <p className="text-muted-foreground">Our injury guide doesn't have this one yet.</p>
          )}
          {d.recovery ? (
            <div className="rounded-lg border border-border/60 bg-background/40 p-2.5">
              <div className="flex items-baseline justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Our past cases</span>
                <span className="text-[10px] text-muted-foreground">{d.recovery.cases} cases · played through {d.recovery.playedThroughPct ?? "—"}%</span>
              </div>
              <RangeBand low={d.recovery.lowWeeks} mid={d.recovery.medianWeeks} high={d.recovery.highWeeks} unit="wk" now={d.since ? Math.round(((Date.now() - new Date(d.since).getTime()) / 6048e5) * 10) / 10 : null} />
            </div>
          ) : null}
          {(() => {
            const prod = d.similar.map((c) => c.production).filter(Boolean) as { before: number | null; whileHurt: number | null; firstBack: number | null }[];
            if (prod.length < 2) return null;
            return (
              <div className="rounded-lg border border-border/60 bg-background/40 p-2.5">
                <span className="mb-2 block text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Similar cases · avg {sport === "nfl" ? "PPR" : "pts"}/g</span>
                <StageBars stages={[{ label: "Before", value: mean(prod.map((p) => p.before)) }, { label: "While hurt", value: mean(prod.map((p) => p.whileHurt)) }, { label: "Back", value: mean(prod.map((p) => p.firstBack)) }]} />
              </div>
            );
          })()}
          {d.since && <p className="text-[11px] text-muted-foreground">On our report since {new Date(d.since).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</p>}
          {d.similar.length > 0 && (
            <div>
              <h4 className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Similar cases</h4>
              {d.similar.some((c) => c.production) && <p className="mb-1 text-[10px] text-muted-foreground">{sport === "nfl" ? "PPR per game: 3 games before → while on the report → first 2 back" : "Fantasy pts per game: 5 games before → while on the report → first 3 back"}</p>}
              <div className="divide-y divide-border/60 rounded-lg border border-border/60">
                {d.similar.map((c) => (
                  <Link key={`${c.stint.athleteId}-${c.stint.startedOn}`} to="/live/player/$sport/$playerId" params={{ sport, playerId: c.stint.athleteId }} search={{ date: undefined }} className="flex items-center gap-2 px-2.5 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{c.stint.name}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {[c.stint.position, c.stint.teamCode, injuryByKey(c.stint.injuryKey)?.name ?? REGION_LABEL[c.stint.region as BodyRegion] ?? "", new Date(c.stint.startedOn).getFullYear()].filter(Boolean).join(" · ")}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[11px]">
                      <span className="block font-semibold">{c.weeksMissed != null ? `${c.weeksMissed} wk` : "—"}</span>
                      <span className="block text-muted-foreground">{c.playedThrough == null ? c.outcome : c.playedThrough ? "Played through" : c.outcome}</span>
                      {c.production && (
                        <span className="block text-muted-foreground">
                          {sport === "nfl" ? "PPR" : "Pts"} {c.production.before ?? "—"} → {c.production.whileHurt ?? "—"} → {c.production.firstBack ?? "—"}
                        </span>
                      )}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}
          {entry && entry.sources.length > 0 && (
            <p className="text-[10px] text-muted-foreground">Sources: {entry.sources.slice(0, 2).join(" · ")}. Timelines are typical ranges, not a diagnosis; every case is different.</p>
          )}
        </div>
      )}
    </section>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <h4 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">{label}</h4>
      <p className="mt-0.5 leading-snug">{children}</p>
    </div>
  );
}

/** Hurt → today → return window, with where the estimate came from. */
export function OutlookBar({ outlook: o }: { outlook: Outlook }) {
  if (o.basis === "none" && !o.seasonOver) return null;
  const day = (iso: string | null) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "");
  const lowPct = o.lowWeeks != null && o.highWeeks ? Math.min(100, (o.lowWeeks / o.highWeeks) * 100) : 100;
  const nowPct = o.progress != null ? Math.min(100, o.progress * 100) : 0;
  return (
    <div className="rounded-lg border border-border/60 bg-background/40 p-2.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Expected timeline</span>
        {o.short && <span className="text-[11px] font-bold text-primary">{o.short}</span>}
      </div>
      <p className="mt-0.5 text-[14px] font-semibold leading-snug">{o.label}</p>
      {!o.seasonOver && o.highWeeks != null && o.highWeeks > 0 && (
        <>
          <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-surface-1">
            {o.basis !== "team" && <div className="absolute inset-y-0 bg-success/35" style={{ left: `${lowPct}%`, right: 0 }} />}
            <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${Math.max(2, nowPct)}%` }} />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground">
            <span>{o.weeksIn != null ? `Week ${Math.max(1, Math.ceil(o.weeksIn + 0.01))} of recovery` : "Just listed"}</span>
            <span>{o.earliest === o.latest ? day(o.latest) : `${day(o.earliest)} to ${day(o.latest)}`}</span>
          </div>
        </>
      )}
      <p className="mt-1 text-[10px] text-muted-foreground">{o.source}{o.stated && o.basis === "reference" ? ", based on how the report describes it" : ""}.</p>
    </div>
  );
}
