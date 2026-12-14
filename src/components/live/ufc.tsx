import { CareerMoments } from "./career-moments";
import { useEffect, useMemo, useRef, useState } from "react";
import { UfcLiveTracker } from "@/components/live/ufc-live";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Crown, Minus, TrendingDown, TrendingUp, Trophy } from "lucide-react";

import { gradeUfcFinalFn, ufcCardQuery, ufcFightQuery, ufcFighterQuery, ufcRankingsQuery } from "@/lib/ufc.functions";
import { rankLabel, type UfcCardEvent, type UfcCardFight, type UfcCardFighter, type UfcFight, type UfcFighter, type UfcHistoryFight, type UfcRank, type UfcRankTag } from "@/lib/ufc-types";

// ------------------------------------------------------------------ atoms

export function FighterFace({ src, flag, size = 44, won, className = "" }: { src: string; flag?: string; size?: number; won?: boolean; className?: string }) {
  const [broken, setBroken] = useState(false);
  return (
    <span
      className={`relative inline-flex shrink-0 items-end justify-center overflow-hidden rounded-full border bg-surface-2 ${won ? "border-primary ring-2 ring-primary/30" : "border-border/70"} ${className}`}
      style={{ width: size, height: size }}
    >
      {!broken && src ? (
        <img decoding="async" src={src} alt="" loading="lazy" onError={() => setBroken(true)} className="h-full w-full object-cover object-top" />
      ) : flag ? (
        <img loading="lazy" decoding="async" src={flag} alt="" className="h-1/2 w-1/2 self-center object-contain" />
      ) : null}
    </span>
  );
}

export function RankChip({ tag, className = "" }: { tag: UfcRankTag | null | undefined; className?: string }) {
  if (!tag) return null;
  const label = rankLabel(tag);
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      {label && (
        <span className={`rounded px-1 text-[9px] font-bold leading-4 ${tag.champion ? "bg-primary text-primary-foreground" : "bg-surface-2 text-foreground ring-1 ring-border"}`}>
          {tag.champion ? <Crown className="inline h-2.5 w-2.5 -translate-y-px" /> : null} {label}
        </span>
      )}
      {tag.p4p != null && <span className="rounded bg-primary/15 px-1 text-[9px] font-bold leading-4 text-primary">P4P #{tag.p4p}</span>}
    </span>
  );
}

export function StreakChip({ streak }: { streak: string }) {
  if (!streak) return null;
  const win = streak.startsWith("W");
  return (
    <span className={`rounded px-1 text-[9px] font-bold leading-4 ${win ? "bg-success/15 text-success" : "bg-destructive/15 text-destructive"}`}>
      {streak}
    </span>
  );
}

