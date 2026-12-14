import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Card, Chip, InjuryTag, Loading, ToolPage } from "@/components/lab/lab-ui";
import { StatsStamp } from "@/components/lab/stats-stamp";
import { ChartCard } from "@/components/charts/kit";
import { Avatar, Delta, TrendSearch, TrendsLanding } from "@/components/lab/trends/trends-ui";
import { POSITIONS } from "@/components/lab/trends/positions";
import { mean } from "@/lib/chart-series";
import { depthChart } from "@/lib/player-context";
import { useOpenPlayer } from "@/lib/player-sheet";
import type { UsageWeek } from "@/lib/lab-boards";
import type { LabPlayer } from "@/lib/lab";
import { ADV_BY_POS, TREND_LABEL, fmt, positionLeaders, pushRecent, trendValue, type TrendKey } from "@/lib/trends-board";

export const Route = createFileRoute("/lab/trends")({
  validateSearch: (s: Record<string, unknown>): { player?: string | undefined; pos?: string | undefined } => ({
    player: typeof s["player"] === "string" ? s["player"] : undefined,
    pos: typeof s["pos"] === "string" && (POSITIONS as readonly string[]).includes(s["pos"]) ? s["pos"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Player Trends — Lab | BB Sports" }, { name: "description", content: "Track player usage, weekly changes and fantasy production with side-by-side comparisons." }, { property: "og:title", content: "Player Trends — Lab" }, { property: "og:description", content: "Weekly usage, context and player comparisons." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Trends,
});

const RECENT = "bb-lab-trends-recent";
const TABS: { key: string; label: string; metrics: TrendKey[] }[] = [
  { key: "usage", label: "Usage", metrics: ["snap", "tgtShare", "carShare", "air", "wopr"] },
  { key: "scoring", label: "Scoring", metrics: ["ppr"] },
  { key: "rz", label: "Red zone", metrics: ["rz", "gl"] },
  { key: "eff", label: "Efficiency", metrics: ["adot", "yac", "sep", "ryoe"] },
  { key: "adv", label: "Advanced", metrics: [] },
];
const CHANGE_KEYS: TrendKey[] = ["ppr", "snap", "tgtShare", "carShare", "rz"];

function Trends() {
  const { pool, poolLoading } = useLab();
  const q = useLabIntel(); const intel = q.data ?? null;
  const { player, pos = "ALL" } = Route.useSearch(); const navigate = useNavigate();
  const [recentIds, setRecentIds] = useState<string[]>([]);
  useEffect(() => { try { setRecentIds(JSON.parse(localStorage.getItem(RECENT) ?? "[]")); } catch { /* ignore */ } }, []);
  const players = pool?.players ?? [];
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);
  const recent = recentIds.map((id) => byId.get(id)).filter((p): p is LabPlayer => !!p);
  const open = (p: LabPlayer) => {
    const next = pushRecent(recentIds, p.id);
    setRecentIds(next); localStorage.setItem(RECENT, JSON.stringify(next));
    void navigate({ to: "/lab/trends", search: { player: p.id, pos: pos === "ALL" ? undefined : pos } });
  };
  const setPos = (v: string) => void navigate({ to: "/lab/trends", search: { player, pos: v === "ALL" ? undefined : v } });
  if (poolLoading || q.isLoading) return <Loading />;
  const p = player ? byId.get(player) : undefined;

  return <ToolPage title="Player Trends" blurb="Follow the role, not just the box score.">
    <StatsStamp />
    <div className="sticky top-0 z-10 -mx-3 space-y-2 bg-background/95 px-3 pb-2 pt-1 backdrop-blur">
      <TrendSearch players={players} intel={intel} pos={pos} recent={recent} onPick={open} onClearRecent={() => { setRecentIds([]); localStorage.removeItem(RECENT); }} />
      <div className="flex gap-1">{POSITIONS.map((x) => <Chip key={x} active={pos === x} onClick={() => setPos(x)}>{x === "ALL" ? "All" : x}</Chip>)}</div>
    </div>
    <div className="mt-2">
      {p ? <PlayerView key={p.id} p={p} pos={pos} onPick={open} onClose={() => void navigate({ to: "/lab/trends", search: { player: undefined, pos: pos === "ALL" ? undefined : pos } })} />
        : <TrendsLanding players={players} intel={intel} pos={pos} onPick={open} />}
    </div>
  </ToolPage>;
}

function PlayerView({ p, pos, onPick, onClose }: { p: LabPlayer; pos: string; onPick: (p: LabPlayer) => void; onClose: () => void }) {
  const { pool } = useLab(); const intel = useLabIntel().data ?? null;
  const openPlayer = useOpenPlayer();
  const players = pool?.players ?? [];
  const [compare, setCompare] = useState<string[]>([]);
  const [range, setRange] = useState(0);
  const [week, setWeek] = useState<number | null>(null);
  const [tab, setTab] = useState("usage");
  const played = [...(intel?.usage[p.id] ?? [])].sort((a, b) => a.w - b.w);
  const last = played.at(-1);
  const ids = [p.id, ...compare];
  const selected = ids.map((id) => players.find((x) => x.id === id)).filter((x): x is LabPlayer => !!x);
  const end = Math.max(intel?.lastWeek ?? 0, last?.w ?? 0);
  const start = range && played.length ? (played.slice(-range)[0]?.w ?? 1) : 1;
  const weeks = Array.from({ length: Math.max(0, end - start + 1) }, (_, i) => start + i);
  const val = (id: string, w: number, k: TrendKey) => trendValue(intel, id, w, k);
  const oppOf = (w: number) => { const g = intel?.games.find((g) => g.week === w && (g.home === p.team || g.away === p.team)); return g ? (g.home === p.team ? `vs ${g.away}` : `@ ${g.home}`) : null; };
  const role = pool ? depthChart(pool.players, intel?.usage).get(p.id) : null;
  const next = intel?.games.filter((g) => g.week >= intel.week && (g.home === p.team || g.away === p.team)).sort((a, b) => a.week - b.week).slice(0, 4) ?? [];
  const lastSnap = last ? val(p.id, last.w, "snap") : null;
  const l3 = mean(played.slice(-3).map((u) => u.ppr));
  const season = mean(played.map((u) => u.ppr));
  const detail = played.find((u) => u.w === week);

  // Prev/next within the current position board.
  const board = useMemo(() => positionLeaders(players, intel, pos === "ALL" ? p.pos : pos, "ppr", 40).map((r) => r.player), [players, intel, pos, p.pos]);
  const idx = board.findIndex((x) => x.id === p.id);
  const prev = idx > 0 ? board[idx - 1] : undefined;
  const nxt = idx >= 0 ? board[idx + 1] : undefined;

  // Deeper context, built only from his own recorded numbers.
  const best = played.length ? played.reduce((a, b) => (b.ppr > a.ppr ? b : a)) : null;
  const worst = played.length ? played.reduce((a, b) => (b.ppr < a.ppr ? b : a)) : null;
  const ranks = useMemo(() => (["ppr", "snap", "tgtShare", "carShare", "rz", "wopr"] as TrendKey[]).flatMap((k) => {
    const list = positionLeaders(players, intel, p.pos, k, 999);
    const i = list.findIndex((r) => r.player.id === p.id);
    return i >= 0 && list.length >= 5 ? [{ k, rank: i + 1, of: list.length }] : [];
  }), [players, intel, p.pos, p.id]);
  const reads = useMemo(() => {
    const out: string[] = [];
    const recent = played.slice(-3);
    for (const k of ["snap", "tgtShare", "carShare"] as TrendKey[]) {
      const a3 = mean(recent.map((u) => val(p.id, u.w, k)));
      const s = mean(played.slice(0, -3).map((u) => val(p.id, u.w, k)));
      if (a3 == null || s == null) continue;
      const d = Math.round((a3 - s) * 10) / 10;
      if (Math.abs(d) >= 4) out.push(`${TREND_LABEL[k]} ${d > 0 ? "up" : "down"} to ${fmt(k, a3)} over his last 3, from ${fmt(k, s)} before that.`);
    }
    if (l3 != null && season != null && Math.abs(l3 - season) >= 3) out.push(`Scoring ${l3 > season ? `${Math.round((l3 - season) * 10) / 10} above` : `${Math.round((season - l3) * 10) / 10} below`} his season average lately (${l3} vs ${season} PPR).`);
    const xs = recent.map((u) => ({ a: u.ppr, x: val(p.id, u.w, "xfp") })).filter((r): r is { a: number; x: number } => r.x != null);
    if (xs.length >= 2) {
      const gap = Math.round((xs.reduce((t, r) => t + r.a - r.x, 0) / xs.length) * 10) / 10;
      if (Math.abs(gap) >= 2) out.push(gap > 0 ? `Beating his expected points by ${gap} per game lately — usage alone doesn't support all of it.` : `Scoring ${-gap} per game under what his usage should produce — a bounce-back candidate if the role holds.`);
    }
    const rz = recent.map((u) => val(p.id, u.w, "rz")).filter((v): v is number => v != null);
    if (rz.length) out.push(`${rz.reduce((a, b) => a + b, 0)} red-zone touches over his last ${rz.length} games.`);
    if (played.length >= 4) {
      const pts = played.map((u) => u.ppr); const avg = pts.reduce((a, b) => a + b, 0) / pts.length;
      const sd = Math.sqrt(pts.reduce((t, v) => t + (v - avg) ** 2, 0) / pts.length);
      out.push(sd / Math.max(avg, 1) > 0.6 ? `Volatile: weekly scoring swings about ±${Math.round(sd * 10) / 10} PPR.` : `Steady: weekly scoring usually within ±${Math.round(sd * 10) / 10} PPR of his average.`);
    }
    return out;
  }, [played, intel, p.id, l3, season]);

  const line = (u: UsageWeek) => `${oppOf(u.w) ?? ""} · ${u.ppr} PPR · ${fmt("snap", val(p.id, u.w, "snap"))} snaps · ${u.tgt ?? "—"} tgt / ${u.car} car`;
  const tabMetrics = tab === "adv" ? (ADV_BY_POS[p.pos] ?? []) : TABS.find((t) => t.key === tab)!.metrics;

  return <div className="space-y-3">
    <section className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-primary/20 via-surface-1 to-surface-1 p-4">
      <button type="button" aria-label="Close" onClick={onClose} className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-muted-foreground"><X className="h-4 w-4" /></button>
      <div className="flex items-center gap-3">
        <Avatar p={p} size={72} />
        <div className="min-w-0">
          <h2 className="flex items-center gap-1.5 font-display text-2xl uppercase leading-none">{p.name}<InjuryTag injury={p.injury} /></h2>
          <p className="mt-1 text-xs text-muted-foreground">{p.pos} · {p.team || "FA"}{role ? ` · ${role.role}` : ""}{lastSnap != null ? ` · ${Math.round(lastSnap)}% snaps` : ""}</p>
          <p className="text-xs text-muted-foreground">{next[0] ? `Next: Week ${next[0].week} ${next[0].home === p.team ? `vs ${next[0].away}` : `@ ${next[0].home}`}` : "No upcoming game listed"}</p>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-4 gap-2 text-center">
        <Tile label="Last game" value={last ? String(last.ppr) : "—"} />
        <Tile label="Last 3" value={l3 != null ? String(l3) : "—"} />
        <Tile label="Season" value={season != null ? String(season) : "—"} />
        <Tile label="Trend" value={<Delta v={l3 != null && season != null ? Math.round((l3 - season) * 10) / 10 : null} />} />
      </div>
      {board.length > 1 && idx >= 0 && <div className="mt-3 flex items-center justify-between text-xs">
        <button type="button" disabled={!prev} onClick={() => prev && onPick(prev)} className="flex items-center gap-1 text-muted-foreground disabled:opacity-30"><ChevronLeft className="h-4 w-4" />{prev?.name.split(" ").slice(-1)[0] ?? ""}</button>
        <span className="text-muted-foreground">#{idx + 1} {pos === "ALL" ? p.pos : pos} in recent PPR</span>
        <button type="button" disabled={!nxt} onClick={() => nxt && onPick(nxt)} className="flex items-center gap-1 text-muted-foreground disabled:opacity-30">{nxt?.name.split(" ").slice(-1)[0] ?? ""}<ChevronRight className="h-4 w-4" /></button>
      </div>}
    </section>

    <Card title="What changed">
      {!last ? <p className="text-xs text-muted-foreground">No weekly stats available.</p> : <div className="grid grid-cols-1 gap-1.5">
        {[...CHANGE_KEYS, ...(ADV_BY_POS[p.pos] ?? []).slice(0, 3)].map((k) => {
          const lg = val(p.id, last.w, k); const a3 = mean(played.slice(-3).map((u) => val(p.id, u.w, k))); const s = mean(played.map((u) => val(p.id, u.w, k)));
          if (lg == null && a3 == null) return null;
          return <div key={k} className="flex items-center justify-between rounded-xl bg-surface-2 px-3 py-1.5 text-xs">
            <span className="font-semibold">{TREND_LABEL[k]}</span>
            <span className="flex items-center gap-3 tabular-nums"><span>{fmt(k, lg)}<span className="text-muted-foreground"> last</span></span><span>{fmt(k, a3)}<span className="text-muted-foreground"> L3</span></span><span>{fmt(k, s)}<span className="text-muted-foreground"> szn</span></span><Delta v={lg != null && s != null ? lg - s : null} /></span>
          </div>;
        })}
      </div>}
    </Card>

    <div className="flex gap-1 overflow-x-auto pb-1">
      {played.map((u) => <button key={u.w} type="button" onClick={() => setWeek(week === u.w ? null : u.w)} className={`shrink-0 rounded-xl border px-2 py-1 text-center text-[10px] ${week === u.w ? "border-primary bg-primary/15" : "border-border bg-surface-1"}`}>
        <span className="block font-semibold">W{u.w} {oppOf(u.w) ?? ""}</span><span className="font-display text-sm tabular-nums">{u.ppr}</span>
      </button>)}
    </div>
    {week != null && <Card><h3 className="font-semibold">Week {week}</h3><p className="text-xs">{detail ? line(detail) : "Bye / missed game — no recorded line."}</p></Card>}

    <div className="flex flex-wrap items-center gap-2">
      {compare.map((id, i) => <Chip key={id} active={false} onClick={() => setCompare((c) => c.filter((x) => x !== id))}><span className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: `var(--chart-${i + 2})` }} />{players.find((x) => x.id === id)?.name} ×</Chip>)}
    </div>
    <div className="share-hide">{compare.length < 2 && <TrendSearch players={players} intel={intel} pos={p.pos} recent={[]} exclude={new Set(ids)} placeholder={`Compare with another ${p.pos}`} onPick={(x) => setCompare((c) => [...c, x.id])} />}</div>

    <div className="flex gap-1 rounded-2xl bg-surface-1 p-1">{TABS.map((t) => <button key={t.key} type="button" onClick={() => setTab(t.key)} className={`flex-1 rounded-xl py-2 text-xs font-semibold ${tab === t.key ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{t.label}</button>)}</div>
    <div className="flex flex-wrap gap-1">{([[1, "Last game"], [3, "Last 3"], [5, "Last 5"], [0, "Season"]] as const).map(([n, label]) => <Chip key={n} active={range === n} onClick={() => setRange(n)}>{label}</Chip>)}</div>
    <p className="text-[11px] text-muted-foreground">Dashed line = season average. Gaps = bye or missed game. Tap a chart point for that week.</p>

    {tabMetrics.map((key) => {
      const average = mean(played.map((u) => val(p.id, u.w, key)));
      const data = weeks.map((w) => ({ week: w, ...Object.fromEntries(selected.map((s, i) => [`p${i}`, val(s.id, w, key)])), expected: val(p.id, w, "xfp") }));
      return <ChartCard key={key} title={key === "ppr" ? "Actual vs expected PPR" : TREND_LABEL[key]} takeaway={average == null ? "Not available from the current source" : `Season average ${fmt(key, average)}`}>
        <div className="h-44"><ResponsiveContainer width="100%" height="100%"><LineChart data={data} margin={{ left: -20, right: 10 }} onClick={(s) => { if (s?.activeLabel != null) setWeek(Number(s.activeLabel)); }}>
          <CartesianGrid vertical={false} stroke="var(--border)" /><XAxis dataKey="week" tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} /><YAxis tick={{ fontSize: 10, fill: "var(--muted-foreground)" }} /><Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", fontSize: 11 }} />
          {average != null && <ReferenceLine y={average} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
          {selected.map((s, i) => <Line key={s.id} name={s.name} dataKey={`p${i}`} stroke={`var(--chart-${i + 1})`} strokeWidth={2.5} connectNulls={false} dot={{ r: 3 }} />)}
          {key === "ppr" && <Line name="Expected PPR" dataKey="expected" stroke="var(--chart-4)" strokeDasharray="3 3" connectNulls={false} />}
        </LineChart></ResponsiveContainer></div>
      </ChartCard>;
    })}

    <Card title="Player context">
      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-xl bg-surface-2 px-3 py-2"><div className="text-[10px] uppercase text-muted-foreground">Depth role</div><div className="font-semibold">{role ? `${role.role} · #${role.order}` : "Unavailable"}</div></div>
        <div className="rounded-xl bg-surface-2 px-3 py-2"><div className="text-[10px] uppercase text-muted-foreground">Injury</div><div className="font-semibold">{p.injury || "None reported"}</div></div>
        <div className="rounded-xl bg-surface-2 px-3 py-2"><div className="text-[10px] uppercase text-muted-foreground">Games logged</div><div className="font-semibold">{played.length}{best ? ` · best ${best.ppr} (W${best.w})` : ""}</div></div>
        <div className="rounded-xl bg-surface-2 px-3 py-2"><div className="text-[10px] uppercase text-muted-foreground">Low game</div><div className="font-semibold">{worst ? `${worst.ppr} (W${worst.w})` : "—"}</div></div>
      </div>
      {role?.note && <p className="mt-2 text-xs text-muted-foreground">{role.note}</p>}
      {ranks.length > 0 && <>
        <h4 className="mt-3 text-xs font-semibold">Rank among {p.pos}s · last 3 games</h4>
        <div className="mt-1 flex flex-wrap gap-1.5">{ranks.map((r) => <span key={r.k} className="rounded-full bg-primary/15 px-2.5 py-1 text-[11px] font-semibold">{TREND_LABEL[r.k]} #{r.rank}<span className="text-muted-foreground"> of {r.of}</span></span>)}</div>
      </>}
      {reads.length > 0 && <>
        <h4 className="mt-3 text-xs font-semibold">The read</h4>
        <ul className="mt-1 space-y-1">{reads.map((t) => <li key={t} className="text-xs leading-snug">• {t}</li>)}</ul>
      </>}
      <h4 className="mt-3 text-xs font-semibold">Next scheduled games</h4>
      {next.length === 0 && <p className="text-xs text-muted-foreground">None listed.</p>}
      {next.map((g) => <p key={g.week} className="text-xs">Week {g.week} · {g.home === p.team ? `vs ${g.away}` : `@ ${g.home}`}</p>)}
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <button type="button" onClick={() => openPlayer(p.id)} className="h-10 rounded-xl bg-primary font-semibold text-primary-foreground">Player page</button>
        <Link to="/lab/start-sit" search={{ ids: p.id }} className="flex h-10 items-center justify-center rounded-xl border border-border font-semibold">Start/Sit</Link>
        <Link to="/lab/trade-targets" className="flex h-10 items-center justify-center rounded-xl border border-border font-semibold">Buy / Sell</Link>
        <Link to="/lab/breakouts" className="flex h-10 items-center justify-center rounded-xl border border-border font-semibold">Breakouts</Link>
      </div>
    </Card>
  </div>;
}

function Tile({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="rounded-xl bg-background/60 px-1 py-2"><div className="font-display text-lg leading-none tabular-nums">{value}</div><div className="mt-1 text-[9px] uppercase tracking-wide text-muted-foreground">{label}</div></div>;
}
