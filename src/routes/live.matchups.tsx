import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { getBBCurves } from "@/lib/bb-score.functions";
import { ArrowDown, ArrowUp, Info, Search, X } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { hasBBScore, setBBCurves } from "@/lib/bb-score";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { PlayerPortrait } from "@/components/live/player-portrait";
import { SPORTS, isSportKey, type SportKey } from "@/lib/sports-config";
import { searchScores, type SearchHit } from "@/lib/scores-search.functions";
import { playerHistoryQuery } from "@/lib/player-history.functions";
import {
  LOWER_BETTER,
  appeared,
  avgBBScore,
  averages,
  filterGames,
  headToHead,
  keyStats,
  clearLabel,
  opponentRanks,
  opponents,
  ordinal,
  record,
  type GameType,
  type HistoryGame,
  type PlayerHistory,
  type StatAverage,
} from "@/lib/player-history";

type Mode = "team" | "player";
type Search = {
  sport: SportKey;
  mode: Mode;
  p?: string | undefined;
  vs?: string | undefined;
  p2?: string | undefined;
  from?: number | undefined;
  to?: number | undefined;
  type: GameType;
};

const str = (v: unknown, n = 24) => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, n) || undefined : undefined);
const year = (v: unknown) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 1950 && n < 2100 ? n : undefined;
};