function ResultDot({ r }: { r: UfcHistoryFight["result"] }) {
  const cls = r === "W" ? "bg-success text-success-foreground" : r === "L" ? "bg-destructive text-destructive-foreground" : "bg-muted text-foreground";
  return <span className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${cls}`}>{r}</span>;
}

export function RoundTracker({ rounds, current, state }: { rounds: number; current: number; state: string }) {
  return (
    <div className="flex items-center justify-center gap-1.5">
      {Array.from({ length: rounds }, (_, i) => i + 1).map((r) => {
        const done = state === "post" ? r <= current : r < current;
        const now = state === "in" && r === current;
        return (
          <span
            key={r}
            className={`flex h-6 min-w-8 items-center justify-center rounded-md border px-1.5 text-[10px] font-bold ${
              now ? "animate-pulse border-destructive bg-destructive/15 text-destructive" : done ? "border-primary/50 bg-primary/15 text-primary" : "border-border bg-background text-muted-foreground"
            }`}
          >
            R{r}
          </span>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ fight card list (Scores tab)

function CardFighter({ f, align, state }: { f: UfcCardFighter; align: "left" | "right"; state: string }) {
  const dim = state === "post" && !f.winner;
  return (
    <div className={`flex min-w-0 flex-1 items-center gap-2 ${align === "right" ? "flex-row-reverse text-right" : ""} ${dim ? "opacity-55" : ""}`}>
      <FighterFace src={f.headshot} flag={f.flag} size={46} won={state === "post" && f.winner} />
      <div className="min-w-0">
        <div className={`flex items-center gap-1 ${align === "right" ? "justify-end" : ""}`}>
          {f.flag && <img loading="lazy" decoding="async" src={f.flag} alt="" className="h-2.5 w-3.5 shrink-0 rounded-[2px] object-cover" />}
          <RankChip tag={f.rank} />
        </div>
        <p className="truncate text-[12px] font-semibold leading-tight">{f.short || f.name}</p>
        <p className="text-[10px] tabular-nums text-muted-foreground">{f.record}</p>
      </div>
    </div>
  );
}

function FightRow({ fight, featured }: { fight: UfcCardFight; featured?: "live" | "next" }) {
  const [a, b] = fight.fighters;
  if (!a || !b) return null;
  const winner = fight.fighters.find((f) => f.winner);
  return (
    <Link
      to="/live/$gameId"
      params={{ gameId: fight.id }}
      search={{ sport: "ufc" } as never}
      className={`block rounded-md border px-2 py-2 active:bg-surface-2 ${
        featured === "live"
          ? "border-destructive/60 bg-destructive/10 ring-1 ring-destructive/20"
          : featured === "next"
            ? "border-primary/60 bg-primary/10 ring-1 ring-primary/20"
            : "border-border/70 bg-surface-2/55"
      }`}
    >
      <div className="mb-1 flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
        {featured === "next" && <span className="text-primary">Up next ·</span>}
        <span>{fight.weightClass}</span>
        {fight.title && <span className="flex items-center gap-0.5 text-primary"><Trophy className="h-2.5 w-2.5" />Title</span>}
        <span>· {fight.rounds} rds</span>
        <span className="ml-auto">
          {fight.state === "in" ? (
            <span className="flex items-center gap-1 text-destructive"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-destructive" />R{fight.period} {fight.clock}</span>
          ) : fight.state === "post" ? (
            winner ? `${winner.short || winner.name} wins` : "Final"
          ) : fight.start ? (
            new Date(fight.start).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })
          ) : fight.detail}
        </span>
      </div>
      <div className="flex items-center gap-2">
        <CardFighter f={a} align="left" state={fight.state} />
        <span className="shrink-0 font-display text-[11px] text-muted-foreground">VS</span>
        <CardFighter f={b} align="right" state={fight.state} />
      </div>
    </Link>
  );
}

/** "Early prelims 6:00 PM · Prelims 8:00 PM · Main card 10:00 PM" with where each airs and a countdown. */
function CardSchedule({ segments }: { segments: NonNullable<UfcCardEvent["segments"]> }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const timed = segments.filter((s) => s.start).sort((a, b) => a.start.localeCompare(b.start));
  if (timed.length === 0) return null;
  const next = timed.find((s) => new Date(s.start).getTime() > now);
  const mins = next ? Math.max(0, Math.round((new Date(next.start).getTime() - now) / 60_000)) : 0;
  const until = mins >= 1440 ? `${Math.floor(mins / 1440)}d ${Math.floor((mins % 1440) / 60)}h` : mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  return (
    <div className="mb-2 rounded-md border border-border/70 bg-surface-2/55 px-2.5 py-2">
      {next ? (
        <p className="mb-1.5 text-[11px] font-semibold">
          {next.label} starts in <span className="tabular-nums text-primary">{until}</span>
        </p>
      ) : null}
      <ul className="grid grid-cols-3 gap-1.5">
        {timed.map((s) => {
          const started = new Date(s.start).getTime() <= now;
          return (
            <li key={s.label} className={`min-w-0 rounded border px-1.5 py-1 ${started ? "border-border/50 opacity-70" : "border-border"}`}>
              <p className="truncate text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{s.label}</p>
              <p className="text-[12px] font-semibold tabular-nums">{new Date(s.start).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</p>
              {s.broadcast ? <p className="truncate text-[9px] text-muted-foreground">{s.broadcast}</p> : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function UfcCardList({ date }: { date: string }) {
  const { data, isLoading } = useQuery(ufcCardQuery(date));
  if (isLoading && !data) return <div className="space-y-1.5">{[0, 1, 2].map((i) => <div key={i} className="h-[76px] animate-pulse rounded-md border border-border/60 bg-surface-2/50" />)}</div>;
  if (!data?.length) return null;
  return (
    <div className="space-y-3">
      {data.map((ev) => {
        const liveFights = ev.fights.filter((fight) => fight.state === "in");
        const completedFights = ev.fights.filter((fight) => fight.state === "post");
        const upcomingFights = ev.fights.filter((fight) => fight.state === "pre");
        const cardIsBetweenFights = liveFights.length === 0 && completedFights.length > 0 && upcomingFights.length > 0;
        // The feed arrives in main-event-first display order, so the last
        // remaining bout is the next chronological fight during an event.
        const nextFight = cardIsBetweenFights ? upcomingFights.at(-1) : undefined;
        const cardIsActive = liveFights.length > 0 || cardIsBetweenFights;
        const regularFights = cardIsActive
          ? upcomingFights.filter((fight) => fight.id !== nextFight?.id)
          : ev.fights;
        const segments = [...new Set(regularFights.map((fight) => fight.segment))];
        return (
          <section key={ev.id}>
            <div className="mb-1.5 flex items-end gap-2 px-0.5">
              <div className="min-w-0 flex-1">
                <h2 className="truncate font-display text-base uppercase leading-tight">{ev.name}</h2>
                {ev.venue && <p className="truncate text-[10px] text-muted-foreground">{ev.venue}</p>}
              </div>
              <Link to="/live/ufc/rankings" className="shrink-0 text-[10px] font-semibold uppercase text-primary">Rankings</Link>
            </div>
            <CardSchedule segments={ev.segments ?? []} />
            {liveFights.length > 0 && (
              <div className="mb-2">
                <p className="mb-1 px-0.5 text-[9px] font-bold uppercase tracking-wider text-destructive">Live now</p>
                <div className="space-y-1.5">
                  {liveFights.map((fight) => <FightRow key={fight.id} fight={fight} featured="live" />)}
                </div>
              </div>
            )}
            {nextFight && (
              <div className="mb-2">
                <FightRow fight={nextFight} featured="next" />
              </div>
            )}
            {segments.map((seg) => (
              <div key={seg} className="mb-2">
                <p className="mb-1 px-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{seg}</p>
                <div className="space-y-1.5">
                  {regularFights.filter((fight) => fight.segment === seg).map((fight) => <FightRow key={fight.id} fight={fight} />)}
                </div>
              </div>
            ))}
            {cardIsActive && completedFights.length > 0 && (
              <div className="mb-2">
                <p className="mb-1 px-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Completed</p>
                <div className="space-y-1.5">
                  {completedFights.map((fight) => <FightRow key={fight.id} fight={fight} />)}
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ rankings

function TrendIcon({ r }: { r: UfcRank }) {
  if (r.previous != null && r.rank != null && r.previous !== r.rank) {
    return r.previous > r.rank
      ? <span className="flex items-center text-[9px] font-bold text-success"><TrendingUp className="h-3 w-3" />{r.previous - r.rank}</span>
      : <span className="flex items-center text-[9px] font-bold text-destructive"><TrendingDown className="h-3 w-3" />{r.rank - r.previous}</span>;
  }
  return <Minus className="h-3 w-3 text-muted-foreground/60" />;
}

export function UfcRankingsView({ limit }: { limit?: number }) {
  const { data, isLoading } = useQuery(ufcRankingsQuery);
  const [key, setKey] = useState("m-pound-for-pound");
  const div = data?.find((d) => d.key === key) ?? data?.[0];
  if (isLoading) return <div className="h-64 animate-pulse rounded-md bg-surface-2/50" />;
  if (!data?.length || !div) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Rankings are not available right now.</p>;
  const groups: Array<[string, typeof data]> = [
    ["Pound for pound", data.filter((d) => d.p4p)],
    ["Men", data.filter((d) => !d.p4p && d.gender === "men")],
    ["Women", data.filter((d) => !d.p4p && d.gender === "women")],
  ];
  const rows = limit ? div.ranks.slice(0, limit) : div.ranks;
  return (
    <div>
      {!limit && (
        <div className="mb-2 space-y-1.5">
          {groups.map(([label, items]) => (
            <div key={label}>
              <p className="mb-0.5 px-0.5 text-[9px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
              <div className="flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {items.map((d) => (
                  <button key={d.key} type="button" onClick={() => setKey(d.key)} className={`h-7 shrink-0 rounded-md border px-2 text-[10px] font-semibold uppercase ${d.key === div.key ? "border-primary bg-primary/12 text-primary" : "border-border/70 bg-surface-2/60 text-muted-foreground"}`}>
                    {d.p4p ? (d.gender === "women" ? "Women" : "Men") : d.short}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="mb-1 flex items-baseline gap-2 px-0.5">
        <h2 className="font-display text-base uppercase">{div.title}</h2>
        {div.limit && <span className="text-[10px] text-muted-foreground">{div.limit} lbs</span>}
      </div>
      {div.champion && (
        <Link to="/live/ufc/fighter/$id" params={{ id: div.champion.id }} className="mb-1.5 flex items-center gap-3 rounded-md border border-primary/40 bg-gradient-to-r from-primary/15 to-transparent p-2">
          <FighterFace src={div.champion.headshot} flag={div.champion.flag} size={60} won />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1 text-[10px] font-bold uppercase text-primary"><Crown className="h-3 w-3" />Champion</p>
            <p className="truncate font-display text-lg uppercase leading-tight">{div.champion.name}</p>
            <p className="truncate text-[10px] text-muted-foreground">
              {div.champion.nickname ? `"${div.champion.nickname}" · ` : ""}{div.champion.record}
              {div.champion.defenses > 0 ? ` · ${div.champion.defenses} defense${div.champion.defenses > 1 ? "s" : ""}` : ""}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      )}
      <ol className="divide-y divide-border/50 overflow-hidden rounded-md border border-border/70 bg-surface-2/40">
        {rows.map((r) => (
          <li key={r.id}>
            <Link to="/live/ufc/fighter/$id" params={{ id: r.id }} className="flex min-h-12 items-center gap-2 px-2 py-1 active:bg-surface-2">
              <span className="w-6 text-center font-display text-sm tabular-nums">{r.rank}</span>
              <FighterFace src={r.headshot} flag={r.flag} size={36} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-semibold leading-tight">{r.name}</p>
                <p className="truncate text-[10px] text-muted-foreground">{r.nickname ? `"${r.nickname}" · ` : ""}{r.record}</p>
              </div>
              <TrendIcon r={r} />
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Quiet-day filler: P4P top 5 under a thin UFC slate. */
export function UfcQuietFiller() {
  return (
    <section className="mt-3">
      <div className="mb-1 flex items-center justify-between px-0.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Pound for pound</p>
        <Link to="/live/ufc/rankings" className="text-[10px] font-semibold uppercase text-primary">All rankings</Link>
      </div>
      <UfcRankingsView limit={5} />
    </section>
  );
}

// ------------------------------------------------------------------ fight center (game page)

function FormStrip({ id }: { id: string }) {
  const { data, isLoading } = useQuery(ufcFighterQuery(id));
  if (isLoading) return <div className="h-5 animate-pulse rounded bg-surface-2" />;
  const last = data?.history.slice(0, 5) ?? [];
  if (!last.length) return <p className="text-[10px] text-muted-foreground">No UFC history</p>;
  return <div className="flex gap-0.5">{last.map((h) => <ResultDot key={h.id} r={h.result} />)}</div>;
}

function useTape(ids: string[]) {
  const a = useQuery(ufcFighterQuery(ids[0] ?? ""));
  const b = useQuery(ufcFighterQuery(ids[1] ?? ""));
  return [a.data ?? null, b.data ?? null] as const;
}

export function UfcFightCenter({ gameId }: { gameId: string }) {
  const { data: fight, isLoading } = useQuery(ufcFightQuery(gameId));
  const ids = useMemo(() => fight?.fighters.map((f) => f.id) ?? [], [fight]);
  const [fa, fb] = useTape(ids);
  // Grade the fight for both fighters the moment it goes final.
  const gradedRef = useRef("");
  useEffect(() => {
    if (fight?.state !== "post" || ids.length !== 2 || gradedRef.current === fight.id) return;
    gradedRef.current = fight.id;
    gradeUfcFinalFn({ data: { gameId: fight.id, fighterIds: ids } }).catch(() => {});
  }, [fight?.state, fight?.id, ids]);
  const [statTab, setStatTab] = useState<"main" | "target" | "position">("main");
  if (isLoading && !fight) return <div className="mt-2 h-40 animate-pulse rounded-md bg-surface-2/50" />;
  if (!fight) return null;
  const [a, b] = fight.fighters;
  if (!a || !b) return null;
  const winner = fight.fighters.find((f) => f.winner);

  const tape: Array<[string, string, string]> = fa || fb
    ? ([
        ["Record", fa?.record ?? a.record, fb?.record ?? b.record],
        ["Streak", fa?.streak ?? "", fb?.streak ?? ""],
        ["Age", fa?.age ? String(fa.age) : "", fb?.age ? String(fb.age) : ""],
        ["Height", fa?.height ?? "", fb?.height ?? ""],
        ["Reach", fa?.reach ?? "", fb?.reach ?? ""],
        ["Stance", fa?.stance ?? "", fb?.stance ?? ""],
        ["KO wins", fa?.koRecord.split("-")[0] ?? "", fb?.koRecord.split("-")[0] ?? ""],
        ["Sub wins", fa?.subRecord.split("-")[0] ?? "", fb?.subRecord.split("-")[0] ?? ""],
        ["Country", fa?.country ?? a.country, fb?.country ?? b.country],
        ["Team", fa?.team ?? "", fb?.team ?? ""],
      ] as Array<[string, string, string]>).filter(([, x, y]) => x || y)
    : [];

  const side = (f: typeof a, p: UfcFighter | null, align: "left" | "right") => (
    <Link to="/live/ufc/fighter/$id" params={{ id: f.id }} className={`flex min-w-0 flex-1 flex-col items-center gap-1 text-center ${fight.state === "post" && !f.winner ? "opacity-60" : ""}`}>
      <FighterFace src={f.headshot} flag={f.flag} size={76} won={fight.state === "post" && f.winner} />
      <div className="flex items-center gap-1">{f.flag && <img loading="lazy" decoding="async" src={f.flag} alt="" className="h-2.5 w-3.5 rounded-[2px] object-cover" />}<RankChip tag={f.rank} /></div>
      <p className="w-full truncate font-display text-sm uppercase leading-tight">{f.name}</p>
      {p?.nickname && <p className="w-full truncate text-[10px] italic text-muted-foreground">"{p.nickname}"</p>}
      <div className={`flex items-center gap-1 ${align}`}><span className="text-[10px] tabular-nums text-muted-foreground">{f.record}</span><StreakChip streak={p?.streak ?? ""} /></div>
      <FormStrip id={f.id} />
    </Link>
  );

  return (
    <div className="mt-2 space-y-2">
      <section className="overflow-hidden rounded-md border border-border/70 bg-card/70 shadow-sm">
        <div className="flex items-center gap-1.5 border-b border-border/50 px-2.5 py-1.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">
          <span>{fight.weightClass}</span>
          {fight.title && <span className="flex items-center gap-0.5 text-primary"><Trophy className="h-2.5 w-2.5" />Title fight</span>}
          <span className="ml-auto truncate">{fight.segment}</span>
        </div>
        <div className="flex items-start gap-2 bg-gradient-to-b from-surface-2/70 to-transparent px-2 py-3">
          {side(a, fa, "left")}
          <div className="flex shrink-0 flex-col items-center gap-1 pt-6">
            <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-primary/40 bg-background font-display text-sm text-primary">VS</span>
          </div>
          {side(b, fb, "right")}
        </div>
        <div className="border-t border-border/50 px-2 py-2">
          <RoundTracker rounds={fight.rounds} current={fight.result?.round ?? fight.period} state={fight.state} />
        </div>
        {fight.state === "post" && (
          <div className="border-t border-primary/30 bg-primary/10 px-3 py-2 text-center">
            <p className="font-display text-base uppercase">{winner ? `${winner.name} wins` : "Result"}</p>
            {fight.result && (
              <p className="text-[11px] text-muted-foreground">
                {[fight.result.method, fight.result.detail, fight.result.round ? `R${fight.result.round}` : "", fight.result.time].filter(Boolean).join(" · ")}
              </p>
            )}
          </div>
        )}
      </section>

      {fight.state === "in" && <UfcLiveTracker fight={fight} />}

      {fight.stats.length > 0 && (
        <section className="rounded-md border border-border/70 bg-surface-2/40 px-2.5 py-2">
          <div className="mb-1.5 flex items-center gap-2">
            <h2 className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Fight stats</h2>
            {fight.state === "in" && <span className="text-[9px] text-muted-foreground">updates between rounds</span>}
            <div className="ml-auto flex rounded-full border border-border/60 p-0.5">
              {(["main", "target", "position"] as const).map((g) => (
                <button key={g} onClick={() => setStatTab(g)} className={`rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${statTab === g ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                  {g === "main" ? "Overview" : g === "target" ? "Target" : "Position"}
                </button>
              ))}
            </div>
          </div>
          <div className="mb-1 flex text-[9px] font-bold uppercase text-muted-foreground">
            <span className="w-16 truncate">{a.short || a.name.split(" ").slice(-1)[0]}</span>
            <span className="flex-1" />
            <span className="w-16 truncate text-right">{b.short || b.name.split(" ").slice(-1)[0]}</span>
          </div>
          <div className="space-y-1.5">
            {fight.stats.filter((s) => (s.group ?? "main") === statTab).map((s) => {
              const total = (s.raw[0] ?? 0) + (s.raw[1] ?? 0);
              const pct = total ? ((s.raw[0] ?? 0) / total) * 100 : 50;
              const lead = (s.raw[0] ?? 0) === (s.raw[1] ?? 0) ? -1 : (s.raw[0] ?? 0) > (s.raw[1] ?? 0) ? 0 : 1;
              return (
                <div key={s.label}>
                  <div className="flex items-center text-[11px] tabular-nums">
                    <span className={`w-16 ${lead === 0 ? "font-bold text-foreground" : "text-muted-foreground"}`}>{s.values[0]}</span>
                    <span className="flex-1 text-center text-[10px] uppercase text-muted-foreground">{s.label}</span>
                    <span className={`w-16 text-right ${lead === 1 ? "font-bold text-foreground" : "text-muted-foreground"}`}>{s.values[1]}</span>
                  </div>
                  <div className="mt-0.5 flex h-1.5 overflow-hidden rounded-full bg-background">
                    <span className="bg-primary transition-all" style={{ width: `${pct}%` }} />
                    <span className="flex-1 bg-muted-foreground/40" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {tape.length > 0 && (
        <section className="rounded-md border border-border/70 bg-surface-2/40">
          <h2 className="border-b border-border/50 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Tale of the tape</h2>
          <dl className="divide-y divide-border/40">
            {tape.map(([label, x, y]) => (
              <div key={label} className="grid min-h-8 grid-cols-[1fr_auto_1fr] items-center gap-2 px-2.5 text-[12px]">
                <dd className="truncate font-semibold">{x || "–"}</dd>
                <dt className="text-center text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</dt>
                <dd className="truncate text-right font-semibold">{y || "–"}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {fight.timeline.length > 0 && <RoundByRound timeline={fight.timeline} live={fight.state === "in"} />}

      {[fa, fb].some((f) => f?.history.length) && (
        <section className="grid grid-cols-2 gap-1.5">
          {[fa, fb].map((f, i) => f && f.history.length > 0 && (
            <div key={f.id ?? i} className="rounded-md border border-border/70 bg-surface-2/40 p-1.5">
              <p className="mb-1 truncate text-[10px] font-bold uppercase text-muted-foreground">{f.name.split(" ").slice(-1)[0]} · last {Math.min(5, f.history.length)}</p>
              <ul className="space-y-1">
                {f.history.slice(0, 5).map((h) => (
                  <li key={h.id} className="flex items-center gap-1">
                    <ResultDot r={h.result} />
                    <div className="min-w-0 leading-tight">
                      <p className="truncate text-[11px] font-semibold">{h.opponent}</p>
                      <p className="truncate text-[9px] text-muted-foreground">{[h.method, h.round ? `R${h.round}` : ""].filter(Boolean).join(" ")}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

// --------------------------------------------------------------- round by round

const KEY_EVENT = /^(takedown|knockdown|submission attempt|reversal|point deduction|sweep)$/i;
function RoundByRound({ timeline, live }: { timeline: UfcFight["timeline"]; live: boolean }) {
  const rounds = useMemo(() => {
    const map = new Map<number, { events: UfcFight["timeline"]; attempts: number; tds: number; subs: number; kds: number; rev: number; ended: string }>();
    for (const t of timeline) {
      if (t.round <= 0) continue;
      const r = map.get(t.round) ?? { events: [], attempts: 0, tds: 0, subs: 0, kds: 0, rev: 0, ended: "" };
      const type = t.type.trim();
      if (/^takedown attempt$/i.test(type)) r.attempts++;
      else if (/^takedown$/i.test(type)) { r.tds++; r.events.push(t); }
      else if (/submission/i.test(type)) { r.subs++; r.events.push(t); }
      else if (/knockdown/i.test(type)) { r.kds++; r.events.push(t); }
      else if (/reversal/i.test(type)) { r.rev++; r.events.push(t); }
      else if (/round end/i.test(type)) r.ended = t.clock;
      else if (KEY_EVENT.test(type)) r.events.push(t);
      map.set(t.round, r);
    }
    return [...map.entries()].sort((x, y) => y[0] - x[0]);
  }, [timeline]);
  const result = [...timeline].reverse().find((t) => /winner|result/i.test(t.type));
  const [open, setOpen] = useState<number | null>(null);
  if (!rounds.length) return null;
  return (
    <section className="rounded-md border border-border/70 bg-surface-2/40">
      <h2 className="flex items-center border-b border-border/50 px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        Round by round
        {live && <span className="ml-auto flex items-center gap-1 text-primary"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />Live</span>}
      </h2>
      {result && <p className="border-b border-border/40 px-2.5 py-1.5 text-[12px] font-semibold">{result.type.replace(/Kotko/i, "KO/TKO")}</p>}
      <ul className="divide-y divide-border/40">
        {rounds.map(([n, r], i) => {
          const chips = [
            r.kds ? `${r.kds} KD` : "",
            r.tds || r.attempts ? `${r.tds}/${r.tds + r.attempts} TD` : "",
            r.subs ? `${r.subs} sub att.` : "",
            r.rev ? `${r.rev} rev.` : "",
          ].filter(Boolean);
          const isOpen = open === n || (open === null && i === 0 && live);
          const current = live && i === 0 && !r.ended;
          return (
            <li key={n}>
              <button onClick={() => setOpen(isOpen ? -1 : n)} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left">
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold ${current ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>R{n}</span>
                <div className="flex min-w-0 flex-1 flex-wrap gap-1">
                  {chips.length ? chips.map((c) => (
                    <span key={c} className={`rounded-sm px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${/KD|sub/.test(c) ? "bg-primary/15 text-primary" : "bg-background text-foreground"}`}>{c}</span>
                  )) : <span className="text-[11px] text-muted-foreground">Stand-up round</span>}
                </div>
                <span className="shrink-0 text-[10px] tabular-nums text-muted-foreground">{current ? "In progress" : r.ended && r.ended !== "0:00" ? `Ended ${r.ended}` : ""}</span>
                {r.events.length > 0 && <ChevronRight className={`h-3 w-3 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-90" : ""}`} />}
              </button>
              {isOpen && r.events.length > 0 && (
                <ol className="space-y-0.5 pb-1.5 pl-11 pr-2.5">
                  {[...r.events].reverse().map((t) => (
                    <li key={t.id} className="flex text-[11px] text-muted-foreground">
                      <span className="w-10 tabular-nums">{t.clock}</span>
                      <span className={/knockdown|submission/i.test(t.type) ? "font-semibold text-foreground" : ""}>{t.type}</span>
                    </li>
                  ))}
                </ol>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

// ------------------------------------------------------------------ fighter page

export function UfcFighterProfile({ id }: { id: string }) {
  const { data: f, isLoading } = useQuery(ufcFighterQuery(id));
  if (isLoading) return <div className="h-64 animate-pulse rounded-md bg-surface-2/50" />;
  if (!f) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Fighter not found.</p>;
  const facts: Array<[string, string]> = ([
    ["Division", f.weightClass],
    ["Age", f.age ? String(f.age) : ""],
    ["Height", f.height],
    ["Reach", f.reach],
    ["Weight", f.weight],
    ["Stance", f.stance],
    ["Style", f.style],
    ["Team", f.team],
    ["KO/TKO", f.koRecord ? `${f.koRecord.split("-")[0]} wins` : ""],
    ["Submissions", f.subRecord ? `${f.subRecord.split("-")[0]} wins` : ""],
  ] as Array<[string, string]>).filter(([, v]) => v);
  return (
    <div className="space-y-2">
      <section className="flex items-center gap-3 rounded-md border border-border/70 bg-gradient-to-br from-primary/10 via-surface-2/60 to-transparent p-3">
        <FighterFace src={f.headshot} flag={f.flag} size={92} won={Boolean(f.rank?.champion)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1">
            {f.flag && <img loading="lazy" decoding="async" src={f.flag} alt="" className="h-3 w-4 rounded-[2px] object-cover" />}
            <RankChip tag={f.rank} />
            <StreakChip streak={f.streak} />
          </div>
          <h1 className="font-display text-xl uppercase leading-tight">{f.name}</h1>
          {f.nickname && <p className="text-[11px] italic text-muted-foreground">"{f.nickname}"</p>}
          <p className="mt-0.5 font-display text-lg tabular-nums">{f.record}</p>
          {f.rank?.division && <p className="text-[10px] text-muted-foreground">{f.rank.champion ? "Champion" : f.rank.rank ? `Ranked #${f.rank.rank}` : ""} · {f.rank.division}</p>}
        </div>
      </section>

      {f.next && (
        <section className="rounded-md border border-primary/40 bg-primary/5 p-2">
          <p className="text-[9px] font-bold uppercase tracking-wide text-primary">Next fight</p>
          <div className="mt-1 flex items-center gap-2">
            <FighterFace src={f.next.opponentHeadshot} size={36} />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold">vs {f.next.opponent}</p>
              <p className="truncate text-[10px] text-muted-foreground">{[f.next.event, f.next.date ? new Date(f.next.date).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : ""].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
        </section>
      )}

      {facts.length > 0 && (
        <dl className="grid grid-cols-2 overflow-hidden rounded-md border border-border/70">
          {facts.map(([k, v]) => (
            <div key={k} className="border-b border-border/50 px-2 py-1.5 odd:border-r">
              <dt className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{k}</dt>
              <dd className="truncate text-[13px]">{v}</dd>
            </div>
          ))}
        </dl>
      )}

      <section>
        <h2 className="mb-1 px-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Moments</h2>
        <CareerMoments sport="ufc" athleteId={f.id} />
      </section>

      <section>
        <h2 className="mb-1 px-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Recent fights</h2>
        {f.history.length === 0 ? (
          <p className="rounded-md border border-border bg-surface-2 p-3 text-sm text-muted-foreground">No UFC fights on record.</p>
        ) : (
          <ol className="divide-y divide-border/50 overflow-hidden rounded-md border border-border/70 bg-surface-2/40">
            {f.history.map((h) => (
              <li key={h.id}>
                <Link to="/live/ufc/fighter/$id" params={{ id: h.opponentId }} className="flex min-h-14 items-center gap-2 px-2 py-1.5 active:bg-surface-2">
                  <ResultDot r={h.result} />
                  <FighterFace src={h.opponentHeadshot} size={36} />
                  <div className="min-w-0 flex-1 leading-tight">
                    <p className="truncate text-[13px] font-semibold">{h.opponent || "Opponent"}</p>
                    <p className="truncate text-[10px] text-muted-foreground">{[h.event, h.weightClass].filter(Boolean).join(" · ")}</p>
                  </div>
                  <div className="shrink-0 text-right leading-tight">
                    <p className="text-[11px] font-semibold">{h.method || "–"}</p>
                    <p className="text-[9px] text-muted-foreground">{[h.round ? `R${h.round}` : "", h.time, h.date ? new Date(h.date).getFullYear() : ""].filter(Boolean).join(" · ")}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/** A fighter's full profile as a fight-page tab ("away" = first listed fighter). */
export function UfcFighterTab({ gameId, side }: { gameId: string; side: "away" | "home" }) {
  const { data, isLoading } = useQuery(ufcFightQuery(gameId));
  const id = data?.fighters[side === "away" ? 0 : 1]?.id ?? "";
  if (isLoading && !data) return <div className="h-64 animate-pulse rounded-md bg-surface-2/50" />;
  if (!id) return <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">Fighter details aren't available yet.</p>;
  return <UfcFighterProfile id={id} />;
}
