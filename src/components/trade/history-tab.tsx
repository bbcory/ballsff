import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, Repeat, Download } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { PlayerHead, PosChip } from "@/components/draft/shared";
import { draftWhatIfQuery, importEspnTradeHistory, tradeHistoryQuery } from "@/lib/trade-history.functions";
import { tradeRecord, type RetroPlayer, type RetroResult } from "@/lib/trade-retro";

type Sort = "new" | "old" | "landslide" | "flips" | "close";
const SORTS: { key: Sort; label: string }[] = [
  { key: "new", label: "Newest" },
  { key: "old", label: "Oldest" },
  { key: "landslide", label: "Biggest win" },
  { key: "flips", label: "Flipped" },
  { key: "close", label: "Closest" },
];

function letterTone(l: string) {
  if (l.startsWith("A")) return "border-success/40 bg-success/15 text-success";
  if (l.startsWith("B")) return "border-primary/40 bg-primary/10 text-primary";
  if (l.startsWith("C")) return "border-warning/40 bg-warning/15 text-warning";
  return "border-destructive/40 bg-destructive/15 text-destructive";
}

function Letter({ l, dim }: { l: string; dim?: boolean }) {
  return (
    <span className={`num inline-flex h-6 min-w-7 items-center justify-center rounded border px-1 text-[11px] font-bold ${letterTone(l)} ${dim ? "opacity-60" : ""}`}>
      {l}
    </span>
  );
}

const VERDICT: Record<RetroResult["verdict"], string> = { heist: "Heist", clear: "Clear win", even: "Even so far" };

export function HistoryTab({ leagueId, myTeamId, isCommish, initialTeam }: { leagueId: string; myTeamId: string | null; isCommish: boolean; initialTeam?: string | undefined }) {
  const [view, setView] = useState<"trades" | "draft">("trades");
  return (
    <div className="space-y-3">
      <div className="flex gap-1.5 rounded-lg bg-surface-2 p-1">
        {(["trades", "draft"] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={`h-7 flex-1 rounded-md text-[11px] font-semibold uppercase tracking-widest ${view === v ? "bg-background text-foreground" : "text-muted-foreground"}`}
          >
            {v === "trades" ? "Trade retros" : "Draft what-if"}
          </button>
        ))}
      </div>
      {view === "trades" ? (
        <TradeRetros leagueId={leagueId} myTeamId={myTeamId} isCommish={isCommish} initialTeam={initialTeam} />
      ) : (
        <DraftWhatIfView leagueId={leagueId} myTeamId={myTeamId} />
      )}
    </div>
  );
}

