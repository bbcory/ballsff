import type { ReactNode } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { queryOptions } from "@tanstack/react-query";
import { MapPin, Ticket } from "lucide-react";

import { AppTopBar } from "@/components/app-top-bar";
import { smartBack } from "@/lib/nav-history";
import { listStubs } from "@/lib/stubs.functions";
import { eventWinner, isEventStub, stubDate, stubResult, type Stub, type StubResult } from "@/lib/stubs";
import { SPORTS } from "@/lib/sports-config";

export const stubsQuery = () =>
  queryOptions({ queryKey: ["stubs"], queryFn: () => listStubs(), staleTime: 60_000 });

export function sportLabel(key: string) {
  return SPORTS.find((s) => s.key === key)?.label ?? "Other";
}

/** Frame for every Stubs screen: shared top bar, its own content column. */
export function StubsShell({ title, subtitle, back, children }: { title: string; subtitle?: string; back?: boolean; children: ReactNode }) {
  const router = useRouter();
  const navigate = useNavigate();
  const goBack = () => smartBack(router, () => void navigate({ to: "/stubs" }));
  return (
    <div className="flex min-h-[100dvh] flex-col bg-background">
      <div className="sticky top-0 z-40">
        <AppTopBar title={title} subtitle={subtitle} onBack={back ? goBack : undefined} settingsTo="/live/settings" />
      </div>
      <main className="mx-auto box-border w-full max-w-xl desk:max-w-3xl flex-1 px-3 pb-[max(2rem,var(--safe-bottom))] pt-3">{children}</main>
    </div>
  );
}

/** Full-screen Stubs loading scene, matching the brand splash. */
export function StubsSplash() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-background">
      <span className="bb-splash-mark flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/40 bg-primary/10 shadow-[var(--shadow-glow)]">
        <Ticket className="h-8 w-8 -rotate-12 text-primary" />
      </span>
      <p className="font-display text-xl uppercase tracking-[0.3em] text-foreground">Stubs</p>
      <div className="bb-splash-bar h-1 w-32 overflow-hidden rounded-full bg-surface-2">
        <div className="bb-splash-bar-fill h-full w-1/3 rounded-full bg-primary" />
      </div>
    </div>
  );
}

export function ResultPill({ result, big }: { result: StubResult; big?: boolean }) {
  const tone =
    result === "W" ? "bg-success/15 text-success border-success/40"
      : result === "L" ? "bg-destructive/15 text-destructive border-destructive/40"
        : result === "T" ? "bg-warning/15 text-warning border-warning/40"
          : "bg-surface-2 text-muted-foreground border-border";
  return (
    <span className={`inline-flex items-center justify-center rounded-md border font-display tabular-nums ${big ? "h-9 min-w-9 px-2 text-lg" : "h-6 min-w-6 px-1.5 text-xs"} ${tone}`}>
      {result ?? "—"}
    </span>
  );
}