export const Route = createFileRoute("/live/matchups")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    sport: isSportKey(s["sport"]) && s["sport"] !== "ufc" ? (s["sport"] as SportKey) : "nba",
    mode: s["mode"] === "player" ? "player" : "team",
    p: str(s["p"]),
    vs: str(s["vs"]),
    p2: str(s["p2"]),
    from: year(s["from"]),
    to: year(s["to"]),
    type: s["type"] === "reg" || s["type"] === "post" ? (s["type"] as GameType) : "all",
  }),
  head: () => ({
    meta: [
      { title: `Player Matchups | ${APP_NAME}` },
      { name: "description", content: "How any player has done against any team, or head to head against another player — by season, last five, career or any custom span." },
      { property: "og:title", content: `Player Matchups | ${APP_NAME}` },
      { property: "og:description", content: "Player vs team and player vs player history for every sport, with custom season ranges." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MatchupsPage,
});

function MatchupsPage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/live/matchups" });
  const set = (patch: Partial<Search>) => void navigate({ search: (s: Search) => ({ ...s, ...patch }), replace: true });
  const { sport, mode } = search;

  // BB Scores here are worked out on the device: load the calibrated v2 curves so they match stored grades.
  const curves = useQuery({ queryKey: ["bb-curves"], queryFn: () => getBBCurves(), staleTime: 600_000 });
  if (curves.data) setBBCurves(curves.data.curves);
  const a = useQuery(playerHistoryQuery(sport, search.p));
  const b = useQuery({ ...playerHistoryQuery(sport, search.p2), enabled: mode === "player" && Boolean(search.p2) });
  const ha = a.data?.history ?? null;
  const hb = b.data?.history ?? null;

  const seasons = useMemo(() => {
    const all = new Map<number, string>();
    for (const h of [ha, mode === "player" ? hb : null]) for (const s of h?.seasons ?? []) all.set(s.year, s.label);
    return [...all.entries()].sort((x, y) => x[0] - y[0]).map(([y, label]) => ({ year: y, label }));
  }, [ha, hb, mode]);

  return (
    <LiveShell title="Matchups" subtitle={mode === "team" ? "Player vs team" : "Player vs player"} back backSearch={{ sport }}>
      <div className="flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {SPORTS.filter((s) => s.key !== "ufc").map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => { set({ sport: s.key, p: undefined, p2: undefined, vs: undefined, from: undefined, to: undefined }); window.scrollTo({ top: 0 }); }}
            className={`h-7 shrink-0 rounded-md px-2.5 text-[10px] font-semibold uppercase ${s.key === sport ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      <Segmented
        value={mode}
        options={[
          { value: "team", label: "Vs team" },
          { value: "player", label: "Head to head" },
        ]}
        onChange={(m) => set({ mode: m as Mode })}
      />

      <div className={`mt-3 grid gap-2 ${mode === "player" ? "grid-cols-2" : "grid-cols-1"}`}>
        <PlayerSlot key={`a-${sport}`} sport={sport} history={ha} loading={a.isLoading && Boolean(search.p)} id={search.p} onPick={(id) => set({ p: id, vs: undefined, from: undefined, to: undefined })} onClear={() => set({ p: undefined, vs: undefined, from: undefined, to: undefined })} />
        {mode === "player" && (
          <PlayerSlot key={`b-${sport}`} sport={sport} history={hb} loading={b.isLoading && Boolean(search.p2)} id={search.p2} onPick={(id) => set({ p2: id, from: undefined, to: undefined })} onClear={() => set({ p2: undefined })} />
        )}
      </div>

      {seasons.length > 0 && (
        <RangeBar key={`${sport}-${search.p}-${search.p2}`} seasons={seasons} from={search.from} to={search.to} type={search.type} onChange={(r) => set(r)} />
      )}

      {mode === "team" && ha && ha.playerId === search.p && <VsTeam key={`${sport}-${search.p}`} sport={sport} h={ha} search={search} onTeam={(vs) => set({ vs })} />}
      {mode === "player" && ha && hb && <HeadToHead key={`${sport}-${search.p}-${search.p2}`} sport={sport} a={ha} b={hb} search={search} />}
      {mode === "player" && ha && !search.p2 && <Hint>Pick a second player to see every game they've played against each other.</Hint>}
      {!search.p && <Hint>Search for a player to see how he's done against every opponent.</Hint>}
    </LiveShell>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="mt-4 rounded-xl border border-dashed border-border bg-surface-2/50 p-4 text-center text-[12px] text-muted-foreground">{children}</p>;
}

function Segmented({ value, options, onChange, small }: { value: string; options: Array<{ value: string; label: string }>; onChange: (v: string) => void; small?: boolean }) {
  return (
    <div className="mt-2 flex rounded-lg border border-border bg-surface-2/50 p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-md font-semibold uppercase tracking-wide transition-colors ${small ? "h-6 text-[9px]" : "h-8 text-[10px]"} ${value === o.value ? "bg-primary/15 text-primary" : "text-muted-foreground"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Player picker

function PlayerSlot({ sport, id, history, loading, onPick, onClear }: { sport: SportKey; id?: string | undefined; history: PlayerHistory | null; loading: boolean; onPick: (id: string) => void; onClear: () => void }) {
  if (!id) return <PlayerPicker sport={sport} onPick={onPick} />;
  return (
    <div className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 p-2">
      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-surface-1">
        <PlayerPortrait sport={sport} id={id} headshot={history?.headshot} name={history?.name ?? ""} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-bold">{history?.name || (loading ? "Loading career…" : "Player")}</p>
        <p className="truncate text-[10px] text-muted-foreground">
          {loading ? "Pulling every game log" : history ? `${[history.position, history.team].filter(Boolean).join(" · ")} · ${history.games.length} games` : "No game history found"}
        </p>
      </div>
      <button type="button" onClick={onClear} aria-label="Change player" className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground active:bg-surface-1">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function PlayerPicker({ sport, onPick }: { sport: SportKey; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [deb, setDeb] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDeb(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);
  const { data, isFetching } = useQuery({
    queryKey: ["matchup-search", deb],
    queryFn: () => searchScores({ data: { q: deb } }),
    enabled: deb.length >= 2,
    staleTime: 5 * 60_000,
  });
  const hits = (data?.hits ?? []).filter((h: SearchHit) => h.kind === "player" && h.sport === sport).slice(0, 6);
  return (
    <div className="rounded-xl border border-dashed border-border bg-surface-1 p-2">
      <div className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2">
        <Search className="h-3.5 w-3.5 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search player" className="h-8 w-full bg-transparent text-[12px] outline-none" />
      </div>
      {hits.length > 0 && (
        <div className="mt-1 space-y-0.5">
          {hits.map((h) => (
            <button key={h.id} type="button" onClick={() => onPick(h.id)} className="flex w-full items-center gap-2 rounded-md px-1 py-1 text-left active:bg-surface-2">
              {h.image ? <img src={h.image} alt="" className="h-7 w-7 rounded-full bg-surface-2 object-cover" /> : <div className="h-7 w-7 rounded-full bg-surface-2" />}
              <span className="min-w-0">
                <span className="block truncate text-[12px] font-semibold">{h.name}</span>
                <span className="block truncate text-[10px] text-muted-foreground">{h.subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {deb.length >= 2 && !isFetching && hits.length === 0 && <p className="px-1 pt-1 text-[10px] text-muted-foreground">No players found.</p>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Time range

type Preset = "season" | "last5" | "career" | "custom";

function RangeBar({ seasons, from, to, type, onChange }: { seasons: Array<{ year: number; label: string }>; from?: number | undefined; to?: number | undefined; type: GameType; onChange: (r: Partial<Search>) => void }) {
  const first = seasons[0]!.year;
  const last = seasons[seasons.length - 1]!.year;
  const preset: Preset =
    from === undefined && to === undefined ? "career" : from === last && to === last ? "season" : from === last - 4 && to === last ? "last5" : "custom";
  const [custom, setCustom] = useState(preset === "custom");
  const shown = custom ? "custom" : preset;
  const pick = (p: Preset) => {
    setCustom(p === "custom");
    if (p === "career") onChange({ from: undefined, to: undefined });
    if (p === "season") onChange({ from: last, to: last });
    if (p === "last5") onChange({ from: last - 4, to: last });
    if (p === "custom") onChange({ from: from ?? first, to: to ?? last });
  };
  const label = (y: number) => seasons.find((s) => s.year === y)?.label ?? String(y);
  return (
    <div className="mt-3 rounded-xl border border-border bg-surface-2/60 p-2">
      <div className="grid grid-cols-4 gap-1">
        {(
          [
            ["season", "Season"],
            ["last5", "Last 5"],
            ["career", "Career"],
            ["custom", "Custom"],
          ] as const
        ).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => pick(k)}
            className={`h-8 rounded-lg text-[11px] font-bold ${shown === k ? "bg-primary text-primary-foreground" : "bg-surface-1 text-muted-foreground"}`}
          >
            {l}
          </button>
        ))}
      </div>
      {shown === "custom" && (
        <div className="mt-2 flex items-center gap-2">
          <YearSelect value={from ?? first} seasons={seasons} onChange={(y) => onChange({ from: y, to: Math.max(y, to ?? last) })} />
          <span className="text-[11px] text-muted-foreground">to</span>
          <YearSelect value={to ?? last} seasons={seasons} onChange={(y) => onChange({ to: y, from: Math.min(y, from ?? first) })} />
        </div>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-[10px] text-muted-foreground">
          {from === undefined && to === undefined ? `${label(first)} – ${label(last)}` : from === to ? label(from!) : `${label(from ?? first)} – ${label(to ?? last)}`}
        </p>
        <div className="w-44">
          <Segmented
            small
            value={type}
            options={[
              { value: "all", label: "All" },
              { value: "reg", label: "Regular" },
              { value: "post", label: "Playoffs" },
            ]}
            onChange={(t) => onChange({ type: t as GameType })}
          />
        </div>
      </div>
    </div>
  );
}

function YearSelect({ value, seasons, onChange }: { value: number; seasons: Array<{ year: number; label: string }>; onChange: (y: number) => void }) {
  return (
    <select value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-8 flex-1 rounded-lg border border-border bg-surface-1 px-2 text-[12px] font-semibold outline-none focus:border-primary">
      {seasons.map((s) => (
        <option key={s.year} value={s.year}>
          {s.label}
        </option>
      ))}
    </select>
  );
}

// ---------------------------------------------------------------------------
// Vs team

function VsTeam({ sport, h, search, onTeam }: { sport: SportKey; h: PlayerHistory; search: Search; onTeam: (id: string | undefined) => void }) {
  const inRange = useMemo(() => filterGames(h.games, { from: search.from, to: search.to, type: search.type }).filter(appeared), [h, search.from, search.to, search.type]);
  const overall = useMemo(() => averages(h, inRange), [h, inRange]);
  const primary = keyStats(sport, overall, 1, h.position)[0];
  const bbOk = hasBBScore(sport);
  const [sortBy, setSortBy] = useState<"bb" | "stat">("bb");
  useEffect(() => setSortBy("bb"), [sport, h.playerId]);
  const useBB = bbOk && sortBy === "bb";
  const baseBB = useMemo(() => (bbOk ? avgBBScore(sport, inRange, h.position) : null), [bbOk, sport, inRange, h.position]);
  const opps = useMemo(() => {
    return opponents(inRange)
      .map((o) => {
        const games = inRange.filter((g) => g.oppId === o.id);
        if (useBB) {
          const v = avgBBScore(sport, games, h.position);
          return { ...o, avg: v, avgText: v === null ? "–" : v.toFixed(0) };
        }
        const avg = primary ? averages(h, games).find((x) => x.name === primary.name) : undefined;
        return { ...o, avg: avg?.value ?? null, avgText: avg?.display ?? "–" };
      })
      .sort((x, y) => (y.avg ?? -1) - (x.avg ?? -1));
  }, [inRange, h, primary, useBB, sport]);
  const baseline = useBB ? baseBB : (primary?.value ?? null);

  const selected = search.vs ? opps.find((o) => o.id === search.vs) : undefined;
  const games = selected ? inRange.filter((g) => g.oppId === selected.id) : [];

  if (!inRange.length) return <Hint>No games in this range.</Hint>;

  return (
    <div className="mt-3 space-y-3">
      {selected ? (
        <>
          <SummaryCard sport={sport} h={h} games={games} allGames={inRange} oppId={selected.id} overall={overall} oppName={selected.name} oppLogo={selected.logo} onClear={() => onTeam(undefined)} />
          <AllStats h={h} games={games} />
          <GameList sport={sport} h={h} games={games} />
        </>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-surface-2/60">
          <div className="flex items-center justify-between border-b border-border px-3 py-2">
            <p className="text-[11px] font-bold uppercase tracking-wide">Every opponent</p>
            <div className="flex items-center gap-1.5">
              {bbOk && primary ? (
                <div className="flex rounded-md bg-surface-1 p-0.5">
                  {(["bb", "stat"] as const).map((k) => (
                    <button key={k} type="button" onClick={() => setSortBy(k)} className={`h-5 rounded px-1.5 text-[9px] font-bold uppercase ${sortBy === k ? "bg-primary/15 text-primary" : "text-muted-foreground"}`}>
                      {k === "bb" ? "BB Score" : primary.label}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-[10px] text-muted-foreground">{primary ? `${primary.label} per game` : "Games"}</p>
              )}
              {bbOk && (
                <Popover>
                  <PopoverTrigger aria-label="What is BB Score?" className="text-muted-foreground"><Info className="h-3.5 w-3.5" /></PopoverTrigger>
                  <PopoverContent className="w-60 p-3 text-[11px] leading-snug">
                    <p className="font-bold">BB Score</p>
                    <p className="mt-1 text-muted-foreground">Our 0–100 grade for a whole game, built from his full stat line and how efficient he was, with a small nudge for winning. 50 is a solid starter game, 80+ is a big night. The list shows his average against each team.</p>
                  </PopoverContent>
                </Popover>
              )}
            </div>
          </div>
          <ul>
            {opps.map((o, i) => {
              const diff = baseline !== null && o.avg !== null ? o.avg - baseline : 0;
              return (
                <li key={o.id}>
                  <button type="button" onClick={() => onTeam(o.id)} className="flex w-full items-center gap-2.5 border-b border-border/50 px-3 py-2 text-left last:border-0 active:bg-surface-1">
                    <span className="w-4 text-[10px] tabular-nums text-muted-foreground">{i + 1}</span>
                    {o.logo ? <img src={o.logo} alt="" className="h-6 w-6 object-contain" /> : <span className="h-6 w-6" />}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12px] font-semibold">{o.name}</span>
                      <span className="block text-[10px] text-muted-foreground">{o.games} {o.games === 1 ? "game" : "games"}</span>
                    </span>
                    <span className="text-right">
                      <span className="block text-[14px] font-extrabold tabular-nums">{o.avgText}</span>
                      {Math.abs(diff) >= 0.1 && (
                        <span className={`block text-[10px] font-semibold tabular-nums ${diff > 0 ? "text-success" : "text-destructive"}`}>
                          {diff > 0 ? "+" : ""}
                          {diff.toFixed(1)}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ sport, h, games, allGames, oppId, overall, oppName, oppLogo, onClear }: { sport: SportKey; h: PlayerHistory; games: HistoryGame[]; allGames: HistoryGame[]; oppId: string; overall: StatAverage[]; oppName: string; oppLogo: string; onClear: () => void }) {
  const avgs = averages(h, games);
  const keys = keyStats(sport, avgs, 4, h.position);
  const rec = record(games);
  const base = new Map(overall.map((o) => [o.name, o.value]));
  const ranks = opponentRanks(h, allGames, oppId, keys.map((k) => k.name));
  const primary = keys[0];
  const totalOpps = new Set(allGames.map((g) => g.oppId).filter(Boolean)).size;
  const decided = rec.w + rec.l + rec.t;
  const winPct = decided ? Math.round((rec.w / decided) * 100) : null;
  const best = primary
    ? [...games].sort((a, b) => (Number(String(b.stats[primary.name] ?? "").split("-")[0]) || 0) - (Number(String(a.stats[primary.name] ?? "").split("-")[0]) || 0))[0]
    : undefined;
  const last = games[0];
  const split = (home: boolean) => {
    const gs = games.filter((g) => g.home === home);
    const v = primary ? averages(h, gs).find((a) => a.name === primary.name)?.display : undefined;
    return gs.length ? `${v ?? "–"} (${gs.length})` : "–";
  };
  const post = games.filter((g) => g.post).length;
  const facts: Array<[string, string]> = [
    ["Win %", winPct === null ? "–" : `${winPct}%`],
    ...(primary && best ? ([[`Best ${primary.label}`, `${best.stats[primary.name] ?? "–"} · ${fmtDate(best.date)}`]] as Array<[string, string]>) : []),
    ...(last ? ([["Last meeting", `${last.result} ${last.score} · ${fmtDate(last.date)}`]] as Array<[string, string]>) : []),
    ...(primary ? ([[`Home / Away ${primary.label}`, `${split(true)} · ${split(false)}`]] as Array<[string, string]>) : []),
    ...(post ? ([["Playoff games", String(post)]] as Array<[string, string]>) : []),
  ];
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-primary/15 via-surface-2 to-surface-2 shadow-sm">
      <div className="flex items-center gap-3 p-3">
        <div className="h-12 w-12 shrink-0 overflow-hidden rounded-full bg-surface-1 ring-2 ring-primary/30">
          <PlayerPortrait sport={sport} id={h.playerId} headshot={h.headshot} name={h.name} />
        </div>
        <span className="text-[10px] font-black uppercase text-muted-foreground">vs</span>
        {oppLogo ? <img src={oppLogo} alt="" className="h-11 w-11 object-contain" /> : null}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-extrabold">{oppName}</p>
          <p className="text-[11px] text-muted-foreground">
            {games.length} {games.length === 1 ? "game" : "games"} · {rec.text}
          </p>
        </div>
        <button type="button" onClick={onClear} className="rounded-full border border-border px-2.5 py-1 text-[10px] font-semibold text-muted-foreground">
          All teams
        </button>
      </div>
      {primary && ranks[primary.name] && (
        <div className="mx-3 mb-2.5 flex items-center justify-between rounded-lg bg-primary/10 px-2.5 py-1.5">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{primary.label} vs this team</span>
          <span className="text-[12px] font-extrabold text-primary">
            {ordinal(ranks[primary.name]!.rank)} best <span className="font-semibold text-muted-foreground">of {totalOpps} teams</span>
          </span>
        </div>
      )}
      <div className="grid grid-cols-4 border-t border-border/60">
        {keys.map((k) => {
          const b = base.get(k.name);
          const diff = k.value !== null && b !== null && b !== undefined ? k.value - b : 0;
          const good = LOWER_BETTER.test(k.name) ? diff < 0 : diff > 0;
          const r = ranks[k.name];
          return (
            <div key={k.name} className="border-r border-border/60 px-1 py-2.5 text-center last:border-0">
              <p className="text-[18px] font-black leading-none tabular-nums">{k.display}</p>
              <p className="mt-1 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{k.label}</p>
              {Math.abs(diff) >= 0.1 && (
                <p className={`mt-0.5 flex items-center justify-center gap-0.5 text-[9px] font-bold tabular-nums ${good ? "text-success" : "text-destructive"}`}>
                  {diff > 0 ? <ArrowUp className="h-2.5 w-2.5" /> : <ArrowDown className="h-2.5 w-2.5" />}
                  {Math.abs(diff).toFixed(1)}
                </p>
              )}
              {r && r.of > 1 && (
                <p className="mx-auto mt-1 w-fit rounded-full bg-surface-1 px-1.5 py-0.5 text-[9px] font-bold tabular-nums text-foreground/80">
                  {ordinal(r.rank)}/{r.of}
                </p>
              )}
            </div>
          );
        })}
      </div>
      <dl className="grid grid-cols-2 border-t border-border/60">
        {facts.map(([k, v]) => (
          <div key={k} className="border-b border-r border-border/40 px-3 py-2 [&:nth-child(2n)]:border-r-0">
            <dt className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{k}</dt>
            <dd className="truncate text-[12px] font-bold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="px-3 py-1.5 text-[9px] text-muted-foreground">Arrows compare with his average against everyone in the same span. Rank is where this team sits among every team he's faced (1st = his best).</p>
    </div>
  );
}

function AllStats({ h, games }: { h: PlayerHistory; games: HistoryGame[] }) {
  const avgs = averages(h, games).filter((a) => a.value !== null).map(clearLabel);
  return (
    <div className="rounded-xl border border-border bg-surface-2/60 p-3">
      <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Per game</p>
      <div className="grid grid-cols-4 gap-x-2 gap-y-2.5">
        {avgs.map((a) => (
          <div key={a.name}>
            <p className="text-[13px] font-bold tabular-nums">{a.display}</p>
            <p className="text-[9px] uppercase text-muted-foreground">{a.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function GameList({ sport, h, games }: { sport: SportKey; h: PlayerHistory; games: HistoryGame[] }) {
  const keys = keyStats(sport, averages(h, games), 4, h.position);
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-surface-2/60">
      <p className="border-b border-border px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Games</p>
      <ul>
        {games.map((g) => (
          <li key={g.id} className="flex items-center gap-2 border-b border-border/50 px-3 py-2 last:border-0">
            <div className="w-16 shrink-0">
              <p className="text-[11px] font-semibold tabular-nums">{fmtDate(g.date)}</p>
              <p className="text-[9px] text-muted-foreground">
                {g.home ? "vs" : "@"} {g.opp}
                {g.post ? " · PO" : ""}
              </p>
            </div>
            <span className={`w-14 shrink-0 text-[11px] font-bold tabular-nums ${g.result === "W" ? "text-success" : g.result === "L" ? "text-destructive" : "text-muted-foreground"}`}>
              {g.result} {g.score}
            </span>
            <div className="flex flex-1 justify-end gap-3">
              {keys.map((k) => (
                <span key={k.name} className="text-right">
                  <span className="block text-[12px] font-bold tabular-nums">{g.stats[k.name] ?? "–"}</span>
                  <span className="block text-[8px] uppercase text-muted-foreground">{k.label}</span>
                </span>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Head to head

function HeadToHead({ sport, a, b, search }: { sport: SportKey; a: PlayerHistory; b: PlayerHistory; search: Search }) {
  const pairs = useMemo(() => {
    const ga = filterGames(a.games, { from: search.from, to: search.to, type: search.type }).filter(appeared);
    return headToHead(ga, b.games.filter(appeared));
  }, [a, b, search.from, search.to, search.type]);

  if (!pairs.length)
    return <Hint>{a.name} and {b.name} haven't both played in a game against each other in this range.</Hint>;

  const aAvg = averages(a, pairs.map((p) => p.a));
  const bAvg = averages(b, pairs.map((p) => p.b));
  const keys = keyStats(sport, aAvg, 6, a.position);
  const bBy = new Map(bAvg.map((x) => [x.name, x]));
  const rec = record(pairs.map((p) => p.a));
  let aWins = 0;
  let bWins = 0;
  const rows = keys.map((k) => {
    const other = bBy.get(k.name);
    const av = k.value ?? 0;
    const bv = other?.value ?? 0;
    const lower = LOWER_BETTER.test(k.name);
    const lead = av === bv ? 0 : (av > bv) !== lower ? 1 : -1;
    if (lead > 0) aWins += 1;
    if (lead < 0) bWins += 1;
    return { k, other, av, bv, lead };
  });

  return (
    <div className="mt-3 space-y-3">
      <div className="overflow-hidden rounded-2xl border border-border bg-gradient-to-b from-primary/10 to-surface-2">
        <div className="flex items-center justify-between gap-2 p-3">
          <Side sport={sport} h={a} align="left" won={aWins > bWins} />
          <div className="text-center">
            <p className="text-[20px] font-black tabular-nums">{rec.text}</p>
            <p className="text-[9px] uppercase tracking-wide text-muted-foreground">{pairs.length} meetings</p>
          </div>
          <Side sport={sport} h={b} align="right" won={bWins > aWins} />
        </div>
        <ul className="border-t border-border/60">
          {rows.map(({ k, other, av, bv, lead }) => {
            const total = Math.abs(av) + Math.abs(bv) || 1;
            return (
              <li key={k.name} className="px-3 py-2">
                <div className="flex items-baseline justify-between">
                  <span className={`text-[14px] font-extrabold tabular-nums ${lead > 0 ? "text-primary" : ""}`}>{k.display}</span>
                  <span className="text-[9px] font-semibold uppercase tracking-wide text-muted-foreground">{k.label}</span>
                  <span className={`text-[14px] font-extrabold tabular-nums ${lead < 0 ? "text-primary" : ""}`}>{other?.display ?? "–"}</span>
                </div>
                <div className="mt-1 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
                  <div className={`${lead > 0 ? "bg-primary" : "bg-muted-foreground/30"} rounded-l-full`} style={{ width: `${(Math.abs(av) / total) * 100}%` }} />
                  <div className={`${lead < 0 ? "bg-primary" : "bg-muted-foreground/30"} rounded-r-full`} style={{ width: `${(Math.abs(bv) / total) * 100}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-border/60 px-3 py-1.5 text-[9px] text-muted-foreground">Per-game averages in games they both played. Record is {a.name.split(" ").pop()}'s team.</p>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-surface-2/60">
        <p className="border-b border-border px-3 py-2 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Meetings</p>
        <ul>
          {pairs.map(({ a: ga, b: gb }) => (
            <li key={ga.id} className="border-b border-border/50 px-3 py-2 last:border-0">
              <div className="flex items-center justify-between text-[10px] text-muted-foreground">
                <span className="tabular-nums">
                  {fmtDate(ga.date)}
                  {ga.post ? " · Playoffs" : ""}
                </span>
                <span className={`font-bold ${ga.result === "W" ? "text-success" : "text-destructive"}`}>
                  {ga.team} {ga.result} {ga.score}
                </span>
              </div>
              <div className="mt-1 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                <p className="text-[11px] font-semibold tabular-nums">{keys.slice(0, 3).map((k) => `${ga.stats[k.name] ?? "–"} ${k.label}`).join(" · ")}</p>
                <span className="text-[9px] text-muted-foreground">vs</span>
                <p className="text-right text-[11px] font-semibold tabular-nums">{keys.slice(0, 3).map((k) => `${gb.stats[k.name] ?? "–"} ${k.label}`).join(" · ")}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Side({ sport, h, align, won }: { sport: SportKey; h: PlayerHistory; align: "left" | "right"; won: boolean }) {
  return (
    <Link to="/live/player/$sport/$playerId" params={{ sport, playerId: h.playerId }} search={{ date: undefined }} className={`flex min-w-0 flex-1 flex-col ${align === "right" ? "items-end text-right" : "items-start"}`}>
      <div className={`h-12 w-12 overflow-hidden rounded-full bg-surface-1 ${won ? "ring-2 ring-primary" : "ring-1 ring-border"}`}>
        <PlayerPortrait sport={sport} id={h.playerId} headshot={h.headshot} name={h.name} />
      </div>
      <p className="mt-1 max-w-full truncate text-[12px] font-bold">{h.name}</p>
      {won && <p className="text-[9px] font-bold uppercase text-primary">Edge</p>}
    </Link>
  );
}

function fmtDate(d: string) {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  return `${Number(m)}/${Number(day)}/${y?.slice(2)}`;
}
