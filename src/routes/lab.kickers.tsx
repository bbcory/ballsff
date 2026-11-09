import { useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Chip, Empty, Loading, RankNum, ToolPage } from "@/components/lab/lab-ui";
import { kickerStreams, type KickCell, type KickRow } from "@/lib/kicker-streams";
import { playoffLabel, type LabPlayer } from "@/lib/lab";

export const Route = createFileRoute("/lab/kickers")({
  head: () => ({ meta: [
    { title: "Kicker Streams — Week-by-week kicker rankings | BB Sports" },
    { name: "description", content: "Kickers ranked this week, the weeks ahead and the fantasy playoffs from team scoring chances, field-goal range trips, domes, weather and matchup." },
    { property: "og:title", content: "Kicker Streams — BB Sports" },
    { property: "og:description", content: "Kicker streams built from scoring chances, stalled drives, domes and weather — not just a projection." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: KickersPage,
});

const LAST_WEEK = 17; // fantasy championship week
type Sort = 1 | 3 | 5 | "next" | "playoffs";

function KickersPage() {
  const { pool, poolLoading, rostered, roster, league } = useLab();
  const intel = useLabIntel();
  const [sort, setSort] = useState<Sort>(1);
  const [freeOnly, setFreeOnly] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const fromWeek = pool?.week ?? 1;
  const weeks = Math.max(1, LAST_WEEK - fromWeek + 1);
  const counted = useMemo(() => {
    if (sort === "playoffs") return (pool?.playoffWeeks ?? [15, 16, 17]).filter((w) => w >= fromWeek);
    if (sort === "next") return [fromWeek + 1];
    return Array.from({ length: sort }, (_, i) => fromWeek + i);
  }, [sort, fromWeek, pool?.playoffWeeks]);
  const rows = useMemo(() => {
    if (!pool) return [];
    return kickerStreams(pool.players, intel.data ?? null, fromWeek, weeks, { windowWeeks: counted, ...(pool.kick ? { rules: pool.kick } : {}) });
  }, [pool, intel.data, fromWeek, weeks, counted]);

  if (poolLoading || !pool || intel.isLoading) return <Loading />;
  const mine = new Set(roster.filter((p) => p.pos === "K").map((p) => p.id));
  const hasLeague = !!league && league.provider !== "manual";
  const shown = rows
    .filter((r) => !freeOnly || !rostered.has(r.player.id))
    .sort((a, b) => b.window - a.window || a.team.localeCompare(b.team));
  const hasDrives = !!intel.data?.kicking;
  const bands = weekBands(rows);
  const label = sort === 1 ? `Wk ${fromWeek}` : sort === "next" ? `Wk ${fromWeek + 1}` : sort === "playoffs" ? playoffLabel(pool?.playoffWeeks, true) : `next ${sort}`;

  return (
    <ToolPage
      title="Kicker streams"
      blurb={sort === "playoffs"
        ? `${playoffLabel(pool?.playoffWeeks)} kicker points added up, from each game's scoring chances, venue and that stadium's usual December weather.`
        : "Every kicker ranked from the game he's in, not his projection alone: how many scoring chances his team should get, whether its drives stall in field-goal range, dome or outdoors, cold and wind, and a little for the kicker himself."}
      chips={<>
        <Chip active={sort === 1} onClick={() => setSort(1)}>This week</Chip>
        <Chip active={sort === "next"} onClick={() => setSort("next")}>Next week</Chip>
        <Chip active={sort === 3} onClick={() => setSort(3)}>Next 3</Chip>
        <Chip active={sort === 5} onClick={() => setSort(5)}>Next 5</Chip>
        <Chip active={sort === "playoffs"} onClick={() => setSort("playoffs")}>Playoffs</Chip>
        {hasLeague && <><span className="mx-1 w-px shrink-0 bg-border" /><Chip active={freeOnly} onClick={() => setFreeOnly((v) => !v)}>Available</Chip></>}
      </>}
    >
      {!shown.length ? <Empty>{freeOnly ? "No free-agent kickers found in your league." : "Kicker numbers show once the week's schedule is in."}</Empty> : (
        <>
          <Card className="mb-3 !p-3">
            <h2 className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">How to read this</h2>
            <ul className="space-y-1 text-[12px] leading-snug text-muted-foreground">
              <li><b className="text-foreground">Big number</b> — expected kicker points for {sort === 1 ? `Week ${fromWeek}` : sort === "next" ? `Week ${fromWeek + 1}` : sort === "playoffs" ? `${playoffLabel(pool?.playoffWeeks).toLowerCase()} combined` : `the next ${sort} weeks combined`}, in your selected scoring. The list is sorted by it.</li>
              <li><b className="text-foreground">Each box</b> — one week: opponent (@ = away), expected points, and the venue — <b className="text-foreground">Dome</b>, or outdoors with the forecast (this week) or that stadium's usual weather for the time of year (later weeks).</li>
              <li><b className="text-foreground">Tap a kicker</b> to see what moved his number and how often his offense reaches field-goal range, scores touchdowns there, or stalls into kicks.</li>
              <li><b className="text-foreground">Proj</b> — this week's official projection, for comparison. It's the number your matchups use.</li>
            </ul>
            <div className="mt-2 flex flex-wrap items-center gap-1 text-[10px]"><span className="rounded bg-success/25 px-1.5 py-0.5 font-bold text-success">Top 8 that week</span><span className="rounded bg-surface-2 px-1.5 py-0.5">Middle</span><span className="rounded bg-destructive/20 px-1.5 py-0.5 font-bold text-destructive">Bottom 8</span></div>
            <p className="mt-2 text-[11px] leading-snug text-muted-foreground">Kickers are the most random spot in fantasy. On five-plus seasons of replays this board picks the week's top 12 a bit better than season scoring does, but a gap under a point is a coin flip.</p>
            {!hasDrives && <p className="mt-2 text-[11px] leading-snug text-warning">Drive data (range trips and stalls) arrives with the next weekly play-by-play import. Until then, later weeks use league-average scoring chances plus venue and weather.</p>}
          </Card>
          <Card className="!p-2"><div className="divide-y divide-border">{shown.map((r, i) => (
            <KickerRow key={r.team} row={r} rank={i + 1} counted={counted} label={label} bands={bands}
              mine={mine.has(r.player.id)} free={hasLeague && !rostered.has(r.player.id)}
              open={open === r.team} onToggle={() => setOpen(open === r.team ? null : r.team)} />
          ))}</div></Card>
          <p className="mt-2 text-[10px] text-muted-foreground">This week uses posted betting lines and the stadium forecast. Later weeks estimate each team's scoring from its drives and its opponent's defense, and use typical weather; they shift as games are played.</p>
          <Link to="/lab/playoffs" className="mt-3 block text-xs font-semibold text-lab">Open weekly playoff stream plan →</Link>
        </>
      )}
    </ToolPage>
  );
}

function venueTag(c: KickCell) {
  const v = c.venue;
  if (!v) return null;
  if (v.indoor) return "Dome";
  const bits: string[] = [];
  if (v.tempF !== null) bits.push(`${Math.round(v.tempF)}°`);
  if (v.windMph !== null && v.windMph >= 12) bits.push(`${Math.round(v.windMph)}mph`);
  return bits.join(" ") || "Outdoors";
}

type Bands = Map<number, { top: number; bottom: number }>;

/** Per week: the 8th-best and 8th-worst kicker spots, so colors work in any scoring. */
function weekBands(rows: KickRow<LabPlayer>[]): Bands {
  const by = new Map<number, number[]>();
  for (const r of rows) for (const c of r.cells) if (c.points !== null) (by.get(c.week) ?? by.set(c.week, []).get(c.week)!).push(c.points);
  const out: Bands = new Map();
  for (const [w, xs] of by) {
    const s = [...xs].sort((a, b) => b - a);
    if (s.length >= 16) out.set(w, { top: s[7]!, bottom: s[s.length - 8]! });
  }
  return out;
}

function cellTone(c: KickCell, bands: Bands) {
  if (c.points === null) return "bg-surface-2/40 text-muted-foreground";
  const b = bands.get(c.week);
  if (b && c.points >= b.top) return "bg-success/25 text-success";
  if (b && c.points <= b.bottom) return "bg-destructive/20 text-destructive";
  return "bg-surface-2 text-muted-foreground";
}

const signed = (n: number) => `${n > 0 ? "+" : ""}${n.toFixed(1)}`;
const pct = (n: number) => `${Math.round(n * 100)}%`;

function KickerRow({ row: r, rank, counted, label, mine, free, open, onToggle, bands }: {
  row: KickRow<LabPlayer>; rank: number; counted: number[]; label: string; mine: boolean; free: boolean; open: boolean; onToggle: () => void; bands: Bands;
}) {
  const focus = r.cells.find((c) => counted.includes(c.week) && c.parts) ?? r.cells.find((c) => counted.includes(c.week)) ?? r.cells[0];
  return (
    <div className={`py-2 ${mine ? "-mx-2 bg-primary/10 px-2" : ""}`}>
      <button type="button" onClick={onToggle} className="flex w-full items-center gap-2 text-left">
        <RankNum n={rank} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{r.player.name}</span>
          <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
            <span className="font-display text-[11px] text-foreground">{r.team}</span>
            {mine && <span className="font-bold uppercase text-primary">Yours</span>}
            {free && <span className="rounded-full bg-success/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-success">Free</span>}
            {r.player.games > 0 && <span>{r.player.ppg} ppg</span>}
            {r.player.week > 0 && <span>· Proj {r.player.week}</span>}
          </span>
        </span>
        <span className="ml-auto text-right leading-none">
          <span className="font-display text-base tabular-nums">{r.window.toFixed(1)}</span>
          <span className="block text-[9px] text-muted-foreground">{label}</span>
        </span>
      </button>
      <div className="mt-1.5 flex gap-1 overflow-x-auto pl-7">{r.cells.map((c) => (
        <span key={c.week} className={`flex w-14 shrink-0 flex-col items-center rounded-md py-1 leading-none ${c.opp ? cellTone(c, bands) : "bg-surface-2/40 text-muted-foreground"} ${counted.includes(c.week) ? "ring-1 ring-primary/50" : ""}`}>
          <span className="text-[8px] opacity-70">W{c.week}</span>
          <span className="mt-0.5 text-[11px] font-bold">{c.opp ? `${c.home ? "" : "@"}${c.opp}` : "BYE"}</span>
          <span className="mt-0.5 text-[10px] font-semibold tabular-nums text-foreground">{c.opp ? c.points ?? (c.notes[0] ?? "—") : "—"}</span>
          {c.opp && <span className="mt-0.5 text-[8px]">{venueTag(c)}</span>}
        </span>
      ))}</div>
      {open && (
        <div className="ml-7 mt-2 space-y-2 rounded-md bg-surface-2/60 p-2 text-[11px] leading-snug">
          {focus?.parts && focus.opp ? (
            <div>
              <div className="mb-1 font-bold text-foreground">Week {focus.week} {focus.home ? "vs" : "@"} {focus.opp}: {focus.points} pts</div>
              <ul className="space-y-0.5 text-muted-foreground">
                <li>Scoring chances: team total {focus.implied}{focus.impliedSource === "line" ? " (betting line)" : focus.impliedSource === "estimate" ? " (estimated from drives)" : " (league average)"} → <b className="text-foreground">{signed(focus.parts.scoring)}</b></li>
                {focus.chances && <li>Expected: {focus.chances.rangeTrips} trips into range, {focus.chances.tds} TDs, {focus.chances.fgas} field-goal tries</li>}
                <li>Venue: {focus.venue?.indoor ? "dome" : "outdoors"}{focus.venue?.altitude ? ", altitude" : ""} → <b className="text-foreground">{signed(focus.parts.venue)}</b></li>
                {!focus.venue?.indoor && <li>Weather{focus.venue?.source === "typical" ? " (usual for that week)" : focus.venue?.source === "forecast" ? " (forecast)" : ""}: {focus.venue?.tempF !== null && focus.venue?.tempF !== undefined ? `${Math.round(focus.venue.tempF)}°F` : "—"}{focus.venue?.windMph !== null && focus.venue?.windMph !== undefined ? `, ${Math.round(focus.venue.windMph)} mph wind` : ""} → <b className="text-foreground">{signed(focus.parts.weather)}</b></li>}
                <li>Kicker: {r.player.games ? `${r.player.ppg} ppg over ${r.player.games} games` : "no games yet"} → <b className="text-foreground">{signed(focus.parts.kicker)}</b></li>
              </ul>
              {focus.notes.length > 0 && <div className="mt-1 flex flex-wrap gap-1">{focus.notes.map((n) => <span key={n} className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-semibold text-foreground">{n}</span>)}</div>}
            </div>
          ) : <div className="text-muted-foreground">{focus?.opp ? focus.notes[0] ?? "No number this week." : "Bye week."}</div>}
          {r.profile && r.profile.games > 0 && (
            <div>
              <div className="mb-1 font-bold text-foreground">{r.team} offense in field-goal range ({r.profile.games} games)</div>
              <ul className="space-y-0.5 text-muted-foreground">
                <li>Reaches the opponent's 35 about <b className="text-foreground">{r.profile.rangePerGame}</b> times a game</li>
                <li>Those drives: <b className="text-foreground">{pct(r.profile.tdRate)}</b> touchdown · <b className="text-foreground">{pct(r.profile.fgRate)}</b> stall into a kick · <b className="text-foreground">{pct(r.profile.emptyRate)}</b> come up empty</li>
                <li>Field goals this season: {r.profile.fgm}/{r.profile.fga}</li>
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