export function SideChip({ side }: { side: Stub["side"] }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider ${side === "neutral" ? "border-border text-muted-foreground" : "border-primary/40 bg-primary/10 text-primary"}`}>
      {side === "home" ? "Home fan" : side === "away" ? "Away fan" : "Just there"}
    </span>
  );
}

export function TeamMark({ logo, code, name, color, size = 36 }: { logo: string; code: string; name: string; color: string; size?: number }) {
  if (logo) return <img decoding="async" src={logo} alt={name} loading="lazy" style={{ width: size, height: size }} className="shrink-0 object-contain" />;
  return (
    <span
      style={{ width: size, height: size, borderColor: color || undefined }}
      className="flex shrink-0 items-center justify-center rounded-full border-2 border-border bg-surface-2 text-[10px] font-bold uppercase"
    >
      {(code || name).slice(0, 4)}
    </span>
  );
}

/** One logged game, drawn as a ticket stub with a perforated tear line. */
export function StubCard({ stub, fact }: { stub: Stub; fact?: string | undefined }) {
  const result = stubResult(stub);
  const live = stub.status === "in";
  const hasScore = stub.home_score != null && stub.away_score != null;
  const bar = stub.side === "home" ? stub.home_color : stub.side === "away" ? stub.away_color : "";
  return (
    <Link to="/stubs/$id" params={{ id: stub.id }} className="group relative block overflow-hidden rounded-xl border border-border bg-surface-1 transition-colors active:border-primary/50">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-primary" style={bar ? { background: bar } : undefined} />
      <div className="flex">
        <div className="min-w-0 flex-1 py-3 pl-4 pr-3">
          <div className="mb-2 flex items-center gap-2 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
            <span className="text-primary">{sportLabel(stub.sport)}</span>
            <span>{stubDate(stub.game_date)}</span>
            <StageChip stage={stub.stage} />
            {live && <span className="ml-auto flex items-center gap-1 text-destructive"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />Live</span>}
          </div>
          {isEventStub(stub) ? (
            <div className="py-0.5">
              <p className="truncate text-sm font-bold text-foreground">{stub.home_team}</p>
              <p className="truncate text-[11px] text-muted-foreground">{eventWinner(stub) || stub.away_team}</p>
            </div>
          ) : ([["away", stub.away_team, stub.away_code, stub.away_logo, stub.away_color, stub.away_score], ["home", stub.home_team, stub.home_code, stub.home_logo, stub.home_color, stub.home_score]] as const).map(([k, name, code, logo, color, score]) => {
            const mine = stub.side === k;
            const won = hasScore && (k === "home" ? stub.home_score! > stub.away_score! : stub.away_score! > stub.home_score!);
            return (
              <div key={k} className="flex items-center gap-2.5 py-0.5">
                <TeamMark logo={logo} code={code} name={name} color={color} size={24} />
                <span className={`min-w-0 flex-1 truncate text-sm ${mine ? "font-bold text-foreground" : won ? "font-semibold" : "text-muted-foreground"}`}>{name}</span>
                <span className={`font-display text-lg tabular-nums ${won ? "text-foreground" : "text-muted-foreground"}`}>{hasScore ? score : ""}</span>
              </div>
            );
          })}
          <div className="mt-2 flex items-center gap-2">
            {isEventStub(stub) ? null : <SideChip side={stub.side} />}
            {stub.venue && <span className="flex min-w-0 items-center gap-1 truncate text-[10px] text-muted-foreground"><MapPin className="h-3 w-3 shrink-0" />{stub.venue.split(" · ")[0]}</span>}
          </div>
          {fact && <p className="mt-1.5 truncate text-[11px] text-muted-foreground">{fact}</p>}
        </div>
        {/* Perforation + stub end */}
        <div className="relative flex w-16 shrink-0 flex-col items-center justify-center gap-1 border-l-2 border-dashed border-border/80 bg-surface-2/60">
          <span aria-hidden className="absolute -left-[7px] -top-2 h-3.5 w-3.5 rounded-full border border-border bg-background" />
          <span aria-hidden className="absolute -bottom-2 -left-[7px] h-3.5 w-3.5 rounded-full border border-border bg-background" />
          <ResultPill result={result} big />
          <span className="text-[8px] font-bold uppercase tracking-wider text-muted-foreground">{live ? "Live" : hasScore && stub.status === "post" ? "Final" : stub.status === "pre" ? "Soon" : ""}</span>
        </div>
      </div>
    </Link>
  );
}

export function StubSkeleton() {
  return <div className="h-[132px] animate-pulse rounded-xl border border-border/60 bg-surface-2/50" />;
}

/** Small marker for postseason games and title fights; regular games show nothing. */
export function StageChip({ stage, className = "" }: { stage?: string | null; className?: string }) {
  if (!stage) return null;
  const big = /title|champion|super bowl|world series|final|stanley cup|national championship/i.test(stage);
  return (
    <span className={`inline-flex max-w-[11rem] shrink-0 items-center gap-0.5 truncate rounded-full border px-1.5 py-px text-[9px] font-bold uppercase tracking-wide ${big ? "border-warning/50 bg-warning/15 text-warning" : "border-primary/40 bg-primary/10 text-primary"}`.trim() + (className ? ` ${className}` : "")}>
      {big ? "\u2605 " : ""}{stage}
    </span>
  );
}

/** Choices for typing a game in by hand. */
export function stageOptions(sport: string) {
  return sport === "ufc" ? ["", "Title fight", "5-round fight"] : ["", "Playoffs", "Championship"];
}
