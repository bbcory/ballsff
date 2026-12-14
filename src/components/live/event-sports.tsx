import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/lib/auth";
import { bracketOrder } from "@/lib/event-math";
import { GameAlertMenu } from "@/components/live/game-alert-menu";
import { ChevronRight, CloudRain, Flag, Radio, Thermometer, Ticket, Trophy, Wind, X } from "lucide-react";

import { eventBoardQuery, eventDetailQuery, eventProfileQuery, eventStandingsQuery } from "@/lib/event-sports.functions";
import { EVENT_COMPETITIONS, type EventCard, type EventDetail, type FieldRow, type FlagEvent, type TennisMatch } from "@/lib/event-sports-types";
import { SportGlyph } from "@/components/live/sport-glyph";

type EventSport = "nascar" | "f1" | "golf" | "tennis";

// ───────────── small broadcast pieces ─────────────

function fmtDay(iso: string, end?: string) {
  if (!iso) return "";
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  const a = new Date(iso).toLocaleDateString("en-US", opts);
  if (end) {
    const b = new Date(end).toLocaleDateString("en-US", opts);
    return a === b ? a : `${a} – ${b}`;
  }
  return `${new Date(iso).toLocaleDateString("en-US", { weekday: "short", ...opts })} · ${new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

function useNow(every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), every);
    return () => window.clearInterval(id);
  }, [every]);
  return now;
}

function Countdown({ to, compact = false }: { to: string; compact?: boolean }) {
  const now = useNow();
  const ms = Date.parse(to) - now;
  if (!Number.isFinite(ms) || ms <= 0) return null;
  const d = Math.floor(ms / 86_400_000);
  const h = Math.floor((ms % 86_400_000) / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const parts = d > 0 ? [[d, "D"], [h, "H"], [m, "M"]] : [[h, "H"], [m, "M"], [s, "S"]];
  return (
    <span className="inline-flex items-baseline gap-1.5 tabular-nums" aria-label="Countdown">
      {parts.map(([v, l]) => (
        <span key={l as string} className="inline-flex items-baseline">
          <span className={`font-display ${compact ? "text-base" : "text-3xl"} leading-none`}>{String(v).padStart(2, "0")}</span>
          <span className="ml-0.5 text-[9px] font-bold text-muted-foreground">{l}</span>
        </span>
      ))}
    </span>
  );
}

const FLAG_STYLE: Record<FlagEvent["kind"], { bar: string; text: string; label: string }> = {
  green: { bar: "bg-success", text: "text-success", label: "Green flag" },
  yellow: { bar: "bg-warning", text: "text-warning", label: "Caution" },
  red: { bar: "bg-destructive", text: "text-destructive", label: "Red flag" },
  sc: { bar: "bg-warning", text: "text-warning", label: "Safety car" },
  vsc: { bar: "bg-warning", text: "text-warning", label: "Virtual safety car" },
  stage: { bar: "bg-primary", text: "text-primary", label: "Stage end" },
  checkered: { bar: "bg-foreground", text: "text-foreground", label: "Checkered" },
};

function LivePill({ state }: { state: string }) {
  if (state === "in")
    return (
      <span className="inline-flex items-center gap-1 rounded-sm bg-destructive px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-destructive-foreground">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive-foreground" /> Live
      </span>
    );
  if (state === "post") return <span className="rounded-sm bg-surface-2 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-muted-foreground">Final</span>;
  return <span className="rounded-sm bg-primary/15 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-primary">Upcoming</span>;
}

/** Car number / team badge: colored plate with the number. */
function NumberPlate({ row, size = "sm" }: { row: { number?: string | undefined; color?: string | undefined }; size?: "sm" | "lg" }) {
  const dim = size === "lg" ? "h-12 w-12 text-lg" : "h-6 w-7 text-[11px]";
  if (!row.number) return null;
  return (
    <span className={`relative flex ${dim} shrink-0 items-center justify-center overflow-hidden rounded-md font-display leading-none text-background`} style={{ backgroundColor: row.color ?? "var(--muted-foreground)" }}>
      {row.number}
    </span>
  );
}

function Avatar({ row, className = "h-12 w-12" }: { row: { headshot?: string | undefined; name: string; number?: string | undefined; color?: string | undefined }; className?: string }) {
  if (row.headshot) return <img decoding="async" src={row.headshot} alt="" className={`${className} shrink-0 rounded-full bg-surface-2 object-cover object-top`} loading="lazy" />;
  if (row.number) return <NumberPlate row={row} size="lg" />;
  return <span className={`${className} flex shrink-0 items-center justify-center rounded-full bg-surface-2 text-sm font-bold`}>{row.name.split(" ").map((p) => p[0]).slice(0, 2).join("")}</span>;
}

// ───────────── series picker ─────────────

export function EventCompetitionPicker({ sport, value, onChange }: { sport: EventSport; value: string; onChange: (v: string) => void }) {
  const opts = EVENT_COMPETITIONS[sport];
  if (opts.length < 2) return null;
  return (
    <div className="mb-2 flex gap-1 rounded-lg bg-surface-2/60 p-1" role="tablist" aria-label="Series">
      {opts.map((o) => (
        <button key={o.id || "default"} type="button" role="tab" aria-selected={o.id === value} onClick={() => onChange(o.id)}
          className={`h-7 flex-1 rounded-md text-[11px] font-black uppercase tracking-wide transition-colors ${o.id === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ───────────── Scores list ─────────────

function orderEvents(events: EventCard[]) {
  const now = Date.now();
  const live = events.filter((e) => e.state === "in");
  const upcoming = events.filter((e) => e.state === "pre" && Date.parse(e.end ?? e.start) >= now - 86_400_000).sort((a, b) => a.start.localeCompare(b.start));
  const done = events.filter((e) => e.state === "post").sort((a, b) => b.start.localeCompare(a.start));
  return { live, upcoming, done };
}

function FeaturedCard({ sport, e, competition }: { sport: EventSport; e: EventCard; competition: string }) {
  return (
    <Link to="/live/event/$sport/$eventId" params={{ sport, eventId: e.id }} search={{ competition: competition || undefined, session: undefined }}
      className="relative block overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-primary/25 via-surface-2 to-background p-4 shadow-[var(--shadow-glow)]">
      <SportGlyph sport={sport} className="pointer-events-none absolute -right-4 -top-4 h-32 w-32 text-foreground opacity-[0.06]" />
      <div className="flex items-center gap-2">
        <LivePill state={e.state} />
        {e.major && <span className="rounded-sm bg-accent px-1.5 py-0.5 text-[9px] font-black uppercase text-accent-foreground">Major</span>}
        <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">{fmtDay(e.start, sport === "golf" || sport === "tennis" ? e.end : undefined)}</span>
      </div>
      <h2 className="mt-2 font-display text-2xl uppercase leading-[1.05] tracking-tight">{e.name}</h2>
      {e.venue && <p className="mt-0.5 text-xs text-muted-foreground">{e.venue}</p>}
      <div className="mt-3 flex items-end justify-between gap-3">
        <div className="min-w-0">
          {e.headline ? <p className="truncate text-sm font-bold">{e.headline}</p> : <p className="text-sm text-muted-foreground">{e.detail}</p>}
          {e.headline && e.detail && <p className="truncate text-[11px] text-muted-foreground">{e.detail}</p>}
        </div>
        {e.state === "pre" ? <Countdown to={e.start} /> : <span className="inline-flex items-center gap-1 text-xs font-bold text-primary">Open <ChevronRight className="h-4 w-4" /></span>}
      </div>
    </Link>
  );
}

function CompactRow({ sport, e, competition }: { sport: EventSport; e: EventCard; competition: string }) {
  const d = new Date(e.start);
  return (
    <Link to="/live/event/$sport/$eventId" params={{ sport, eventId: e.id }} search={{ competition: competition || undefined, session: undefined }}
      className="flex items-center gap-3 border-b border-border/40 px-1 py-2.5 last:border-b-0">
      <span className="flex w-10 shrink-0 flex-col items-center leading-none">
        <span className="text-[9px] font-bold uppercase text-muted-foreground">{d.toLocaleDateString("en-US", { month: "short" })}</span>
        <span className="font-display text-xl">{d.getDate()}</span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold">{e.name}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{e.headline || [e.venue, e.detail].filter(Boolean).join(" · ")}</span>
      </span>
      {e.state === "in" ? <LivePill state="in" /> : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
    </Link>
  );
}

export function EventBoard({ sport, competition }: { sport: EventSport; competition: string }) {
  const { data, isLoading } = useQuery(eventBoardQuery(sport, competition));
  const [showAll, setShowAll] = useState(false);
  const groups = useMemo(() => orderEvents(data?.events ?? []), [data]);
  if (isLoading && !data) return <div className="space-y-2"><div className="h-44 animate-pulse rounded-2xl bg-surface-2/60" />{[0, 1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-lg bg-surface-2/50" />)}</div>;
  if (!data?.events.length) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">No events on the schedule right now.</p>;
  const featured = [...groups.live, ...groups.upcoming.slice(0, groups.live.length ? 0 : 1)];
  const next = groups.upcoming.filter((e) => !featured.includes(e));
  const lists: Array<[string, EventCard[]]> = [
    ["Up next", showAll ? next : next.slice(0, 5)],
    ["Results", showAll ? groups.done : groups.done.slice(0, 5)],
  ];
  return (
    <div className="space-y-3">
      {featured.length > 0 && (
        <div className="space-y-2">
          {groups.live.length > 0 && <h2 className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-destructive"><Radio className="h-3 w-3" /> Live now</h2>}
          {featured.map((e) => <FeaturedCard key={e.id} sport={sport} e={e} competition={competition} />)}
        </div>
      )}
      {lists.map(([title, list]) => list.length ? (
        <section key={title} className="rounded-xl border border-border/60 bg-surface-2/40 px-3 py-1">
          <h2 className="pb-1 pt-2 text-[10px] font-black uppercase tracking-[0.18em] text-muted-foreground">{title}</h2>
          {list.map((e) => <CompactRow key={e.id} sport={sport} e={e} competition={competition} />)}
        </section>
      ) : null)}
      {!showAll && (next.length > 5 || groups.done.length > 5) && (
        <button type="button" onClick={() => setShowAll(true)} className="h-9 w-full rounded-lg border border-border bg-surface-2 text-xs font-semibold text-muted-foreground">Full season schedule</button>
      )}
    </div>
  );
}

// ───────────── standings ─────────────

export function EventStandingsView({ sport, competition }: { sport: EventSport; competition: string }) {
  const { data, isLoading } = useQuery(eventStandingsQuery(sport, competition));
  if (isLoading) return <div className="h-40 animate-pulse rounded-xl bg-surface-2/50" />;
  if (!data || (!data.rows.length && !data.extra?.rows.length)) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Season standings will show here once the season starts.</p>;
  const table = (t: { title: string; columns: string[]; rows: Array<{ pos: string; name: string; sub?: string; cells: string[] }> }) => (
    <section className="mb-3 overflow-hidden rounded-xl border border-border/70">
      <h3 className="flex items-center gap-1.5 bg-gradient-to-r from-primary/20 to-transparent px-3 py-2 text-[11px] font-black uppercase tracking-wider"><Trophy className="h-3.5 w-3.5 text-primary" />{t.title}</h3>
      <table className="w-full text-xs">
        <thead><tr className="text-[9px] uppercase text-muted-foreground"><th className="w-8 px-2 py-1 text-left">#</th><th className="px-1 py-1 text-left">Name</th>{t.columns.map((c) => <th key={c} className="whitespace-nowrap px-1 py-1 text-right">{c}</th>)}</tr></thead>
        <tbody>
          {t.rows.map((r, i) => (
            <tr key={`${r.pos}-${r.name}-${i}`} className={`border-t border-border/40 ${i < 3 ? "bg-primary/[0.04]" : ""}`}>
              <td className={`px-2 py-1.5 font-display text-sm tabular-nums ${i < 3 ? "text-primary" : "text-muted-foreground"}`}>{r.pos}</td>
              <td className="min-w-[9rem] px-1 py-1.5"><span className="block truncate font-semibold">{r.name}</span>{r.sub && <span className="block truncate text-[10px] text-muted-foreground">{r.sub}</span>}</td>
              {r.cells.map((c, j) => <td key={j} className={`px-1 py-1.5 text-right tabular-nums ${j === 0 ? "font-bold" : "text-muted-foreground"} ${sport === "tennis" && j === 1 ? (Number(c) > 0 ? "text-success" : Number(c) < 0 ? "text-destructive" : "") : ""}`}>{sport === "tennis" && j === 1 && Number(c) > 0 ? `▲${c}` : sport === "tennis" && j === 1 && Number(c) < 0 ? `▼${Math.abs(Number(c))}` : c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
  return <div>{data.rows.length > 0 && table(data)}{data.extra && data.extra.rows.length > 0 && table(data.extra)}</div>;
}

// ───────────── event center ─────────────

function BroadcastHeader({ d }: { d: EventDetail }) {
  const flag = d.flagNow ? FLAG_STYLE[d.flagNow] : null;
  return (
    <section className="relative mb-2 overflow-hidden rounded-2xl border border-border/70 bg-gradient-to-br from-primary/20 via-surface-2 to-background">
      {flag && <div className={`h-1.5 w-full ${flag.bar}`} aria-hidden />}
      <SportGlyph sport={d.sport} className="pointer-events-none absolute -right-6 top-2 h-36 w-36 text-foreground opacity-[0.05]" />
      <div className="p-3.5">
        <div className="flex flex-wrap items-center gap-2">
          <LivePill state={d.state} />
          {flag && <span className={`inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider ${flag.text}`}><Flag className="h-3 w-3" />{flag.label}</span>}
          {d.statusLine && <span className="text-[11px] font-bold uppercase tracking-wide text-foreground">{d.statusLine}</span>}
        </div>
        <h1 className="mt-1.5 font-display text-[26px] uppercase leading-[1.02] tracking-tight">{d.name}</h1>
        {d.venue && <p className="mt-0.5 text-xs text-muted-foreground">{d.venue}</p>}
        {d.countdownTo && d.state !== "in" && Date.parse(d.countdownTo) > Date.now() && (
          <div className="mt-3 flex items-end justify-between gap-2 rounded-xl bg-background/60 px-3 py-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">Next up<br /><span className="text-foreground">{fmtDay(d.countdownTo)}</span></span>
            <Countdown to={d.countdownTo} />
          </div>
        )}
        {d.cutLine && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-md bg-destructive/15 px-2 py-1 text-[11px] font-black uppercase tracking-wide text-destructive">
            {d.rows.some((r) => r.cut) ? "Projected cut" : "Cut"} {d.cutLine}
          </p>
        )}
      </div>
    </section>
  );
}

function Spotlight({ d, onPick }: { d: EventDetail; onPick: (r: FieldRow) => void }) {
  const top = d.rows.filter((r) => !r.out).slice(0, 3);
  if (top.length < 2) return null;
  const order = top.length === 3 ? [top[1]!, top[0]!, top[2]!] : top;
  return (
    <section className="mb-2 grid grid-cols-3 items-end gap-1.5" aria-label="Top 3">
      {order.map((r) => {
        const first = r === top[0];
        return (
          <button key={r.id} type="button" onClick={() => onPick(r)}
            className={`relative flex flex-col items-center overflow-hidden rounded-xl border bg-surface-2/70 px-1.5 pb-2 text-center ${first ? "border-primary/60 pt-3" : "border-border/60 pt-2"}`}
            style={r.color ? { boxShadow: `inset 0 3px 0 ${r.color}` } : undefined}>
            <span className={`absolute left-1.5 top-1 font-display ${first ? "text-xl text-primary" : "text-base text-muted-foreground"}`}>{r.pos}</span>
            <Avatar row={r} className={first ? "h-14 w-14" : "h-11 w-11"} />
            <span className="mt-1.5 line-clamp-2 text-[11px] font-bold leading-tight">{r.name}</span>
            <span className={`mt-0.5 font-display ${first ? "text-lg" : "text-sm"} leading-none ${r.main.startsWith("-") ? "text-success" : ""}`}>{r.main}</span>
            {typeof r.move === "number" && r.move !== 0 && <span className={`text-[9px] font-bold ${r.move > 0 ? "text-success" : "text-destructive"}`}>{r.move > 0 ? "▲" : "▼"}{Math.abs(r.move)}</span>}
          </button>
        );
      })}
    </section>
  );
}

function VenueCard({ d }: { d: EventDetail }) {
  const facts = d.venueFacts ?? [];
  if (!facts.length && !d.weather) return null;
  return (
    <section className="mb-2 rounded-xl border border-border/60 bg-surface-2/50 p-3">
      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 sm:grid-cols-4">
        {facts.map((f) => (
          <div key={f.label} className="min-w-0">
            <p className="text-[9px] font-black uppercase tracking-wider text-muted-foreground">{f.label}</p>
            <p className="truncate text-[13px] font-semibold">{f.value}</p>
          </div>
        ))}
      </div>
      {d.weather && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/50 pt-2 text-[12px]">
          <span className="inline-flex items-center gap-1 font-bold"><Thermometer className="h-3.5 w-3.5 text-primary" />{d.weather.tempF}°F</span>
          {d.weather.summary && <span className="text-muted-foreground">{d.weather.summary}</span>}
          <span className="inline-flex items-center gap-1"><Wind className="h-3.5 w-3.5 text-muted-foreground" />{d.weather.windMph} mph</span>
          {d.weather.rainPct != null && <span className={`inline-flex items-center gap-1 ${d.weather.rainPct >= 50 ? "font-bold text-warning" : ""}`}><CloudRain className="h-3.5 w-3.5 text-muted-foreground" />{d.weather.rainPct}% rain</span>}
        </div>
      )}
    </section>
  );
}

function RaceTable({ d, onPick }: { d: EventDetail; onPick: (r: FieldRow) => void }) {
  const [all, setAll] = useState(false);
  const hasProj = d.rows.some((r) => r.proj);
  const rows = all ? d.rows : d.rows.slice(0, 40);
  const tyreCol = d.sport === "f1" ? d.columns.indexOf("Tyre") : -1;
  // Golf: Today and Thru fit a phone; round-by-round scores open on demand.
  const [showRounds, setShowRounds] = useState(false);
  const keep = (j: number) => d.sport !== "golf" || showRounds || j < 2;
  const columns = d.columns.filter((_, j) => keep(j));
  return (
    <div className="overflow-hidden rounded-xl border border-border/70">
      {hasProj && <p className="bg-primary/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-primary">Pts column = championship spot if it ended now</p>}
      {d.sport === "golf" && d.columns.length > 2 ? (
        <div className="flex items-center justify-between border-b border-border/50 bg-surface-2/60 px-3 py-1">
          <span className="text-[10px] text-muted-foreground">{d.cutLine ? `Cut ${d.cutLine.replace(/^-/, "−")}` : ""}</span>
          <button type="button" onClick={() => setShowRounds((v) => !v)} className="h-6 rounded px-2 text-[10px] font-bold uppercase text-primary">{showRounds ? "Hide rounds" : "Rounds"}</button>
        </div>
      ) : null}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[22rem] text-xs">
          <thead className="bg-surface-2 text-[9px] uppercase text-muted-foreground">
            <tr>
              <th className="sticky left-0 z-10 w-10 bg-surface-2 px-2 py-1.5 text-left">Pos</th>
              <th className="sticky left-10 z-10 bg-surface-2 px-1 py-1.5 text-left">{d.sport === "golf" ? "Player" : "Driver"}</th>
              {d.mainLabel && <th className="px-1.5 py-1.5 text-right">{d.mainLabel}</th>}
              {hasProj && <th className="px-1.5 py-1.5 text-right">Pts</th>}
              {columns.map((c) => <th key={c} className="px-1.5 py-1.5 text-right">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const cutHere = (d.sport === "golf" && r.out && !rows[i - 1]?.out && i > 0) || (r.cut === "bubble-out" && rows[i - 1]?.cut !== "bubble-out" && rows[i - 1]?.cut !== "out");
              return (
                <tr key={r.id} onClick={() => onPick(r)} className={`cursor-pointer transition-colors active:bg-surface-2 ${cutHere ? "border-t-2 border-t-destructive" : "border-t border-border/40"} ${r.out || r.cut === "out" ? "opacity-55" : ""}`}>
                  <td className="sticky left-0 bg-background px-2 py-1.5" style={r.color ? { boxShadow: `inset 3px 0 0 ${r.color}` } : undefined}>
                    <span className="font-display text-sm tabular-nums">{r.pos}</span>
                    {typeof r.move === "number" && r.move !== 0 && <span className={`ml-0.5 text-[8px] font-bold ${r.move > 0 ? "text-success" : "text-destructive"}`}>{r.move > 0 ? "▲" : "▼"}{Math.abs(r.move)}</span>}
                  </td>
                  <td className="sticky left-10 max-w-[10.5rem] bg-background px-1 py-1.5">
                    <span className="flex items-center gap-1.5">
                      {r.number && <NumberPlate row={r} />}
                      {!r.number && r.flag && <img loading="lazy" decoding="async" src={r.flag} alt="" className="h-2.5 w-3.5 shrink-0 rounded-[1px] object-cover" />}
                      <span className="truncate font-semibold">{r.name}</span>
                      {(r.cut === "bubble-in" || r.cut === "bubble-out") && <span className="shrink-0 rounded-sm bg-warning/20 px-1 text-[8px] font-black uppercase text-warning">Bubble</span>}
                    </span>
                    {r.sub && <span className="block truncate text-[9px] text-muted-foreground">{r.sub.replace(/^#\d+\s·\s/, "")}</span>}
                  </td>
                  {d.mainLabel && <td className={`px-1.5 py-1.5 text-right font-bold tabular-nums ${r.main.startsWith("-") ? "text-success" : ""}`}>{r.main || "—"}</td>}
                  {hasProj && (
                    <td className="whitespace-nowrap px-1.5 py-1.5 text-right tabular-nums">
                      {r.proj ? <><span className="font-bold">P{r.proj.rank}</span>{r.proj.change !== 0 && <span className={`ml-0.5 text-[9px] ${r.proj.change > 0 ? "text-success" : "text-destructive"}`}>{r.proj.change > 0 ? "▲" : "▼"}{Math.abs(r.proj.change)}</span>}<span className="block text-[9px] text-muted-foreground">+{r.proj.earned}</span></> : "—"}
                    </td>
                  )}
                  {r.cells.map((c, j) => !keep(j) ? null : (
                    <td key={j} className="whitespace-nowrap px-1.5 py-1.5 text-right tabular-nums text-muted-foreground">
                      {j === tyreCol ? <TyreCell value={c} /> : c}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!all && d.rows.length > 40 && <button type="button" onClick={() => setAll(true)} className="h-9 w-full border-t border-border/60 text-xs font-semibold text-muted-foreground">Show all {d.rows.length}</button>}
    </div>
  );
}

/** Pirelli compound colors (data, like team colors): soft, medium, hard, intermediate, wet. */
const TYRE: Record<string, { color: string; name: string }> = {
  S: { color: "#E8002D", name: "Soft" },
  M: { color: "#FFD12E", name: "Medium" },
  H: { color: "#F0F0EC", name: "Hard" },
  I: { color: "#43B02A", name: "Intermediate" },
  W: { color: "#0067AD", name: "Wet" },
};

/** "M 14" → a ringed compound dot plus laps on that set. */
function TyreCell({ value }: { value: string }) {
  const [letter, laps] = value.split(" ");
  const t = TYRE[(letter ?? "").toUpperCase()];
  if (!t) return <>{value}</>;
  return (
    <span className="inline-flex items-center gap-1" title={`${t.name} · ${laps ?? "?"} laps`}>
      <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 text-[7px] font-black leading-none text-foreground" style={{ borderColor: t.color }}>{letter}</span>
      {laps}
    </span>
  );
}

function TeeTimes({ d }: { d: EventDetail }) {
  const groups = new Map<string, FieldRow[]>();
  for (const r of d.rows) {
    if (!r.tee || r.out) continue;
    const key = `${r.tee.at}|${r.tee.startHole}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const list = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  if (!list.length) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Tee times post once the next round is set.</p>;
  return (
    <div className="grid gap-1.5">
      {list.map(([k, rows]) => {
        const [at, hole] = k.split("|");
        return (
          <div key={k} className="flex items-start gap-3 rounded-xl border border-border/60 bg-surface-2/50 p-2.5">
            <span className="w-16 shrink-0"><span className="block font-display text-lg leading-none">{new Date(at!).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span><span className="text-[9px] font-bold uppercase text-muted-foreground">Hole {hole}</span></span>
            <span className="min-w-0 flex-1 space-y-0.5">{rows.map((r) => <span key={r.id} className="flex items-center justify-between gap-2 text-[12px]"><span className="truncate font-semibold">{r.name}</span><span className={`tabular-nums ${r.main.startsWith("-") ? "text-success" : ""}`}>{r.pos} · {r.main}</span></span>)}</span>
          </div>
        );
      })}
    </div>
  );
}

// tennis

function MatchCard({ m, onPick }: { m: TennisMatch; onPick: (id: string) => void }) {
  const maxSets = Math.max(m.sides[0].sets.length, m.sides[1].sets.length);
  return (
    <div className={`overflow-hidden rounded-xl border bg-surface-2/60 ${m.state === "in" ? "border-destructive/50" : "border-border/70"}`}>
      <div className="flex items-center gap-1.5 bg-background/40 px-2.5 py-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
        <LivePill state={m.state} />
        <span className="truncate">{[m.round, m.court].filter(Boolean).join(" · ")}</span>
        {m.state === "pre" && m.start && <span className="ml-auto">{new Date(m.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>}
      </div>
      <div className="px-2.5 py-1.5">
        {m.sides.map((s, i) => (
          <button key={i} type="button" disabled={!s.athleteId} onClick={() => s.athleteId && onPick(s.athleteId)} className={`flex w-full items-center gap-2 py-1 text-left ${m.state === "post" && !s.winner ? "text-muted-foreground" : ""}`}>
            {s.flag && <img loading="lazy" decoding="async" src={s.flag} alt="" className="h-3 w-4 rounded-[1px] object-cover" />}
            <span className={`min-w-0 flex-1 truncate text-[13px] ${s.winner ? "font-black" : "font-medium"}`}>
              {s.name}
              {s.seed && <span className="ml-1 text-[10px] text-muted-foreground">({s.seed})</span>}
              {s.rank && <span className="ml-1.5 rounded-sm bg-surface-2 px-1 text-[9px] font-bold text-muted-foreground">#{s.rank}</span>}
            </span>
            {s.serving && m.state === "in" && <span className="h-2 w-2 rounded-full bg-accent" aria-label="Serving" />}
            <span className="flex gap-0.5">
              {Array.from({ length: maxSets }, (_, j) => {
                const set = s.sets[j];
                return <span key={j} className={`flex h-6 w-6 items-center justify-center rounded text-[13px] tabular-nums ${set?.won ? "bg-primary/15 font-black text-foreground" : ""}`}>{set?.games ?? ""}{set?.tiebreak != null && <sup className="text-[7px]">{set.tiebreak}</sup>}</span>;
              })}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

const ROUND_ORDER = (r: string) => {
  const s = r.toLowerCase();
  if (/^final/.test(s)) return 99;
  if (/semi/.test(s)) return 98;
  if (/quarter/.test(s)) return 97;
  const n = Number(s.match(/round\s*(\d+)/)?.[1] ?? s.match(/(\d+)(st|nd|rd|th)/)?.[1]);
  if (Number.isFinite(n)) return n;
  const of = Number(s.match(/of (\d+)/)?.[1]);
  return Number.isFinite(of) ? 100 - of : 50;
};

function TennisDraw({ matches, onPick }: { matches: TennisMatch[]; onPick: (id: string) => void }) {
  const names = [...new Set(matches.map((m) => m.round || "Round"))].sort((a, b) => ROUND_ORDER(a) - ROUND_ORDER(b));
  // Big draws start the bracket at the last 16; earlier rounds stay in the Matches list.
  const start = Math.max(0, names.length - 4);
  const shown = names.slice(start);
  const ordered = bracketOrder(shown.map((r) => matches.filter((m) => (m.round || "Round") === r)));
  return (
    <div className="-mx-1 overflow-x-auto pb-2">
      {start > 0 ? <p className="mb-1.5 px-1 text-[10px] text-muted-foreground">Bracket from the {shown[0]}. Earlier rounds are in Matches.</p> : null}
      <div className="flex gap-2 px-1" style={{ width: `${shown.length * 13.5}rem` }}>
        {shown.map((r, i) => (
          <div key={r} className="flex w-52 shrink-0 flex-col">
            <h4 className="mb-1.5 rounded-md bg-surface-2 py-1 text-center text-[10px] font-black uppercase tracking-wider">{r}</h4>
            {/* Equal shares of the column height line each match up between the two it follows. */}
            <div className="flex flex-1 flex-col justify-around gap-1.5">
              {(ordered[i] ?? []).map((m) => <MatchCard key={m.id} m={m} onPick={onPick} />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Upcoming matches by court, each court in start order with local start times. */
function OrderOfPlay({ list, onPick }: { list: TennisMatch[]; onPick: (id: string) => void }) {
  const courts = new Map<string, TennisMatch[]>();
  for (const m of [...list].sort((a, b) => a.start.localeCompare(b.start))) {
    const court = m.court || "Court to be announced";
    courts.set(court, [...(courts.get(court) ?? []), m]);
  }
  return (
    <div className="space-y-2.5">
      {[...courts.entries()].map(([court, ms]) => (
        <div key={court}>
          <p className="mb-1 flex items-center justify-between text-[10px] font-bold text-foreground">
            <span className="truncate">{court}</span>
            {ms[0]?.start ? <span className="shrink-0 font-normal text-muted-foreground">From {new Date(ms[0].start).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span> : null}
          </p>
          <div className="grid gap-1.5">{ms.map((m) => <MatchCard key={m.id} m={m} onPick={onPick} />)}</div>
        </div>
      ))}
    </div>
  );
}

function TennisView({ d, onPick }: { d: EventDetail; onPick: (id: string) => void }) {
  const [view, setView] = useState<"matches" | "draw">("matches");
  const matches = (d.matches ?? []).filter((m) => !d.session || m.group === d.session);
  if (!matches.length) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">No matches in this draw yet.</p>;
  const order = (s: string) => (s === "in" ? 0 : s === "pre" ? 1 : 2);
  const byRound = new Map<string, TennisMatch[]>();
  for (const m of [...matches].sort((a, b) => order(a.state) - order(b.state) || ROUND_ORDER(b.round) - ROUND_ORDER(a.round))) {
    const key = m.state === "in" ? "Live now" : m.state === "pre" ? "Order of play" : m.round || "Results";
    byRound.set(key, [...(byRound.get(key) ?? []), m]);
  }
  return (
    <div>
      <div className="mb-2 flex gap-1">
        {(["matches", "draw"] as const).map((v) => <button key={v} type="button" onClick={() => setView(v)} className={`h-7 rounded-md px-3 text-[10px] font-black uppercase ${view === v ? "bg-foreground text-background" : "bg-surface-2 text-muted-foreground"}`}>{v === "matches" ? "Matches" : "Draw"}</button>)}
      </div>
      {view === "draw" ? <TennisDraw matches={matches} onPick={onPick} /> : (
        <div className="space-y-3">
          {[...byRound.entries()].map(([k, list]) => (
            <section key={k}>
              <h3 className={`mb-1.5 text-[10px] font-black uppercase tracking-[0.16em] ${k === "Live now" ? "text-destructive" : "text-muted-foreground"}`}>{k}</h3>
              {k === "Order of play" ? <OrderOfPlay list={list} onPick={onPick} /> : <div className="grid gap-1.5">{list.map((m) => <MatchCard key={m.id} m={m} onPick={onPick} />)}</div>}
            </section>
          ))}
        </div>
      )}
      {d.note ? <p className="mt-3 text-center text-[10px] text-muted-foreground">{d.note}</p> : null}
    </div>
  );
}

// charts & stats

function LineChart({ chart }: { chart: NonNullable<EventDetail["chart"]> }) {
  const [focus, setFocus] = useState<string | null>(null);
  const len = Math.max(...chart.series.map((s) => s.points.length));
  const maxY = Math.max(...chart.series.flatMap((s) => s.points.filter((p): p is number => p != null)), 1);
  if (len < 2) return null;
  const W = 320, H = 170, P = 14;
  const x = (i: number) => P + (i / (len - 1)) * (W - P * 2);
  const y = (v: number) => (chart.invert ? P + ((v - 1) / Math.max(1, maxY - 1)) * (H - P * 2) : H - P - (v / maxY) * (H - P * 2));
  return (
    <section className="rounded-xl border border-border/60 bg-surface-2/40 p-3">
      <h3 className="mb-2 text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">{chart.title}</h3>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={chart.title}>
        {[1, Math.ceil(maxY / 2), maxY].map((v) => <g key={v}><line x1={P} x2={W - P} y1={y(v)} y2={y(v)} stroke="currentColor" className="text-border" strokeDasharray="2 3" /><text x={2} y={y(v) + 3} className="fill-muted-foreground text-[8px]">{v}</text></g>)}
        {chart.series.map((s) => {
          const d = s.points.map((p, i) => (p == null ? null : `${x(i)},${y(p)}`)).filter(Boolean).join(" L");
          if (!d) return null;
          const dim = focus && focus !== s.id;
          return <path key={s.id} d={`M${d}`} fill="none" stroke={s.color} strokeWidth={focus === s.id ? 2.6 : 1.6} strokeLinejoin="round" opacity={dim ? 0.15 : 0.95} />;
        })}
      </svg>
      <div className="mt-1 flex justify-between text-[9px] text-muted-foreground"><span>{chart.xLabel} 1</span><span>{chart.xLabel} {len}</span></div>
      <div className="mt-2 flex flex-wrap gap-1">
        {chart.series.map((s) => (
          <button key={s.id} type="button" onClick={() => setFocus(focus === s.id ? null : s.id)} className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${focus === s.id ? "border-foreground" : "border-border/60"}`}>
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />{s.name}
          </button>
        ))}
      </div>
    </section>
  );
}

function HoleStrip({ d }: { d: EventDetail }) {
  const holes = d.holeStats ?? [];
  if (!holes.length) return null;
  const hasAvg = holes.some((h) => h.avg != null);
  return (
    <section className="rounded-xl border border-border/60 bg-surface-2/40 p-3">
      <h3 className="mb-2 text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">The course · hole by hole</h3>
      <div className="grid grid-cols-9 gap-1">
        {holes.map((h) => {
          const diff = h.avg != null ? h.avg - h.par : null;
          const tone = diff == null ? "bg-background/60" : diff > 0.25 ? "bg-destructive/25" : diff > 0.05 ? "bg-warning/20" : diff < -0.15 ? "bg-success/25" : "bg-background/60";
          return (
            <div key={h.hole} className={`flex flex-col items-center rounded-md py-1 ${tone}`}>
              <span className="font-display text-sm leading-none">{h.hole}</span>
              <span className="text-[8px] font-bold text-muted-foreground">P{h.par}</span>
              {h.yards && <span className="text-[8px] tabular-nums text-muted-foreground">{h.yards}</span>}
              {diff != null && <span className={`text-[8px] font-bold tabular-nums ${diff > 0 ? "text-destructive" : "text-success"}`}>{diff > 0 ? "+" : ""}{diff.toFixed(2)}</span>}
            </div>
          );
        })}
      </div>
      {hasAvg && <p className="mt-1.5 text-[9px] text-muted-foreground">Field scoring vs par this week. Red = playing hard, green = playing easy.</p>}
    </section>
  );
}

function FlagTimeline({ flags, total }: { flags: FlagEvent[]; total: number }) {
  if (!flags.length) return null;
  const maxLap = Math.max(total, ...flags.map((f) => f.lap ?? 0), 1);
  return (
    <section className="rounded-xl border border-border/60 bg-surface-2/40 p-3">
      <h3 className="mb-2 text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">Flags & cautions</h3>
      <div className="relative h-4 rounded-full bg-success/25">
        {flags.map((f, i) => f.lap != null && <span key={i} title={f.label} className={`absolute top-0 h-4 w-1.5 -translate-x-1/2 rounded-sm ${FLAG_STYLE[f.kind].bar}`} style={{ left: `${(f.lap / maxLap) * 100}%` }} />)}
      </div>
      <ol className="mt-2.5 space-y-1">
        {flags.map((f, i) => (
          <li key={i} className="flex items-center gap-2 text-[12px]">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${FLAG_STYLE[f.kind].bar}`} />
            {f.lap != null && <span className="w-10 shrink-0 font-display tabular-nums text-muted-foreground">L{f.lap}</span>}
            <span className="min-w-0 truncate">{f.label}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

function StatsTab({ d }: { d: EventDetail }) {
  const blocks = [
    d.leaders?.length ? (
      <section key="l" className="grid grid-cols-2 gap-1.5">
        {d.leaders.map((l) => (
          <div key={l.label} className="rounded-xl border border-border/60 bg-gradient-to-br from-primary/10 to-transparent p-2.5">
            <p className="text-[9px] font-black uppercase tracking-wider text-muted-foreground">{l.label}</p>
            <p className="mt-0.5 truncate text-[13px] font-bold">{l.name}</p>
            <p className="font-display text-lg leading-none text-primary">{l.value}</p>
          </div>
        ))}
      </section>
    ) : null,
    d.chart ? <LineChart key="c" chart={d.chart} /> : null,
    d.sport === "golf" ? <HoleStrip key="h" d={d} /> : null,
  ].filter(Boolean);
  if (!blocks.length && d.pastWinners?.length)
    return (
      <section className="rounded-xl border border-border/60 bg-surface-2/40 p-3">
        <h3 className="mb-2 text-[10px] font-black uppercase tracking-[0.16em] text-muted-foreground">Recent winners here</h3>
        <div className="grid grid-cols-3 gap-1.5">{d.pastWinners.slice(0, 3).map((w) => <div key={w.year + w.name} className="rounded-lg bg-background/60 p-2"><p className="font-display text-sm text-primary">{w.year}</p><p className="text-[12px] font-bold leading-tight">{w.name}</p>{w.note && <p className="truncate text-[9px] text-muted-foreground">{w.note}</p>}</div>)}</div>
        <p className="mt-2 text-[10px] text-muted-foreground">Live stat leaders and charts fill in once the session starts.</p>
      </section>
    );
  if (!blocks.length) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Stats fill in once the session is underway.</p>;
  return <div className="space-y-2">{blocks}</div>;
}

// profile sheet

function scoreTone(strokes: number | null, par: number | null) {
  if (strokes == null || par == null) return "";
  const diff = strokes - par;
  if (diff <= -2) return "rounded-full bg-accent text-accent-foreground";
  if (diff === -1) return "rounded-full ring-1 ring-success text-success";
  if (diff === 1) return "rounded-sm ring-1 ring-destructive/60";
  if (diff >= 2) return "rounded-sm bg-destructive/20 text-destructive";
  return "";
}

function ProfileSheet({ sport, competition, eventId, athleteId, row, pars = [], onClose }: { sport: EventSport; competition: string; eventId: string; athleteId: string; row: FieldRow | null; pars?: number[]; onClose: () => void }) {
  const { data, isLoading } = useQuery(eventProfileQuery(sport, competition, eventId, athleteId));
  const [round, setRound] = useState<number | null>(null);
  const card = data?.scorecard?.filter((r) => r.holes.length) ?? [];
  const cur = card.find((r) => r.round === round) ?? card[card.length - 1];
  const name = data?.name ?? row?.name ?? "";
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/70 backdrop-blur-sm" onClick={onClose}>
      <div className="max-h-[85vh] w-full overflow-y-auto rounded-t-2xl border-t border-border bg-background pb-[max(1rem,var(--safe-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="relative overflow-hidden bg-gradient-to-br from-primary/25 to-background p-4" style={row?.color ? { boxShadow: `inset 0 4px 0 ${row.color}` } : undefined}>
          <button type="button" aria-label="Close" onClick={onClose} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-background/70"><X className="h-4 w-4" /></button>
          <div className="flex items-center gap-3">
            <Avatar row={{ headshot: data?.headshot ?? row?.headshot, name, number: row?.number, color: row?.color }} className="h-16 w-16" />
            <div className="min-w-0">
              <p className="font-display text-2xl uppercase leading-none">{name}</p>
              {row && <p className="mt-1 text-xs text-muted-foreground">{[row.pos && `Pos ${row.pos}`, row.main, row.sub?.replace(/^#\d+\s·\s/, "")].filter(Boolean).join(" · ")}</p>}
              {data?.bio.length ? <p className="mt-0.5 text-[11px] text-muted-foreground">{data.bio.map((b) => b.value).join(" · ")}</p> : null}
            </div>
          </div>
        </div>
        <div className="space-y-3 p-4">
          {isLoading && <div className="h-24 animate-pulse rounded-xl bg-surface-2/60" />}
          {data?.stats.length ? (
            <div className="grid grid-cols-3 gap-1.5">
              {data.stats.map((s) => <div key={s.label} className="rounded-lg bg-surface-2/70 p-2"><p className="truncate text-[9px] font-bold uppercase text-muted-foreground">{s.label}</p><p className="font-display text-lg leading-none">{s.value}</p></div>)}
            </div>
          ) : null}
          {cur && (
            <section>
              <div className="mb-2 flex gap-1">{card.map((r) => <button key={r.round} type="button" onClick={() => setRound(r.round)} className={`h-7 flex-1 rounded-md text-[11px] font-bold ${r.round === cur.round ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>R{r.round} {r.total}</button>)}</div>
              {[[1, 9], [10, 18]].map(([a]) => (
                <div key={a} className="mb-2 grid grid-cols-[2.4rem_repeat(9,minmax(0,1fr))] gap-y-1 text-center text-[11px] tabular-nums">
                  <span className="text-left text-[9px] uppercase text-muted-foreground">Hole</span>
                  {Array.from({ length: 9 }, (_, i) => <span key={i} className="text-muted-foreground">{a! + i}</span>)}
                  <span className="text-left text-[9px] uppercase text-muted-foreground">Par</span>
                  {Array.from({ length: 9 }, (_, i) => <span key={i} className="text-muted-foreground">{cur.holes.find((h) => h.hole === a! + i)?.par ?? pars[a! + i - 1] ?? "—"}</span>)}
                  <span className="text-left text-[9px] uppercase text-muted-foreground">Score</span>
                  {Array.from({ length: 9 }, (_, i) => { const h = cur.holes.find((x) => x.hole === a! + i); return <span key={i} className="flex justify-center"><span className={`flex h-5 w-5 items-center justify-center font-bold ${scoreTone(h?.strokes ?? null, h?.par ?? null)}`}>{h?.strokes ?? "·"}</span></span>; })}
                </div>
              ))}
              <p className="text-[10px] text-muted-foreground">Circle = birdie · filled = eagle or better · square = bogey or worse</p>
            </section>
          )}
          {data?.results.length ? (
            <section>
              <h4 className="mb-1 text-[10px] font-black uppercase tracking-wider text-muted-foreground">{sport === "tennis" ? "This event" : sport === "golf" ? "Rounds" : "Recent results"}</h4>
              <ul className="divide-y divide-border/50 rounded-xl border border-border/60">{data.results.map((r, i) => <li key={i} className="flex justify-between gap-3 px-3 py-1.5 text-[12px]"><span className="truncate text-muted-foreground">{r.label}</span><span className="shrink-0 font-semibold">{r.value}</span></li>)}</ul>
            </section>
          ) : null}
          {!isLoading && !data && <p className="text-sm text-muted-foreground">No extra profile details from the feed for this one.</p>}
        </div>
      </div>
    </div>
  );
}

export function EventCenter({ sport, eventId, competition, session, onSession }: { sport: EventSport; eventId: string; competition: string; session: string; onSession: (s: string) => void }) {
  const [tab, setTab] = useState<"board" | "feed" | "stats" | "info">("board");
  const [golfView, setGolfView] = useState<"board" | "tee">("board");
  const [picked, setPicked] = useState<{ id: string; row: FieldRow | null } | null>(null);
  const { user } = useAuth();
  const first = useQuery(eventDetailQuery(sport, competition, eventId, session, false));
  const live = first.data?.state === "in";
  const { data, isLoading, dataUpdatedAt } = useQuery(eventDetailQuery(sport, competition, eventId, session, live));
  if (isLoading && !data) return <div className="space-y-2"><div className="h-36 animate-pulse rounded-2xl bg-surface-2/60" />{[0, 1].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-2/50" />)}</div>;
  if (!data) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">This event isn't available right now.</p>;
  const pickRow = (r: FieldRow) => setPicked({ id: r.athleteId ?? r.id, row: r });
  // Stubs: today while live; for finished races the race day (Eastern), so the day's list finds it.
  const raceStart = data.sessions.find((x) => /race|grand prix/i.test(x.label) && x.start)?.start ?? "";
  const stubDay = data.state === "in"
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
    : data.state === "post" && raceStart
      ? new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(raceStart))
      : "";
  const boardLabel = sport === "tennis" ? "Matches" : sport === "golf" ? "Leaderboard" : "Order";
  const totalLaps = Number(data.venueFacts?.find((f) => f.label === "Laps")?.value) || 0;
  return (
    <div>
      <BroadcastHeader d={data} />
      {user ? (
        <div className="-mt-1 mb-2 flex items-center justify-end gap-2">
          {stubDay ? (
            <Link
              to="/stubs/new"
              search={{ ...(data.state === "in" ? { here: "1" as const } : {}), sport, date: stubDay, game: eventId, ...(competition ? { competition } : {}) }}
              className="flex h-8 items-center gap-1 rounded-md border border-primary/40 px-2.5 text-[11px] font-semibold text-primary"
            >
              <Ticket className="h-3.5 w-3.5 -rotate-12" />{data.state === "in" ? "Here? Check in" : "Were you there?"}
            </Link>
          ) : null}
          {data.state !== "post" ? <GameAlertMenu sport={sport} competition={competition} externalGameId={eventId} compact /> : null}
        </div>
      ) : null}
      {sport !== "tennis" && <Spotlight d={data} onPick={pickRow} />}

      {data.sessions.length > 1 && (
        <div className="mb-2 flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {data.sessions.map((s) => (
            <button key={s.id} type="button" onClick={() => onSession(s.id)} className={`h-8 shrink-0 rounded-md px-3 text-[11px] font-black uppercase tracking-wide ${s.id === data.session ? "bg-foreground text-background" : "bg-surface-2 text-muted-foreground"}`}>
              {s.label}{s.state === "in" && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-destructive" />}
            </button>
          ))}
        </div>
      )}

      <VenueCard d={data} />

      <div className="sticky top-0 z-20 -mx-1 mb-2 grid grid-cols-4 gap-1 rounded-lg bg-background/95 p-1 backdrop-blur">
        {([["board", boardLabel], ["feed", "Feed"], ["stats", "Stats"], ["info", "Info"]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`h-8 rounded-md text-[10px] font-black uppercase tracking-wide ${tab === k ? "bg-primary text-primary-foreground" : "bg-surface-2/70 text-muted-foreground"}`}>{l}</button>
        ))}
      </div>

      {tab === "board" && (sport === "tennis" ? <TennisView d={data} onPick={(id) => setPicked({ id, row: null })} /> : data.rows.length ? (
        <>
          {sport === "golf" && (
            <div className="mb-2 flex gap-1">{(["board", "tee"] as const).map((v) => <button key={v} type="button" onClick={() => setGolfView(v)} className={`h-7 rounded-md px-3 text-[10px] font-black uppercase ${golfView === v ? "bg-foreground text-background" : "bg-surface-2 text-muted-foreground"}`}>{v === "board" ? "Leaderboard" : "Tee times"}</button>)}</div>
          )}
          {sport === "golf" && golfView === "tee" ? <TeeTimes d={data} /> : <RaceTable d={data} onPick={pickRow} />}
          <p className="mt-1.5 text-[10px] text-muted-foreground">Tap anyone for their profile{sport === "golf" ? " and hole-by-hole scorecard" : ""}.{sport === "f1" ? " Tyre = compound and laps on that set." : ""}</p>
        </>
      ) : <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">{data.note ?? "Results appear once the session starts."}</p>)}

      {tab === "feed" && (
        <div className="space-y-2">
          {(sport === "nascar" || sport === "f1") && <FlagTimeline flags={data.flags ?? []} total={totalLaps} />}
          {data.feed.length ? (
            <ol className="space-y-1.5">
              {data.feed.map((f) => (
                <li key={f.id} className={`rounded-lg border-l-[3px] bg-surface-2/60 px-3 py-2 ${f.tone === "flag" ? "border-l-warning" : f.tone === "bad" ? "border-l-destructive" : f.tone === "good" ? "border-l-success" : "border-l-border"}`}>
                  <p className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-muted-foreground">{f.tone === "flag" && <Flag className="h-3 w-3 text-warning" />}{f.label}</p>
                  <p className="text-[13px] leading-snug">{f.text}</p>
                </li>
              ))}
            </ol>
          ) : <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">No feed updates for this session yet.</p>}
        </div>
      )}

      {tab === "stats" && <StatsTab d={data} />}

      {tab === "info" && (
        <div className="space-y-2">
          {data.pastWinners?.length ? (
            <section className="overflow-hidden rounded-xl border border-border/70">
              <h3 className="flex items-center gap-1.5 bg-gradient-to-r from-accent/25 to-transparent px-3 py-2 text-[11px] font-black uppercase tracking-wider"><Trophy className="h-3.5 w-3.5 text-accent" />Past winners</h3>
              <ul className="divide-y divide-border/50">{data.pastWinners.map((w, i) => <li key={i} className="flex items-center gap-3 px-3 py-2 text-sm"><span className="w-16 shrink-0 font-display text-muted-foreground">{w.year}</span><span className="min-w-0 flex-1 truncate font-semibold">{w.name}</span>{w.note && <span className="shrink-0 truncate text-[11px] text-muted-foreground">{w.note}</span>}</li>)}</ul>
            </section>
          ) : null}
          <dl className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/70">
            {data.info.filter((i) => i.value && i.value !== "Not available").map((i) => <div key={i.label} className="flex items-start justify-between gap-3 px-3 py-2 text-sm"><dt className="text-muted-foreground">{i.label}</dt><dd className="text-right font-semibold">{i.value}</dd></div>)}
          </dl>
        </div>
      )}

      {live && <p className="mt-3 text-center text-[9px] uppercase tracking-wide text-muted-foreground">Live · updated {new Date(dataUpdatedAt).toLocaleTimeString()}</p>}
      {picked && <ProfileSheet sport={sport} competition={competition} eventId={eventId} athleteId={picked.id} row={picked.row} pars={data.pars ?? []} onClose={() => setPicked(null)} />}
    </div>
  );
}
