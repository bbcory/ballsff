import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Flag, Radio, X } from "lucide-react";

import { eventBoardQuery, eventDetailQuery, eventStandingsQuery } from "@/lib/event-sports.functions";
import { EVENT_COMPETITIONS, type EventCard, type EventDetail, type FieldRow, type TennisMatch } from "@/lib/event-sports-types";
import { SportGlyph } from "@/components/live/sport-glyph";

type EventSport = "nascar" | "f1" | "golf" | "tennis";

function when(iso: string, end?: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric" };
  const a = d.toLocaleDateString("en-US", opts);
  if (end) {
    const b = new Date(end).toLocaleDateString("en-US", opts);
    return a === b ? a : `${a} – ${b}`;
  }
  return `${a} · ${d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}`;
}

function StateChip({ state }: { state: string }) {
  if (state === "in")
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-destructive/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-destructive">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" /> Live
      </span>
    );
  if (state === "post") return <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[9px] font-bold uppercase text-muted-foreground">Final</span>;
  return <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">Upcoming</span>;
}

/** Series / tour switch (Cup·Xfinity·Truck, PGA·LPGA, ATP·WTA). */
export function EventCompetitionPicker({ sport, value, onChange }: { sport: EventSport; value: string; onChange: (v: string) => void }) {
  const opts = EVENT_COMPETITIONS[sport];
  if (opts.length < 2) return null;
  return (
    <div className="mb-2 flex gap-1" role="tablist" aria-label="Series">
      {opts.map((o) => (
        <button
          key={o.id || "default"}
          type="button"
          role="tab"
          aria-selected={o.id === value}
          onClick={() => onChange(o.id)}
          className={`h-7 flex-1 rounded-md border text-[11px] font-bold uppercase ${o.id === value ? "border-primary bg-primary/12 text-primary" : "border-border/70 bg-surface-2/75 text-muted-foreground"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Live first, then the next few upcoming, then recent finals. */
function orderEvents(events: EventCard[]) {
  const now = Date.now();
  const live = events.filter((e) => e.state === "in");
  const upcoming = events.filter((e) => e.state === "pre" && Date.parse(e.start) >= now - 86_400_000).sort((a, b) => a.start.localeCompare(b.start));
  const done = events.filter((e) => e.state === "post").sort((a, b) => b.start.localeCompare(a.start));
  return { live, upcoming, done };
}

export function EventBoard({ sport, competition }: { sport: EventSport; competition: string }) {
  const { data, isLoading } = useQuery(eventBoardQuery(sport, competition));
  const [showAll, setShowAll] = useState(false);
  const groups = useMemo(() => orderEvents(data?.events ?? []), [data]);
  if (isLoading && !data) return <div className="space-y-1.5">{[0, 1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl border border-border/60 bg-surface-2/50" />)}</div>;
  if (!data?.events.length) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">No events on the schedule right now.</p>;
  const sections: Array<[string, EventCard[]]> = [
    ["Live now", groups.live],
    ["Up next", showAll ? groups.upcoming : groups.upcoming.slice(0, 4)],
    ["Results", showAll ? groups.done : groups.done.slice(0, 4)],
  ];
  return (
    <div className="space-y-3">
      {sections.map(([title, list]) =>
        list.length ? (
          <section key={title}>
            <h2 className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {title === "Live now" && <Radio className="h-3 w-3 text-destructive" />}
              {title}
            </h2>
            <div className="space-y-1.5">
              {list.map((e) => (
                <Link
                  key={e.id}
                  to="/live/event/$sport/$eventId"
                  params={{ sport, eventId: e.id }}
                  search={{ competition: competition || undefined, session: undefined }}
                  className={`flex items-center gap-3 rounded-xl border bg-surface-2/60 p-3 ${e.state === "in" ? "border-destructive/40" : "border-border/70"}`}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-background text-foreground">
                    <SportGlyph sport={sport} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <StateChip state={e.state} />
                      {e.major && <span className="rounded-full bg-accent px-1.5 py-0.5 text-[9px] font-bold uppercase text-accent-foreground">Major</span>}
                      <span className="truncate text-[10px] text-muted-foreground">{when(e.start, sport === "golf" || sport === "tennis" ? e.end : undefined)}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-sm font-semibold">{e.name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{[e.venue, e.detail].filter(Boolean).join(" · ")}</span>
                    {e.headline && <span className="block truncate text-[11px] font-semibold text-foreground">{e.headline}</span>}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                </Link>
              ))}
            </div>
          </section>
        ) : null,
      )}
      {!showAll && (groups.upcoming.length > 4 || groups.done.length > 4) && (
        <button type="button" onClick={() => setShowAll(true)} className="h-9 w-full rounded-lg border border-border bg-surface-2 text-xs font-semibold text-muted-foreground">
          Full season schedule
        </button>
      )}
    </div>
  );
}

export function EventStandingsView({ sport, competition }: { sport: EventSport; competition: string }) {
  const { data, isLoading } = useQuery(eventStandingsQuery(sport, competition));
  if (isLoading) return <div className="h-40 animate-pulse rounded-xl bg-surface-2/50" />;
  if (!data) return null;
  const table = (t: { title: string; columns: string[]; rows: Array<{ pos: string; name: string; sub?: string; cells: string[] }> }) => (
    <section className="mb-3 overflow-hidden rounded-xl border border-border/70">
      <h3 className="bg-surface-2 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{t.title}</h3>
      <table className="w-full text-xs">
        <thead>
          <tr className="text-[9px] uppercase text-muted-foreground">
            <th className="w-8 px-2 py-1 text-left">#</th>
            <th className="px-1 py-1 text-left">Name</th>
            {t.columns.map((c) => <th key={c} className="px-1.5 py-1 text-right">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((r, i) => (
            <tr key={`${r.pos}-${r.name}-${i}`} className="border-t border-border/40">
              <td className="px-2 py-1.5 tabular-nums text-muted-foreground">{r.pos}</td>
              <td className="max-w-0 px-1 py-1.5"><span className="block truncate font-semibold">{r.name}</span>{r.sub && <span className="block truncate text-[10px] text-muted-foreground">{r.sub}</span>}</td>
              {r.cells.map((c, j) => <td key={j} className={`px-1.5 py-1.5 text-right tabular-nums ${j === 0 ? "font-bold" : ""}`}>{c}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
  return (
    <div>
      {data.note && <p className="mb-2 rounded-xl border border-border bg-surface-2 p-3 text-sm text-muted-foreground">{data.note}</p>}
      {data.rows.length > 0 && table(data)}
      {data.extra && data.extra.rows.length > 0 && table(data.extra)}
    </div>
  );
}

// ───────────── event center ─────────────

function scoreTone(strokes: number | null, par: number | null) {
  if (strokes == null || par == null) return "";
  const d = strokes - par;
  if (d <= -2) return "rounded-full bg-accent text-accent-foreground";
  if (d === -1) return "rounded-full ring-1 ring-success text-success";
  if (d === 1) return "rounded-sm ring-1 ring-destructive/60";
  if (d >= 2) return "rounded-sm bg-destructive/20 text-destructive";
  return "";
}

function Scorecard({ row, pars, onClose }: { row: FieldRow; pars: number[]; onClose: () => void }) {
  const [round, setRound] = useState(() => row.rounds?.filter((r) => r.holes.length).at(-1)?.round ?? 1);
  const cur = row.rounds?.find((r) => r.round === round);
  const halves = [[1, 9], [10, 18]] as const;
  return (
    <div className="fixed inset-0 z-50 flex items-end bg-background/70 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full rounded-t-2xl border-t border-border bg-background p-4 pb-[max(1rem,var(--safe-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center gap-3">
          {row.headshot && <img src={row.headshot} alt="" className="h-11 w-11 rounded-full bg-surface-2 object-cover" />}
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-bold">{row.name}</p>
            <p className="text-xs text-muted-foreground">{row.pos} · {row.main}</p>
          </div>
          <button type="button" aria-label="Close" onClick={onClose} className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-2"><X className="h-4 w-4" /></button>
        </div>
        <div className="mb-3 flex gap-1">
          {(row.rounds ?? []).map((r) => (
            <button key={r.round} type="button" onClick={() => setRound(r.round)} className={`h-7 flex-1 rounded-md text-[11px] font-bold ${r.round === round ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
              R{r.round}{r.total ? ` · ${r.total}` : ""}
            </button>
          ))}
        </div>
        {!cur?.holes.length ? (
          <p className="text-sm text-muted-foreground">No holes played in this round yet.</p>
        ) : (
          halves.map(([a, b]) => (
            <div key={a} className="mb-2 grid grid-cols-[2.5rem_repeat(9,minmax(0,1fr))] gap-y-1 text-center text-[11px] tabular-nums">
              <span className="text-left text-[9px] uppercase text-muted-foreground">Hole</span>
              {Array.from({ length: 9 }, (_, i) => <span key={i} className="text-muted-foreground">{a + i}</span>)}
              <span className="text-left text-[9px] uppercase text-muted-foreground">Par</span>
              {Array.from({ length: 9 }, (_, i) => <span key={i} className="text-muted-foreground">{pars[a + i - 1] ?? "—"}</span>)}
              <span className="text-left text-[9px] uppercase text-muted-foreground">Score</span>
              {Array.from({ length: 9 }, (_, i) => {
                const h = cur.holes.find((x) => x.hole === a + i);
                return <span key={i} className="flex justify-center"><span className={`flex h-5 w-5 items-center justify-center font-bold ${scoreTone(h?.strokes ?? null, h?.par ?? null)}`}>{h?.strokes ?? "·"}</span></span>;
              })}
              {b === 9 ? null : null}
            </div>
          ))
        )}
        <p className="mt-2 text-[10px] text-muted-foreground">Circle = birdie, filled = eagle or better, square = bogey or worse.</p>
      </div>
    </div>
  );
}

function FieldTable({ detail, onPick }: { detail: EventDetail; onPick?: (r: FieldRow) => void }) {
  const [all, setAll] = useState(false);
  const rows = all ? detail.rows : detail.rows.slice(0, 40);
  return (
    <div className="overflow-hidden rounded-xl border border-border/70">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[22rem] text-xs">
          <thead className="bg-surface-2 text-[9px] uppercase text-muted-foreground">
            <tr>
              <th className="sticky left-0 z-10 w-9 bg-surface-2 px-2 py-1.5 text-left">Pos</th>
              <th className="sticky left-9 z-10 bg-surface-2 px-1 py-1.5 text-left">{detail.sport === "golf" ? "Player" : "Driver"}</th>
              {detail.mainLabel && <th className="px-1.5 py-1.5 text-right">{detail.mainLabel}</th>}
              {detail.columns.map((c) => <th key={c} className="px-1.5 py-1.5 text-right">{c}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const cutHere = detail.sport === "golf" && r.out && !rows[i - 1]?.out && i > 0;
              return (
                <tr key={r.id} onClick={onPick ? () => onPick(r) : undefined} className={`border-t ${cutHere ? "border-t-2 border-destructive/60" : "border-border/40"} ${r.out ? "opacity-60" : ""} ${onPick ? "cursor-pointer active:bg-surface-2" : ""}`}>
                  <td className="sticky left-0 bg-background px-2 py-1.5 font-bold tabular-nums">
                    {r.pos}
                    {typeof r.move === "number" && r.move !== 0 && <span className={`ml-0.5 text-[8px] ${r.move > 0 ? "text-success" : "text-destructive"}`}>{r.move > 0 ? "▲" : "▼"}{Math.abs(r.move)}</span>}
                  </td>
                  <td className="sticky left-9 max-w-[9.5rem] bg-background px-1 py-1.5">
                    <span className="flex items-center gap-1.5">
                      {r.flag && <img src={r.flag} alt="" className="h-2.5 w-3.5 shrink-0 rounded-[1px] object-cover" />}
                      <span className="truncate font-semibold">{r.name}</span>
                    </span>
                    {r.sub && <span className="block truncate text-[9px] text-muted-foreground">{r.sub}</span>}
                  </td>
                  {detail.mainLabel && <td className={`px-1.5 py-1.5 text-right font-bold tabular-nums ${r.main.startsWith("-") ? "text-success" : ""}`}>{r.main || "—"}</td>}
                  {r.cells.map((c, j) => <td key={j} className="whitespace-nowrap px-1.5 py-1.5 text-right tabular-nums text-muted-foreground">{c}</td>)}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {!all && detail.rows.length > 40 && (
        <button type="button" onClick={() => setAll(true)} className="h-9 w-full border-t border-border/60 text-xs font-semibold text-muted-foreground">Show all {detail.rows.length}</button>
      )}
    </div>
  );
}

function MatchCard({ m }: { m: TennisMatch }) {
  const maxSets = Math.max(m.sides[0].sets.length, m.sides[1].sets.length);
  return (
    <div className={`rounded-xl border bg-surface-2/60 p-2.5 ${m.state === "in" ? "border-destructive/40" : "border-border/70"}`}>
      <div className="mb-1.5 flex items-center gap-1.5 text-[9px] uppercase text-muted-foreground">
        <StateChip state={m.state} />
        <span className="truncate">{[m.round, m.court].filter(Boolean).join(" · ")}</span>
        {m.state === "pre" && m.start && <span className="ml-auto">{new Date(m.start).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span>}
      </div>
      {m.sides.map((s, i) => (
        <div key={i} className={`flex items-center gap-2 py-0.5 ${m.state === "post" && !s.winner ? "text-muted-foreground" : ""}`}>
          {s.flag && <img src={s.flag} alt="" className="h-2.5 w-3.5 rounded-[1px] object-cover" />}
          <span className={`min-w-0 flex-1 truncate text-[13px] ${s.winner ? "font-bold" : "font-medium"}`}>
            {s.seed && <span className="mr-1 text-[10px] text-muted-foreground">({s.seed})</span>}
            {s.name}
          </span>
          {s.serving && m.state === "in" && <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-label="Serving" />}
          <span className="flex gap-1">
            {Array.from({ length: maxSets }, (_, j) => {
              const set = s.sets[j];
              return (
                <span key={j} className={`w-4 text-center text-[13px] tabular-nums ${set?.won ? "font-bold text-foreground" : ""}`}>
                  {set?.games ?? ""}
                  {set?.tiebreak != null && <sup className="text-[8px]">{set.tiebreak}</sup>}
                </span>
              );
            })}
          </span>
        </div>
      ))}
    </div>
  );
}

function TennisView({ detail, group }: { detail: EventDetail; group: string }) {
  const matches = (detail.matches ?? []).filter((m) => !group || m.group === group);
  const order = (s: string) => (s === "in" ? 0 : s === "pre" ? 1 : 2);
  const byRound = new Map<string, TennisMatch[]>();
  for (const m of [...matches].sort((a, b) => order(a.state) - order(b.state) || b.start.localeCompare(a.start))) {
    const key = m.state === "in" ? "Live now" : m.state === "pre" ? "Order of play" : m.round || "Results";
    byRound.set(key, [...(byRound.get(key) ?? []), m]);
  }
  if (!matches.length) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">No matches in this draw yet.</p>;
  return (
    <div className="space-y-3">
      {[...byRound.entries()].map(([k, list]) => (
        <section key={k}>
          <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{k}</h3>
          <div className="grid gap-1.5">{list.map((m) => <MatchCard key={m.id} m={m} />)}</div>
        </section>
      ))}
    </div>
  );
}

export function EventCenter({ sport, eventId, competition, session, onSession }: { sport: EventSport; eventId: string; competition: string; session: string; onSession: (s: string) => void }) {
  const [tab, setTab] = useState<"board" | "feed" | "info">("board");
  const [picked, setPicked] = useState<FieldRow | null>(null);
  const first = useQuery(eventDetailQuery(sport, competition, eventId, session, false));
  const live = first.data?.state === "in";
  const { data, isLoading, dataUpdatedAt } = useQuery(eventDetailQuery(sport, competition, eventId, session, live));
  if (isLoading && !data) return <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="h-24 animate-pulse rounded-xl bg-surface-2/50" />)}</div>;
  if (!data) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">This event isn't available right now.</p>;
  const boardLabel = sport === "tennis" ? "Matches" : sport === "golf" ? "Leaderboard" : "Running order";
  return (
    <div>
      <section className="mb-2 rounded-xl border border-border/70 bg-surface-2/60 p-3">
        <div className="flex items-center gap-2">
          <StateChip state={data.state} />
          {data.detail && <span className="truncate text-[11px] text-muted-foreground">{data.detail}</span>}
        </div>
        <h1 className="mt-1 text-lg font-bold leading-tight">{data.name}</h1>
        {data.venue && <p className="text-xs text-muted-foreground">{data.venue}</p>}
        {data.cutLine && <p className="mt-1 text-[11px] font-semibold text-destructive">Projected/actual cut: {data.cutLine}</p>}
        {live && <p className="mt-1 text-[9px] uppercase tracking-wide text-muted-foreground">Updated {new Date(dataUpdatedAt).toLocaleTimeString()}</p>}
      </section>

      {data.sessions.length > 1 && (
        <div className="mb-2 flex gap-1 overflow-x-auto [scrollbar-width:none]">
          {data.sessions.map((s) => (
            <button key={s.id} type="button" onClick={() => onSession(s.id)} className={`h-7 shrink-0 rounded-md px-2.5 text-[11px] font-bold uppercase ${s.id === data.session ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>
              {s.label}
              {s.state === "in" && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-destructive" />}
            </button>
          ))}
        </div>
      )}

      <div className="mb-2 grid grid-cols-3 gap-1 rounded-lg bg-surface-2/60 p-1">
        {([["board", boardLabel], ["feed", "Feed"], ["info", "Info"]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`h-8 rounded-md text-[11px] font-bold uppercase ${tab === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>{l}</button>
        ))}
      </div>

      {tab === "board" &&
        (sport === "tennis" ? (
          <TennisView detail={data} group={data.session} />
        ) : data.rows.length ? (
          <>
            <FieldTable detail={data} {...(sport === "golf" ? { onPick: setPicked } : {})} />
            {sport === "golf" && <p className="mt-1.5 text-[10px] text-muted-foreground">Tap a player for the hole-by-hole scorecard.</p>}
            {sport === "f1" && <p className="mt-1.5 text-[10px] text-muted-foreground">Tyre = compound (S/M/H/I/W) and laps on that set.</p>}
          </>
        ) : (
          <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">{data.note ?? "Results appear once the session starts."}</p>
        ))}

      {tab === "feed" && (
        data.feed.length ? (
          <ol className="space-y-1.5">
            {data.feed.map((f) => (
              <li key={f.id} className={`rounded-lg border-l-2 bg-surface-2/60 px-3 py-2 ${f.tone === "flag" ? "border-l-accent" : f.tone === "bad" ? "border-l-destructive" : f.tone === "good" ? "border-l-success" : "border-l-border"}`}>
                <p className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
                  {f.tone === "flag" && <Flag className="h-3 w-3" />}
                  {f.label}
                </p>
                <p className="text-[13px] leading-snug">{f.text}</p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">No feed updates for this session yet.</p>
        )
      )}

      {tab === "info" && (
        <dl className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/70">
          {data.info.map((i) => (
            <div key={i.label} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
              <dt className="text-muted-foreground">{i.label}</dt>
              <dd className="text-right font-semibold">{i.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {picked && <Scorecard row={picked} pars={data.pars ?? []} onClose={() => setPicked(null)} />}
    </div>
  );
}