function ImportButton({ leagueId }: { leagueId: string }) {
  const run = useServerFn(importEspnTradeHistory);
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  return (
    <Button
      type="button"
      size="sm"
      variant="outline"
      disabled={busy}
      className="h-8 w-full text-[11px] uppercase"
      onClick={async () => {
        setBusy(true);
        try {
          const r = await run({ data: { leagueId } });
          toast.success(`Synced from ESPN: ${r.added} new trade${r.added === 1 ? "" : "s"}, ${r.draftPicks} draft picks.`);
          await qc.invalidateQueries({ queryKey: ["engine", "trade-history", leagueId] });
          await qc.invalidateQueries({ queryKey: ["engine", "draft-what-if", leagueId] });
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "ESPN sync failed.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <Download className="mr-1.5 h-3.5 w-3.5" /> {busy ? "Syncing from ESPN…" : "Sync trades & draft from ESPN"}
    </Button>
  );
}

function TradeRetros({ leagueId, myTeamId, isCommish, initialTeam }: { leagueId: string; myTeamId: string | null; isCommish: boolean; initialTeam?: string | undefined }) {
  const q = useQuery(tradeHistoryQuery(leagueId));
  const [team, setTeam] = useState<string>(initialTeam ?? "all");
  const [sort, setSort] = useState<Sort>("new");
  const [open, setOpen] = useState<string | null>(null);
  const h = q.data;
  const name = useMemo(() => new Map((h?.teams ?? []).map((t) => [t.id, t.name])), [h]);

  const records = useMemo(() => {
    if (!h) return [];
    return h.teams
      .map((t) => ({ ...t, ...tradeRecord(h.trades, t.id), count: h.trades.filter((r) => r.sides.some((s) => s.teamId === t.id)).length }))
      .filter((t) => t.count > 0)
      .sort((a, b) => b.net - a.net);
  }, [h]);

  const list = useMemo(() => {
    if (!h) return [];
    const pick = team === "mine" ? myTeamId : team === "all" ? null : team;
    let xs = pick ? h.trades.filter((t) => t.sides.some((s) => s.teamId === pick)) : [...h.trades];
    if (sort === "flips") xs = xs.filter((t) => t.flipped);
    const ts = (t: RetroResult) => new Date(t.date).getTime();
    xs.sort((a, b) =>
      sort === "old" ? ts(a) - ts(b) : sort === "landslide" ? b.margin - a.margin : sort === "close" ? a.margin - b.margin : sort === "flips" ? b.margin - a.margin : ts(b) - ts(a),
    );
    return xs;
  }, [h, team, sort, myTeamId]);

  if (q.isLoading) return <p className="panel px-4 py-10 text-center text-sm text-muted-foreground">Grading every trade…</p>;
  if (q.error || !h) return <p className="panel px-4 py-10 text-center text-sm text-muted-foreground">Couldn't load trade history.</p>;

  return (
    <div className="space-y-3">
      {isCommish && <ImportButton leagueId={leagueId} />}

      {records.length > 0 && (
        <div className="panel overflow-hidden">
          <p className="px-3 pt-2.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Trade records · now</p>
          <div className="flex gap-1.5 overflow-x-auto px-3 py-2.5">
            {records.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => setTeam(team === r.id ? "all" : r.id)}
                className={`shrink-0 rounded-lg border px-2.5 py-1.5 text-left ${team === r.id ? "border-primary bg-primary/10" : r.id === myTeamId ? "border-primary/40 bg-surface-2" : "border-border bg-surface-2"}`}
              >
                <p className="max-w-28 truncate text-[11px] font-semibold">{r.name}</p>
                <p className="num text-[11px] text-muted-foreground">
                  {r.wins}-{r.losses}{r.even ? `-${r.even}` : ""} ·{" "}
                  <span className={r.net >= 0 ? "text-success" : "text-destructive"}>{r.net >= 0 ? "+" : ""}{Math.round(r.net)}</span>
                </p>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="flex gap-1.5">
        <select value={team} onChange={(e) => setTeam(e.target.value)} className="h-8 min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2 text-[12px]">
          <option value="all">All teams</option>
          {myTeamId && <option value="mine">My trades</option>}
          {h.teams.map((t) => (
            <option key={t.id} value={t.id}>{t.name}</option>
          ))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-8 rounded-md border border-border bg-surface-2 px-2 text-[12px]">
          {SORTS.map((s) => (
            <option key={s.key} value={s.key}>{s.label}</option>
          ))}
        </select>
      </div>

      {list.length === 0 ? (
        <p className="panel px-4 py-10 text-center text-sm text-muted-foreground">
          {sort === "flips" ? "No trade has flipped yet." : "No completed trades yet."}
        </p>
      ) : (
        <div className="space-y-2">
          {list.map((t) => (
            <TradeCard key={t.id} t={t} name={name} myTeamId={myTeamId} open={open === t.id} onToggle={() => setOpen(open === t.id ? null : t.id)} />
          ))}
        </div>
      )}
      <p className="px-2 text-center text-[11px] leading-snug text-muted-foreground">
        Then = pre-game projections the week of the deal. Now = real points since + today's projections for the rest of the season. Only points above a waiver pickup count.
      </p>
    </div>
  );
}

function TradeCard({ t, name, myTeamId, open, onToggle }: { t: RetroResult & { narrative: string; source: string }; name: Map<string, string>; myTeamId: string | null; open: boolean; onToggle: () => void }) {
  const date = new Date(t.date).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  const leader = t.winnerNow ? name.get(t.winnerNow) : null;
  return (
    <div className="panel overflow-hidden">
      <button type="button" onClick={onToggle} className="w-full px-3 py-2.5 text-left">
        <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
          <span>{date} · Wk {t.effectiveWeek}</span>
          {t.source === "espn" && <span className="rounded bg-surface-2 px-1">ESPN</span>}
          <span className="ml-auto flex items-center gap-1">
            {t.flipped && (
              <span className="flex items-center gap-0.5 rounded border border-warning/40 bg-warning/15 px-1 font-bold text-warning">
                <Repeat className="h-3 w-3" /> Flipped
              </span>
            )}
            <span className={`rounded px-1 font-bold ${t.verdict === "heist" ? "bg-success/15 text-success" : t.verdict === "clear" ? "bg-primary/10 text-primary" : "bg-surface-2"}`}>
              {VERDICT[t.verdict]}
            </span>
          </span>
        </div>
        <div className="mt-2 space-y-1.5">
          {t.sides.map((s) => (
            <div key={s.teamId} className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className={`truncate text-[13px] font-semibold ${s.teamId === myTeamId ? "text-primary" : ""}`}>{name.get(s.teamId) ?? "Team"}</p>
                <p className="truncate text-[11px] text-muted-foreground">gets {s.receives.map((p) => p.name).join(", ") || "—"}</p>
              </div>
              <Letter l={s.letterThen} dim />
              <span className="text-[10px] text-muted-foreground">→</span>
              <Letter l={s.letterNow} />
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px]">
          <span className="text-muted-foreground">
            {leader ? (
              <>
                <span className="font-semibold text-foreground">{leader}</span> up <span className="num font-semibold text-foreground">{Math.round(t.margin)}</span> pts
              </>
            ) : t.weeksSince === 0 ? "No games played since" : "Dead even so far"}
          </span>
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
      </button>
      {open && <TradeDetail t={t} name={name} />}
    </div>
  );
}

function TradeDetail({ t, name }: { t: RetroResult & { narrative: string }; name: Map<string, string> }) {
  const maxAbs = Math.max(1, ...t.timeline.map((x) => Math.abs(x.margin)));
  const drivers = t.sides.flatMap((s) => s.receives.flatMap((p) => p.drivers.map((d) => ({ ...d, team: s.teamId }))));
  return (
    <div className="space-y-3 border-t border-border px-3 py-3">
      {t.narrative && <p className="text-[13px] leading-snug">{t.narrative}</p>}

      {drivers.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {drivers.map((d, i) => (
            <span
              key={i}
              className={`rounded border px-1.5 py-0.5 text-[10px] ${d.impact >= 0 ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}
            >
              {d.kind === "injury" ? "Injury" : d.kind === "surge" ? "Hot" : d.kind === "slump" ? "Cold" : d.kind === "role_up" ? "Rising" : "Falling"} · {d.text}
            </span>
          ))}
        </div>
      )}

      {t.sides.map((s) => (
        <div key={s.teamId}>
          <div className="mb-1 flex items-baseline justify-between">
            <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{name.get(s.teamId)} got</p>
            <p className="num text-[11px] text-muted-foreground">{s.sinceIn} pts since</p>
          </div>
          <div className="divide-y divide-border rounded-lg border border-border">
            {s.receives.map((p) => (
              <PlayerLine key={p.id} p={p} />
            ))}
          </div>
        </div>
      ))}

      {t.timeline.length > 0 && (
        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Running points edge</p>
          <div className="space-y-1">
            {t.timeline.map((w) => {
              const lead = w.margin >= 0 ? t.sides[0].teamId : t.sides[1].teamId;
              return (
                <div key={w.week} className="flex items-center gap-2 text-[10px]">
                  <span className="num w-8 text-muted-foreground">Wk {w.week}</span>
                  <div className="relative h-2.5 flex-1 rounded bg-surface-2">
                    <div className="absolute inset-y-0 left-1/2 w-px bg-border" />
                    <div
                      className="absolute inset-y-0 rounded bg-primary"
                      style={w.margin >= 0 ? { left: "50%", width: `${(w.margin / maxAbs) * 50}%` } : { right: "50%", width: `${(-w.margin / maxAbs) * 50}%` }}
                    />
                  </div>
                  <span className="num w-24 truncate text-right">{w.margin === 0 ? "even" : `${name.get(lead)?.split(" ")[0]} +${Math.abs(Math.round(w.margin))}`}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-1 text-[10px] text-muted-foreground">Right = {name.get(t.sides[0].teamId)}, left = {name.get(t.sides[1].teamId)}.</p>
        </div>
      )}
    </div>
  );
}

function PlayerLine({ p }: { p: RetroPlayer }) {
  const delta = p.ppgSince - p.rateThen;
  return (
    <div className="flex items-center gap-2 px-2 py-1.5">
      <PlayerHead name={p.name} headshot={p.headshot} position={p.position} nflTeam={p.nflTeam ?? ""} size={30} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1 truncate text-[12px] font-semibold">
          <PosChip position={p.position} /> {p.name}
          {p.injury && <span className="text-[9px] font-bold uppercase text-destructive">{p.injury}</span>}
        </p>
        <p className="num text-[10px] text-muted-foreground">
          {p.gamesPlayed} gp{p.gamesMissed ? ` · ${p.gamesMissed} missed` : ""} · {p.ppgSince}/g vs {p.rateThen} exp ·{" "}
          <span className={delta >= 0 ? "text-success" : "text-destructive"}>{delta >= 0 ? "+" : ""}{Math.round(delta * 10) / 10}</span>
        </p>
      </div>
      <div className="text-right">
        <p className="num text-[13px] font-bold">{p.pointsSince}</p>
        <p className="num text-[9px] text-muted-foreground">now {p.rateNow}/wk</p>
      </div>
    </div>
  );
}

function DraftWhatIfView({ leagueId, myTeamId }: { leagueId: string; myTeamId: string | null }) {
  const q = useQuery(draftWhatIfQuery(leagueId));
  const [team, setTeam] = useState<string | null>(null);
  const d = q.data;
  const name = useMemo(() => new Map((d?.teams ?? []).map((t) => [t.id, t.name])), [d]);
  if (q.isLoading) return <p className="panel px-4 py-10 text-center text-sm text-muted-foreground">Replaying the season with drafted rosters…</p>;
  if (!d) return <p className="panel px-4 py-10 text-center text-sm text-muted-foreground">Couldn't load the draft.</p>;
  if (!d.hasDraft) return <p className="panel px-4 py-10 text-center text-sm text-muted-foreground">No draft results saved for this league yet. The commissioner can sync them from ESPN on the Trade retros view.</p>;

  const sel = team ?? myTeamId ?? d.results[0]?.teamId ?? null;
  const rows = [...d.results].sort((a, b) => b.drafted.w - a.drafted.w || b.drafted.pf - a.drafted.pf);
  const selRes = d.results.find((r) => r.teamId === sel);
  const picks = d.board.filter((p) => p.teamId === sel);
  return (
    <div className="space-y-3">
      <div className="panel overflow-hidden">
        <div className="grid grid-cols-[1fr_auto_auto_auto] gap-x-3 px-3 pt-2.5 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
          <span>If nobody touched their draft</span>
          <span className="text-right">Drafted</span>
          <span className="text-right">Real</span>
          <span className="text-right">Moves</span>
        </div>
        <div className="divide-y divide-border">
          {rows.map((r) => (
            <button
              key={r.teamId}
              type="button"
              onClick={() => setTeam(r.teamId)}
              className={`grid w-full grid-cols-[1fr_auto_auto_auto] items-center gap-x-3 px-3 py-2 text-left ${sel === r.teamId ? "bg-primary/10" : ""}`}
            >
              <span className={`truncate text-[12px] font-semibold ${r.teamId === myTeamId ? "text-primary" : ""}`}>{name.get(r.teamId)}</span>
              <span className="num text-right text-[12px]">{r.drafted.w}-{r.drafted.l}{r.drafted.t ? `-${r.drafted.t}` : ""}</span>
              <span className="num text-right text-[12px]">{r.real.w}-{r.real.l}{r.real.t ? `-${r.real.t}` : ""}</span>
              <span className={`num text-right text-[12px] font-bold ${r.movesWins > 0 ? "text-success" : r.movesWins < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                {r.movesWins > 0 ? "+" : ""}{r.movesWins}W
              </span>
            </button>
          ))}
        </div>
        <p className="px-3 py-2 text-[10px] leading-snug text-muted-foreground">
          Each week the drafted roster starts its highest pre-game projections (no hindsight), scored with real points, against that week's real opponent. Moves = wins gained by trades and pickups.
        </p>
      </div>

      {selRes && (
        <div className="panel overflow-hidden">
          <p className="px-3 pt-2.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{name.get(selRes.teamId)} · week by week</p>
          <div className="flex gap-1.5 overflow-x-auto px-3 py-2.5">
            {selRes.weeks.map((w) => (
              <div key={w.week} className="w-[76px] shrink-0 rounded-lg border border-border bg-surface-2 px-2 py-1.5 text-center">
                <p className="text-[9px] uppercase tracking-widest text-muted-foreground">Wk {w.week}</p>
                <p className={`num text-[12px] font-bold ${w.draftedResult === "W" ? "text-success" : w.draftedResult === "L" ? "text-destructive" : ""}`}>{w.draftedResult ?? "—"} {Math.round(w.draftedScore)}</p>
                <p className="num text-[10px] text-muted-foreground">real {w.realResult ?? "—"} {Math.round(w.realScore)}</p>
                <p className="num text-[9px] text-muted-foreground">vs {Math.round(w.oppScore)}</p>
              </div>
            ))}
          </div>
          <div className="divide-y divide-border border-t border-border">
            {picks.map((p) => (
              <div key={p.overall} className="flex items-center gap-2 px-3 py-1.5">
                <span className="num w-10 text-[10px] text-muted-foreground">{p.round}.{String(p.pick).padStart(2, "0")}</span>
                <PosChip position={p.position} />
                <span className={`min-w-0 flex-1 truncate text-[12px] ${p.stillOnTeam ? "font-semibold" : "text-muted-foreground line-through decoration-muted-foreground/40"}`}>{p.name}</span>
                <span className="num text-[11px] text-muted-foreground">{p.pointsForTeam} pts</span>
              </div>
            ))}
          </div>
          <p className="px-3 py-2 text-[10px] text-muted-foreground">Crossed out = no longer on the roster. Points are the player's season total.</p>
        </div>
      )}
    </div>
  );
}
