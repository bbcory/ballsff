import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowRight, ArrowUp, Bookmark, ImageDown, Trash2, X } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { AdminShell, Stat } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { tradeValueGrade as gradeOf, valueGradeTier } from "@/lib/trade-scale";
import { TradeImageDialog } from "@/components/trade/trade-image-dialog";
import type { TradeCardSide, TradeCardSpec } from "@/lib/trade-card";
import { playerPhotoSources } from "@/lib/player-photo";
import { tradeOddsShift, type HqExtras } from "@/lib/fantasy-hq";
import { valueGradeTone } from "@/components/trade/value-grade";
import { cn } from "@/lib/utils";
import { getTradeLab, HQ_UPDATE_STEPS, runHqUpdateStep, tradeLabQuery } from "@/lib/admin-trade-lab.functions";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ValueBoard } from "@/components/admin/value-board";
import { Briefing, HqBreakouts, GlobalSearch, HqHeader, HqPlayerProvider, League, TitleRaceStrip, Matchup, MyTeam, Players, Playoffs, useHqModel, Waivers } from "@/components/admin/fantasy-hq";
import {
  balanceOptions,
  bestLineup,
  dealLenses,
  findPackages,
  makeItFair,
  playoffOdds,
  scarcityPremium,
  shortWeeks,
  timingLine,
  tradeValueGrade,
  weeklyWinChance,
  type LabAsset,
  type LabBoard,
} from "@/lib/trade-lab";
import { acceptChance, packageValue, readDeal } from "@/lib/trade-engine";
import { rosterCapacity } from "@/lib/player-value";
import { rosterSpotCost } from "@/lib/trade-scale";

export const Route = createFileRoute("/_league/admin_/trade-lab")({
  head: () => ({
    meta: [
      { title: "Fantasy HQ — BB Sports Admin" },
      { name: "description", content: "Private Big Balls trade lab with independent values, ranges and team-fit analysis." },
      { property: "og:title", content: "Trade Lab — BB Sports Admin" },
      { property: "og:description", content: "Private Big Balls trade lab with independent values and team-fit analysis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TradeLabPage,
});

type Saved = { id: string; label: string; a: string; b: string; sendA: string[]; sendB: string[]; addA: string[]; addB: string[] };
const SAVE_KEY = "bb-trade-lab-saved";

type Tab = "briefing" | "team" | "trade" | "playoffs" | "waivers" | "breakouts" | "matchup" | "league" | "players" | "history";
const TABS: { id: Tab; label: string }[] = [
  { id: "briefing", label: "Briefing" }, { id: "playoffs", label: "🏆 Title Odds" }, { id: "team", label: "My Team" }, { id: "trade", label: "Trade Lab" },
  { id: "waivers", label: "Waivers" }, { id: "breakouts", label: "Breakouts" }, { id: "matchup", label: "Matchup" },
  { id: "league", label: "League" }, { id: "players", label: "Players" }, { id: "history", label: "Trade history" },
];
type Preset = { b: string; sendA: string[]; sendB: string[]; n: number } | null;
type Pick = { asset: LabAsset; n: number } | null;

function TradeLabPage() {
  const { ready, isSiteAdmin } = useAuth();
  const { data, error, isLoading, refetch, isFetching } = useQuery({ ...tradeLabQuery, enabled: ready && isSiteAdmin });
  return (
    <AdminShell title="Fantasy HQ" description="Big Balls only, private to you. Independent values — your rankings board is never used here.">
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {isLoading && <div className="h-60 animate-pulse rounded-lg bg-surface-2" />}
      {data && <Hub data={data} refresh={() => void refetch()} refreshing={isFetching} />}
    </AdminShell>
  );
}

function Hub({ data, refresh, refreshing }: { data: Awaited<ReturnType<typeof getTradeLab>>; refresh: () => void; refreshing: boolean }) {
  const { board, extras } = data;
  const [teamId, setTeamId] = useState(extras.myTeamId ?? board.teams[0]?.id ?? "");
  const [tab, setTabRaw] = useState<Tab>("briefing");
  useEffect(() => { const t = localStorage.getItem("bb-hq:tab") as Tab | null; if (t && TABS.some((x) => x.id === t)) setTabRaw(t); }, []);
  const setTab = (t: Tab) => { setTabRaw(t); localStorage.setItem("bb-hq:tab", t); window.scrollTo({ top: 0 }); };
  const [preset] = useState<Preset>(null);
  const [pick, setPick] = useState<Pick>(null);
  const model = useHqModel(board, extras, teamId);
  const props = { board, extras, model, teamId };
  return (
    <HqPlayerProvider board={board} extras={extras}>
      <div className="space-y-3">
        <HqHeader board={board} model={model} teamId={teamId} setTeamId={setTeamId} updatedAt={data.updatedAt} />
        {tab !== "playoffs" && <TitleRaceStrip board={board} model={model} teamId={teamId} onOpen={() => setTab("playoffs")} />}
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1"><GlobalSearch board={board} /></div>
          <Button size="sm" variant="outline" disabled={refreshing} onClick={refresh}>{refreshing ? "Loading…" : "Reload"}</Button>
          <UpdateValues onDone={refresh} />
        </div>
        <nav className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-1" aria-label="Fantasy HQ sections">
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} className={cn("shrink-0 rounded-full border px-3 py-1 text-xs font-semibold", tab === t.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-1 text-muted-foreground")}>{t.label}</button>
          ))}
          <Link to="/admin/rank-gaps" className="shrink-0 rounded-full border border-border bg-surface-1 px-3 py-1 text-xs font-semibold text-muted-foreground">Rank Gaps ›</Link>
        </nav>
        {tab === "briefing" && <Briefing {...props} go={(t) => setTab(t as Tab)} />}
        {tab === "team" && <MyTeam {...props} />}
        {tab === "trade" && (
          <>
            <ValueBoard board={board} myTeamId={teamId} onAdd={(x) => setPick({ asset: x, n: Date.now() })} />
            <Builder board={board} extras={extras} myTeamId={teamId} preset={preset} pick={pick} />
            <Finder board={board} myTeamId={teamId} />
          </>
        )}
        {tab === "playoffs" && <Playoffs {...props} />}
        {tab === "waivers" && <Waivers {...props} />}
        {tab === "breakouts" && <HqBreakouts {...props} />}
        {tab === "matchup" && <Matchup {...props} />}
        {tab === "league" && <League {...props} history={data.history as never} />}
        {tab === "players" && <Players board={board} extras={extras} teamId={teamId} />}
        {tab === "history" && <History rows={data.history} />}
      </div>
    </HqPlayerProvider>
  );
}

function useTeamsDefault(board: LabBoard, mine?: string) {
  const first = mine ?? board.teams[0]?.id ?? "";
  const [a, setA] = useState(first);
  const [b, setB] = useState(board.teams.find((t) => t.id !== first)?.id ?? "");
  useEffect(() => { if (mine) { setA(mine); setB((cur) => (cur === mine ? board.teams.find((t) => t.id !== mine)?.id ?? "" : cur)); } }, [mine, board]);
  return { a, b, setA, setB };
}

function Builder({ board, extras, myTeamId, preset, pick }: { board: LabBoard; extras?: HqExtras; myTeamId?: string; preset?: Preset; pick?: Pick }) {
  const { a, b, setA, setB } = useTeamsDefault(board, myTeamId);
  const [sendA, setSendA] = useState<string[]>([]);
  const [sendB, setSendB] = useState<string[]>([]);
  const [addA, setAddA] = useState<string[]>([]);
  const [addB, setAddB] = useState<string[]>([]);
  const [playoff, setPlayoff] = useState(true);
  const [saved, setSaved] = useState<Saved[]>([]);
  useEffect(() => {
    try { setSaved(JSON.parse(localStorage.getItem(SAVE_KEY) ?? "[]")); } catch { /* ignore */ }
  }, []);
  useEffect(() => {
    if (!preset) return;
    if (myTeamId) setA(myTeamId);
    setB(preset.b); setSendA(preset.sendA); setSendB(preset.sendB); setAddA([]); setAddB([]);
    window.scrollTo({ top: 400, behavior: "smooth" });
  }, [preset?.n]);
  // "Add to trade" from the value board: my player goes on my side, another
  // team's player switches the partner and goes on theirs, a free agent is a what-if add.
  useEffect(() => {
    if (!pick) return;
    const x = pick.asset;
    const add = (list: string[]) => (list.includes(x.id) ? list : [...list, x.id]);
    if (x.kind === "fa") setAddA((l) => add(l));
    else if (x.teamId === a) setSendA((l) => add(l));
    else if (x.teamId) {
      if (x.teamId !== b) { setB(x.teamId); setSendB([x.id]); setAddB([]); } else setSendB((l) => add(l));
    }
    toast.success(`${x.name} added to the trade`);
    document.getElementById("trade-builder")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [pick?.n]);
  const [dossier, setDossier] = useState<LabAsset | null>(null);
  const [imageOpen, setImageOpen] = useState(false);
  const persist = (next: Saved[]) => { setSaved(next); localStorage.setItem(SAVE_KEY, JSON.stringify(next)); };

  const byId = useMemo(() => new Map(board.assets.map((x) => [x.id, x])), [board]);
  const val = (x: LabAsset) => (playoff ? x.value + x.playoffValue * 0.5 : x.value);
  const result = useMemo(() => grade(board, { a, b, sendA, sendB, addA, addB }, val), [board, a, b, sendA, sendB, addA, addB, playoff]);
  const fas = board.assets.filter((x) => x.kind === "fa").slice(0, 40);

  const toggle = (list: string[], set: (v: string[]) => void, id: string) => set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const load = (s: Saved) => { setA(s.a); setB(s.b); setSendA(s.sendA); setSendB(s.sendB); setAddA(s.addA); setAddB(s.addB); };
  const nameA = board.teams.find((t) => t.id === a)?.name ?? "Team A";
  const nameB = board.teams.find((t) => t.id === b)?.name ?? "Team B";

  return (
    <div id="trade-builder" className="scroll-mt-20 space-y-3">
      <div className="flex items-center justify-between rounded-md border border-border bg-surface-1 px-3 py-2 font-mono text-[10px] uppercase">
        <span className="text-muted-foreground">Week {board.week} · {board.weeksLeft} weeks left · playoffs wk {board.playoffWeeks.join(", ")}</span>
        <label className="flex items-center gap-1.5 font-semibold"><input type="checkbox" checked={playoff} onChange={(e) => setPlayoff(e.target.checked)} /> Playoff weighting</label>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {([
          { id: a, set: (v: string) => { setA(v); setSendA([]); setAddA([]); }, send: sendA, setSend: setSendA, add: addA, setAdd: setAddA, other: b },
          { id: b, set: (v: string) => { setB(v); setSendB([]); setAddB([]); }, send: sendB, setSend: setSendB, add: addB, setAdd: setAddB, other: a },
        ]).map((s, i) => (
          <section key={i} className="panel space-y-2 p-3">
            <select value={s.id} onChange={(e) => s.set(e.target.value)} className="w-full rounded-md border border-border bg-surface-2 px-2 py-1.5 text-sm font-bold">
              {board.teams.filter((t) => t.id !== s.other).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.wins}-{t.losses})</option>)}
            </select>
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Sends</p>
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {board.assets.filter((x) => x.teamId === s.id).map((x) => (
                <AssetRow key={x.id} asset={x} value={val(x)} selected={s.send.includes(x.id)} onClick={() => toggle(s.send, s.setSend, x.id)} />
              ))}
            </div>
            <details>
              <summary className="cursor-pointer text-[11px] font-semibold text-primary">What-if: also add a free agent</summary>
              <div className="mt-1 max-h-48 space-y-1 overflow-y-auto">
                {fas.map((x) => <AssetRow key={x.id} asset={x} value={val(x)} selected={s.add.includes(x.id)} onClick={() => toggle(s.add, s.setAdd, x.id)} />)}
              </div>
            </details>
          </section>
        ))}
      </div>

      {result && (
        <>
          <section className="panel space-y-3 p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[10px] font-bold uppercase text-primary">Verdict</p>
                <p className="text-lg font-extrabold">{result.verdict}{result.favors ? ` · ${result.favors === "a" ? nameA : nameB}` : ""}</p>
                <p className="text-xs text-muted-foreground">{timingLine(nameA, nameB, result.impactA.delta - result.impactB.delta, result.playoffDelta)}</p>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="outline" className="h-8 w-8" aria-label="Save deal" onClick={() => persist([{ id: crypto.randomUUID(), label: `${nameA} ↔ ${nameB} (${result.share.a}/${result.share.b})`, a, b, sendA, sendB, addA, addB }, ...saved].slice(0, 12))}><Bookmark className="h-4 w-4" /></Button>
                <Button size="icon" variant="outline" className="h-8 w-8" aria-label="Save image" onClick={() => setImageOpen(true)}><ImageDown className="h-4 w-4" /></Button>
              </div>
            </div>
            <BalanceMeter nameA={nameA} nameB={nameB} shareA={result.share.a} />
            <div className="grid grid-cols-2 gap-2">
              {[{ n: nameA, s: result.recvA, pct: result.share.a, ids: sendB }, { n: nameB, s: result.recvB, pct: result.share.b, ids: sendA }].map((x) => (
                <div key={x.n} className="rounded-lg bg-surface-2 p-2">
                  <p className="truncate text-xs font-bold">{x.n} receives</p>
                  <div className="my-1 flex -space-x-2">
                    {x.ids.map((id) => byId.get(id)).filter(Boolean).slice(0, 5).map((p) => <Head key={p!.id} asset={p!} size={30} />)}
                  </div>
                  <p className="num text-xl font-black">{x.pct}%</p>
                  <p className="text-[10px] text-muted-foreground">Range {Math.round(x.s.low)}–{Math.round(x.s.high)} · likely {Math.round(x.s.likely)}</p>
                </div>
              ))}
            </div>
            <LensGrid lenses={result.lenses} nameA={nameA} nameB={nameB} />
            <AdminRead result={result} nameA={nameA} nameB={nameB} />
            {extras && <TitleShift board={board} extras={extras} deal={{ a, b, sendA, sendB, addA, addB }} names={{ [a]: nameA, [b]: nameB }} />}
            {result.balance.length > 0 && (
              <div className="space-y-1.5 rounded-md border border-primary/30 bg-primary/10 p-2 text-xs">
                <p className="text-[10px] font-bold uppercase text-primary">Make it fair — {result.balance[0]!.from} adds one of these</p>
                {result.balance.map((o) => (
                  <div key={o.ids.join("+")} className="flex items-center gap-2">
                    <div className="flex -space-x-2">{o.ids.map((id) => byId.get(id)).filter(Boolean).map((p) => <Head key={p!.id} asset={p!} size={26} />)}</div>
                    <span className="min-w-0 flex-1 truncate font-semibold">{o.ids.map((id) => byId.get(id)?.name).join(" + ")}</span>
                    <span className="num text-[10px] text-muted-foreground">{o.diff > 0 ? "+" : ""}{o.diff}%</span>
                    <button className="font-bold text-primary underline" onClick={() => o.fromA ? setSendA([...sendA, ...o.ids]) : setSendB([...sendB, ...o.ids])}>Add</button>
                  </div>
                ))}
              </div>
            )}
            {result.counter && <p className="text-xs text-muted-foreground"><b>Counter-offer helper:</b> if you're {result.counter.team}, ask for {result.counter.names} to even it up.</p>}
          </section>

          <div className="grid gap-3 md:grid-cols-2">
            {[{ n: nameA, imp: result.impactA }, { n: nameB, imp: result.impactB }].map(({ n, imp }) => (
              <section key={n} className="panel space-y-2 p-3 text-xs">
                <p className="text-sm font-bold">{n} — team fit</p>
                <div className="grid grid-cols-3 gap-1.5">
                  <Stat label="Lineup/wk" value={<Delta v={imp.delta} />} />
                  <Stat label="Win %" value={<span>{imp.winAfter}<Delta v={imp.winAfter - imp.winBefore} small /></span>} />
                  <Stat label="Playoff %" value={<span>{imp.oddsAfter}<Delta v={imp.oddsAfter - imp.oddsBefore} small /></span>} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <LineupCol title="Before" rows={imp.before} byId={byId} changed={imp.changedOut} />
                  <LineupCol title="After" rows={imp.after} byId={byId} changed={imp.changedIn} />
                </div>
                {imp.short.length > 0 && <p className="text-warning">Short-handed in week {imp.short.map((s) => `${s.week} (${s.filled}/${s.needed})`).join(", ")}.</p>}
                {imp.scarcity.map((s) => <p key={s} className="text-destructive">{s}</p>)}
              </section>
            ))}
          </div>

          <section className="panel divide-y divide-border">
            <p className="px-3 py-2 text-sm font-bold">Player breakdown</p>
            <p className="px-3 pb-2 text-[10px] text-muted-foreground">Tap a player for the full dossier.</p>
            {[...sendA, ...sendB, ...addA, ...addB].map((id) => byId.get(id)).filter(Boolean).map((x) => <button key={x!.id} className="block w-full text-left hover:bg-surface-2" onClick={() => setDossier(x!)}><Breakdown asset={x!} /></button>)}
          </section>
        </>
      )}

      {result && <TradeImageDialog open={imageOpen} onOpenChange={setImageOpen} filename="trade-lab.png" options={TRADE_IMAGE_OPTIONS}
        build={(on, format) => tradeImageSpec(on, format, { nameA, nameB, result, byId, deal: { sendA, sendB, addA, addB }, val, week: board.week, playoff })} />}
      <Dossier asset={dossier} board={board} onClose={() => setDossier(null)} />
      {saved.length > 0 && (
        <section className="panel divide-y divide-border">
          <p className="px-3 py-2 text-sm font-bold">Saved deals — tap to compare</p>
          {saved.map((s) => {
            const r = grade(board, s, val);
            return (
              <div key={s.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                <button className="min-w-0 flex-1 truncate text-left font-semibold" onClick={() => load(s)}>{s.label}</button>
                <span className="text-muted-foreground">{r ? `${r.verdict} · ${r.share.a}/${r.share.b}` : "—"}</span>
                <button aria-label="Delete" onClick={() => persist(saved.filter((x) => x.id !== s.id))}><Trash2 className="h-3.5 w-3.5 text-muted-foreground" /></button>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}

type Deal = { a: string; b: string; sendA: string[]; sendB: string[]; addA: string[]; addB: string[] };

function grade(board: LabBoard, d: Deal, val: (x: LabAsset) => number) {
  if (!d.a || !d.b || (!d.sendA.length && !d.sendB.length)) return null;
  const byId = new Map(board.assets.map((x) => [x.id, x]));
  // Shared trade engine (same as the public Trade Calculator): consolidation-
  // aware packages, roster-spot cost, one set of verdict thresholds.
  const vals = (ids: string[], k: "low" | "likely" | "high") => ids.map((id) => byId.get(id)).filter((x): x is LabAsset => !!x).map((x) => {
    const v = val(x); return k === "likely" ? v : k === "low" ? v * (x.low / Math.max(1, x.value)) : v * (x.high / Math.max(1, x.value));
  });
  const dealTop = Math.max(0, ...vals([...d.sendA, ...d.sendB], "likely"));
  const limit = rosterCapacity(board.slots);
  const spotCost = (teamId: string, out: string[], incoming: string[]) => {
    const roster = board.assets.filter((x) => x.teamId === teamId && x.kind === "player");
    const keep = roster.filter((x) => !out.includes(x.id)).map(val);
    const added = incoming.map((id) => byId.get(id)).filter((x): x is LabAsset => !!x && x.kind === "player").map(val);
    return Math.max(0, rosterSpotCost([...keep, ...added], limit) - rosterSpotCost(roster.map(val), limit));
  };
  const costA = spotCost(d.a, d.sendA, d.sendB);
  const costB = spotCost(d.b, d.sendB, d.sendA);
  const pack = (ids: string[], cost: number) => ({
    low: Math.max(0, packageValue(vals(ids, "low"), dealTop) - cost),
    likely: Math.max(0, packageValue(vals(ids, "likely"), dealTop) - cost),
    high: Math.max(0, packageValue(vals(ids, "high"), dealTop) - cost),
  });
  const recvA = pack(d.sendB, costA);
  const recvB = pack(d.sendA, costB);
  const deal = readDeal(vals(d.sendA, "likely"), vals(d.sendB, "likely"), { costA, costB });
  const shareA = deal.share.a;
  const verdict = deal.verdict;
  const favors = deal.favors;
  // Admin extra: the same deal read by our model alone and by the market alone.
  const lensRead = (f: (x: LabAsset) => number | null | undefined) => {
    const v = (ids: string[]) => ids.map((id) => byId.get(id)).filter((x): x is LabAsset => !!x).map((x) => Math.max(0, f(x) ?? x.value));
    return readDeal(v(d.sendA), v(d.sendB));
  };
  const modelRead = lensRead((x) => x.model);
  const marketRead = lensRead((x) => x.market);

  const avgLineup = (() => {
    const totals = board.teams.map((t) => bestLineup(board.assets.filter((x) => x.teamId === t.id && x.kind === "player").map((x) => ({ id: x.id, position: x.position, points: x.weekly })), board.slots).total);
    return totals.reduce((a, b) => a + b, 0) / Math.max(1, totals.length);
  })();
  const seeds = [...board.teams].sort((x, y) => x.seed - y.seed);
  const cutoff = seeds[Math.min(seeds.length - 1, board.playoffTeams - 1)];
  const remaining = Math.max(0, board.weeksLeft - board.playoffWeeks.length);
  const cutoffWins = cutoff ? cutoff.wins + remaining * 0.5 : 0;
  const weeks = Object.keys(board.assets.find((x) => x.kind === "player")?.byWeek ?? {}).map(Number);

  const impact = (teamId: string, sent: string[], got: string[], adds: string[]) => {
    const team = board.teams.find((t) => t.id === teamId);
    const rosterBefore = board.assets.filter((x) => x.teamId === teamId && x.kind === "player");
    const rosterAfter = [...rosterBefore.filter((x) => !sent.includes(x.id)), ...[...got, ...adds].map((id) => byId.get(id)!).filter((x) => x && x.kind !== "pick")];
    const lu = (r: LabAsset[]) => bestLineup(r.map((x) => ({ id: x.id, position: x.position, points: x.weekly })), board.slots);
    const before = lu(rosterBefore);
    const after = lu(rosterAfter);
    const winBefore = weeklyWinChance(before.total, avgLineup);
    const winAfter = weeklyWinChance(after.total, avgLineup);
    const wins = team?.wins ?? 0;
    const scarcity: string[] = [];
    for (const s of board.slots.filter((x) => ["QB", "RB", "WR", "TE"].includes(x.slot))) {
      const cnt = (r: { slot: string }[]) => r.filter((x) => x.slot === s.slot).length;
      const prem = scarcityPremium(cnt(before.starters), cnt(after.starters), s.count);
      if (prem > 0) scarcity.push(`Can't fill every ${s.slot} slot after this — thin-position penalty of ${Math.round(prem * 100)}%.`);
    }
    const beforeIds = new Set(before.starters.map((x) => x.id));
    const afterIds = new Set(after.starters.map((x) => x.id));
    const playoffPts = (r: LabAsset[]) => board.playoffWeeks.reduce((s, w) => s + bestLineup(r.map((x) => ({ id: x.id, position: x.position, points: x.byWeek[w] ?? 0 })), board.slots).total, 0);
    return {
      delta: Math.round((after.total - before.total) * 10) / 10,
      winBefore, winAfter,
      oddsBefore: playoffOdds(wins, remaining, winBefore, cutoffWins),
      oddsAfter: playoffOdds(wins, remaining, winAfter, cutoffWins),
      before: before.starters, after: after.starters,
      changedOut: new Set([...beforeIds].filter((id) => !afterIds.has(id))),
      changedIn: new Set([...afterIds].filter((id) => !beforeIds.has(id))),
      short: shortWeeks(rosterAfter, board.slots, weeks).filter((s) => !shortWeeks(rosterBefore, board.slots, [s.week]).length),
      scarcity,
      playoffGain: playoffPts(rosterAfter) - playoffPts(rosterBefore),
    };
  };
  const impactA = impact(d.a, d.sendA, d.sendB, d.addA);
  const impactB = impact(d.b, d.sendB, d.sendA, d.addB);

  // Balance: the side receiving less gets one more piece from the other roster.
  const gap = Math.abs(recvA.likely - recvB.likely);
  const shortA = recvA.likely < recvB.likely; // A receives less → B adds
  const fromTeam = shortA ? d.b : d.a;
  const used = new Set([...d.sendA, ...d.sendB]);
  const candidates = board.assets.filter((x) => x.teamId === fromTeam && !used.has(x.id) && x.position !== "K" && x.position !== "DEF").map((x) => ({ id: x.id, value: val(x) }));
  const pick = verdict === "Fair" ? null : makeItFair(gap, candidates);
  const nameOf = (id: string) => board.teams.find((t) => t.id === id)?.name ?? "Team";
  const fair = pick ? { id: pick.id, fromA: !shortA, from: nameOf(fromTeam), to: nameOf(shortA ? d.a : d.b) } : null;
  const counterPkgs = verdict === "Fair" ? [] : findPackages(gap, candidates, 1);
  const counter = counterPkgs[0] ? { team: nameOf(shortA ? d.a : d.b), names: counterPkgs[0].ids.map((id) => byId.get(id)?.name).join(" + ") } : null;

  const assetsOf = (ids: string[]) => ids.map((id) => byId.get(id)).filter((x): x is LabAsset => !!x);
  const lenses = dealLenses(assetsOf(d.sendB), assetsOf(d.sendA));
  const balance = verdict === "Fair" ? [] : balanceOptions(gap, candidates, 3).map((o) => ({ ...o, fromA: !shortA, from: nameOf(fromTeam) }));
  // Admin extra: would they say yes? Value share they see + their lineup change.
  const accept = {
    a: acceptChance({ theirShare: shareA, theirLineupDelta: impactA.delta }),
    b: acceptChance({ theirShare: 100 - shareA, theirLineupDelta: impactB.delta }),
  };
  return {
    lenses, balance,
    recvA, recvB, share: { a: shareA, b: 100 - shareA }, verdict, favors, impactA, impactB, fair, counter,
    playoffDelta: Math.round((impactA.playoffGain - impactB.playoffGain) * 10) / 10,
    modelRead, marketRead, accept, spot: { a: Math.round(costA), b: Math.round(costB) },
  };
}

function Delta({ v, small }: { v: number; small?: boolean }) {
  const r = Math.round(v * 10) / 10;
  return <span className={cn(small ? "ml-1 text-[10px]" : "", r > 0 ? "text-success" : r < 0 ? "text-destructive" : "text-muted-foreground")}>{r > 0 ? "+" : ""}{r}</span>;
}

function TrendIcon({ t }: { t: LabAsset["trend"] }) {
  if (t === "up") return <ArrowUp className="h-3 w-3 text-success" />;
  if (t === "down") return <ArrowDown className="h-3 w-3 text-destructive" />;
  return <ArrowRight className="h-3 w-3 text-muted-foreground" />;
}

function GradeChip({ value }: { value: number }) {
  const g = tradeValueGrade(value);
  return <span className={cn("num inline-flex h-7 min-w-8 items-center justify-center rounded-md border px-1.5 text-xs font-black", valueGradeTone(g))}>{g}</span>;
}

function AssetRow({ asset, value, selected, onClick }: { asset: LabAsset; value: number; selected: boolean; onClick: () => void }) {
  return (
    <button onClick={onClick} className={cn("flex w-full items-center gap-2 rounded-md border px-2 py-1 text-left", selected ? "border-primary bg-primary/10" : "border-transparent hover:bg-surface-2")}>
      <GradeChip value={value} />
      <Head asset={asset} size={28} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1 truncate text-xs font-semibold">{asset.name}<TrendIcon t={asset.trend} />{asset.injury && <span className="text-[9px] text-destructive">{asset.injury}</span>}</span>
        <span className="block text-[10px] text-muted-foreground">{asset.position} {asset.nflTeam} {asset.kind !== "pick" && `· ${asset.weekly}/wk`}</span>
      </span>
      {asset.signal && <span className={cn("rounded px-1 text-[9px] font-bold uppercase", asset.signal === "sell-high" ? "bg-warning/15 text-warning" : "bg-success/15 text-success")}>{asset.signal === "sell-high" ? "Sell high" : "Buy low"}</span>}
      {selected && <X className="h-3 w-3 text-primary" />}
    </button>
  );
}

function LineupCol({ title, rows, byId, changed }: { title: string; rows: { slot: string; id: string; points: number }[]; byId: Map<string, LabAsset>; changed: Set<string> }) {
  return (
    <div>
      <p className="text-[10px] font-bold uppercase text-muted-foreground">{title}</p>
      {rows.map((r) => (
        <p key={r.slot + r.id} className={cn("flex justify-between gap-1 truncate text-[11px]", changed.has(r.id) && "font-bold text-primary")}>
          <span className="truncate"><span className="text-muted-foreground">{r.slot} </span>{byId.get(r.id)?.name.split(" ").slice(-1)[0]}</span><span className="num">{r.points}</span>
        </p>
      ))}
    </div>
  );
}

function Breakdown({ asset }: { asset: LabAsset }) {
  return (
    <div className="space-y-1 px-3 py-2 text-xs">
      <div className="flex items-center gap-2">
        <GradeChip value={asset.value} />
        <span className="flex-1 font-bold">{asset.name} <span className="font-normal text-muted-foreground">{asset.position} {asset.nflTeam}</span></span>
        <span className="text-[10px] text-muted-foreground">Range {tradeValueGrade(asset.low)}–{tradeValueGrade(asset.high)}</span>
      </div>
      {asset.kind !== "pick" && (
        <div className="grid grid-cols-3 gap-1 text-[10px] text-muted-foreground sm:grid-cols-6">
          <span>Season value <b className="text-foreground">{asset.value}</b></span>
          <span>Now <b className="text-foreground">{asset.nowValue ?? "—"}</b></span>
          <span>Rest of season <b className="text-foreground">{asset.rosValue ?? "—"}</b></span>
          <span>Schedule rank <b className="text-foreground">{asset.sosRank ?? "—"}</b></span>
          <span>Playoff value <b className="text-foreground">{asset.playoffValue}</b></span>
          <span>PPG <b className="text-foreground">{asset.ppg ?? "—"}</b></span>
          <span className="flex items-center gap-0.5">Usage <TrendIcon t={asset.trend} /> <b className="text-foreground">{asset.usage.join("·") || "—"}</b></span>
          <span>Injury risk <b className={cn(asset.injuryRisk === "high" ? "text-destructive" : asset.injuryRisk === "medium" ? "text-warning" : "text-success")}>{asset.injuryRisk}</b></span>
          <span>Next matchup <b className="text-foreground">{asset.schedule}</b></span>
          <span>Workload share <b className="text-foreground">{asset.roleShare === null ? "—" : `${Math.round(asset.roleShare * 100)}%`}</b></span>
          <span>Points left <b className="text-foreground">{asset.expectedPoints || "—"}</b></span>
          <span className="col-span-3">Model rank {asset.modelRank ?? "—"} · Market rank {asset.marketRank ?? "—"}{asset.signal && ` → ${asset.signal === "sell-high" ? "market likes him more than we do (sell high)" : "market is lower than our model (buy low)"}`}</span>
        </div>
      )}
    </div>
  );
}

function Finder({ board, myTeamId }: { board: LabBoard; myTeamId?: string }) {
  const { a, b, setA, setB } = useTeamsDefault(board, myTeamId);
  const [target, setTarget] = useState("");
  const byId = new Map(board.assets.map((x) => [x.id, x]));
  const t = byId.get(target);
  const pkgs = t ? findPackages(t.value, board.assets.filter((x) => x.teamId === a).map((x) => ({ id: x.id, value: x.value })), 6) : [];
  return (
    <section className="panel space-y-2 p-3 text-xs">
      <p className="text-sm font-bold">Who do you want?</p>
      <div className="grid grid-cols-2 gap-2">
        <select value={a} onChange={(e) => setA(e.target.value)} className="rounded-md border border-border bg-surface-2 px-2 py-1.5">{board.teams.map((x) => <option key={x.id} value={x.id}>From: {x.name}</option>)}</select>
        <select value={b} onChange={(e) => { setB(e.target.value); setTarget(""); }} className="rounded-md border border-border bg-surface-2 px-2 py-1.5">{board.teams.filter((x) => x.id !== a).map((x) => <option key={x.id} value={x.id}>Target team: {x.name}</option>)}</select>
      </div>
      <select value={target} onChange={(e) => setTarget(e.target.value)} className="w-full rounded-md border border-border bg-surface-2 px-2 py-1.5">
        <option value="">Pick a player…</option>
        {board.assets.filter((x) => x.teamId === b).map((x) => <option key={x.id} value={x.id}>{x.name} ({x.position}) — {tradeValueGrade(x.value)}</option>)}
      </select>
      {t && (pkgs.length ? pkgs.map((p, i) => (
        <div key={i} className="flex justify-between rounded-md bg-surface-2 px-2 py-1.5">
          <span>{p.ids.map((id) => byId.get(id)?.name).join(" + ")}</span>
          <span className={cn("num", p.diff >= 0 ? "text-success" : "text-warning")}>{p.diff > 0 ? "+" : ""}{p.diff}%</span>
        </div>
      )) : <p className="text-muted-foreground">No realistic package within 12% on this roster.</p>)}
    </section>
  );
}

function History({ rows }: { rows: { id: string; date: string | null; a: { team: string; received: string[]; value: number }; b: { team: string; received: string[]; value: number }; winner: string | null }[] }) {
  if (!rows.length) return <p className="panel p-4 text-sm text-muted-foreground">No completed Big Balls trades yet.</p>;
  return (
    <section className="panel divide-y divide-border">
      <p className="px-3 py-2 text-sm font-bold">Past trades, re-graded with today's values</p>
      {rows.map((r) => (
        <div key={r.id} className="space-y-0.5 px-3 py-2 text-xs">
          <p className="font-bold">{r.winner ? `${r.winner} won it` : "Still even"} <span className="font-normal text-muted-foreground">· {r.date ? new Date(r.date).toLocaleDateString() : ""}</span></p>
          <p><b>{r.a.team}</b> got {r.a.received.join(", ") || "—"} <span className="text-muted-foreground">({r.a.value})</span></p>
          <p><b>{r.b.team}</b> got {r.b.received.join(", ") || "—"} <span className="text-muted-foreground">({r.b.value})</span></p>
        </div>
      ))}
    </section>
  );
}

const TRADE_IMAGE_OPTIONS = [
  { key: "names", label: "Team names", on: true },
  { key: "photos", label: "Player photos", on: true },
  { key: "grades", label: "Value grades", on: true },
  { key: "ranges", label: "Grade ranges", on: false },
  { key: "split", label: "Value split % and bar", on: true },
  { key: "timing", label: "Now vs playoffs line", on: true },
  { key: "lenses", label: "This week / ROS / playoffs / overall", on: true },
  { key: "fit", label: "Team fit (lineup, win %, playoff %)", on: true },
  { key: "fair", label: "Make-it-fair suggestion", on: false },
  { key: "flags", label: "Short-handed / thin-position flags", on: false },
];

function tradeImageSpec(on: Partial<Record<"names" | "photos" | "grades" | "ranges" | "split" | "timing" | "lenses" | "fit" | "fair" | "flags", boolean>>, format: "post" | "story", x: {
  nameA: string; nameB: string; result: NonNullable<ReturnType<typeof grade>>; byId: Map<string, LabAsset>;
  deal: { sendA: string[]; sendB: string[]; addA: string[]; addB: string[] }; val: (a: LabAsset) => number; week: number; playoff: boolean;
}): TradeCardSpec {
  const { result: r, byId } = x;
  const A = on.names ? x.nameA : "Team A", B = on.names ? x.nameB : "Team B";
  const players = (ids: string[], fa = false) => ids.map((id) => byId.get(id)).filter((a): a is LabAsset => !!a).map((a) => ({
    name: a.name,
    meta: a.kind === "pick" ? "Draft pick" : `${a.position}${a.nflTeam ? ` · ${a.nflTeam}` : ""}${fa ? " · FA add" : ""}`,
    photos: on.photos && a.kind !== "pick" ? playerPhotoSources({ headshot: a.headshot, pos: a.position, team: a.nflTeam }) : [],
    grade: on.grades ? gradeOf(x.val(a)) : null,
    note: on.ranges ? `range ${gradeOf(a.low)}–${gradeOf(a.high)}` : a.injury && !/^(active|healthy)?$/i.test(a.injury) ? a.injury : undefined,
  }));
  const winner = r.favors;
  const sides: [TradeCardSide, TradeCardSide] = [
    { label: "Receives", sub: A, players: [...players(x.deal.sendB), ...players(x.deal.addA, true)], pct: on.split ? r.share.a : null, winner: winner === "a" },
    { label: "Receives", sub: B, players: [...players(x.deal.sendA), ...players(x.deal.addB, true)], pct: on.split ? r.share.b : null, winner: winner === "b" },
  ];
  const better = (a: number, b: number) => (Math.abs(a - b) < 0.05 ? null : a > b ? "a" as const : "b" as const);
  const sign = (n: number) => `${n > 0 ? "+" : ""}${Math.round(n * 10) / 10}`;
  const stats = [
    ...(on.lenses ? r.lenses.map((l) => ({ label: l.label, a: `${l.shareA}%`, b: `${100 - l.shareA}%`, better: l.edge })) : []),
    ...(on.fit ? [
      { label: "Lineup pts / wk", a: sign(r.impactA.delta), b: sign(r.impactB.delta), better: better(r.impactA.delta, r.impactB.delta) },
      { label: "Playoff odds", a: `${r.impactA.oddsAfter}% (${sign(r.impactA.oddsAfter - r.impactA.oddsBefore)})`, b: `${r.impactB.oddsAfter}% (${sign(r.impactB.oddsAfter - r.impactB.oddsBefore)})`, better: better(r.impactA.oddsAfter - r.impactA.oddsBefore, r.impactB.oddsAfter - r.impactB.oddsBefore) },
    ] : []),
  ];
  const notes: string[] = [];
  if (on.timing) notes.push(timingLine(A, B, r.impactA.delta - r.impactB.delta, r.playoffDelta));
  if (on.fair && r.balance[0]) notes.push(`Make it fair: ${on.names ? r.balance[0].from : "the other side"} adds ${r.balance[0].ids.map((id) => byId.get(id)?.name).join(" + ")}.`);
  if (on.flags) for (const imp of [r.impactA, r.impactB]) { notes.push(...imp.scarcity); if (imp.short.length) notes.push(`Short-handed in week ${imp.short.map((s) => s.week).join(", ")}.`); }
  const fav = r.favors === "a" ? A : r.favors === "b" ? B : null;
  return {
    kicker: `Trade Lab · Week ${x.week}${x.playoff ? " · playoff weighted" : ""}`,
    verdict: r.verdict,
    headline: fav ? `${fav} gets the better end` : "Even deal — both sides win",
    sides, showBar: !!on.split, stats, notes: notes.slice(0, 4), footer: "bbsports.app", format,
  };
}

/** Pulls every source fresh (injuries, last week's stats, advanced usage, projections, rankings, grades), one step per request. */
function UpdateValues({ onDone }: { onDone: () => void }) {
  const run = useServerFn(runHqUpdateStep);
  const [at, setAt] = useState<number | null>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const go = async () => {
    setFailed([]);
    const bad: string[] = [];
    for (let i = 0; i < HQ_UPDATE_STEPS.length; i++) {
      setAt(i);
      try { await run({ data: { step: HQ_UPDATE_STEPS[i]!.id } }); } catch { bad.push(HQ_UPDATE_STEPS[i]!.label); }
    }
    setAt(null);
    setFailed(bad);
    onDone();
    if (bad.length) toast.error(`Updated, but these didn't refresh: ${bad.join(", ")}`);
    else toast.success("Values updated with the latest stats, injuries and projections.");
  };
  const busy = at !== null;
  return (
    <div className="relative">
      <Button size="sm" disabled={busy} onClick={() => void go()}>
        {busy ? `Updating ${at! + 1}/${HQ_UPDATE_STEPS.length}…` : "Update values"}
      </Button>
      {busy && <p className="absolute right-0 top-full z-10 mt-1 whitespace-nowrap rounded-md border border-border bg-surface-1 px-2 py-1 text-[11px] text-muted-foreground shadow">{HQ_UPDATE_STEPS[at!]!.label}…</p>}
      {!busy && failed.length > 0 && <span className="sr-only">Some steps failed</span>}
    </div>
  );
}

function Head({ asset, size }: { asset: LabAsset; size: number }) {
  const style = { width: size, height: size };
  return asset.headshot
    ? <img decoding="async" src={asset.headshot} alt="" loading="lazy" style={style} className="shrink-0 rounded-full border-2 border-surface-1 bg-surface-3 object-cover" />
    : <span style={style} className="flex shrink-0 items-center justify-center rounded-full border-2 border-surface-1 bg-surface-3 text-[9px] font-bold">{asset.kind === "pick" ? "PK" : asset.position}</span>;
}

function BalanceMeter({ nameA, nameB, shareA }: { nameA: string; nameB: string; shareA: number }) {
  return (
    <div>
      <div className="relative h-3 overflow-hidden rounded-full bg-surface-3">
        <div className="absolute inset-y-0 left-0 bg-primary transition-all" style={{ width: `${shareA}%` }} />
        <div className="absolute inset-y-0 left-[45%] w-[10%] border-x border-background/60 bg-success/25" aria-hidden />
        <div className="absolute inset-y-[-2px] left-1/2 w-0.5 bg-foreground" aria-hidden />
      </div>
      <div className="mt-1 flex justify-between text-[10px] font-semibold text-muted-foreground">
        <span className="truncate">{nameA} gets {shareA}%</span><span className="text-success">fair zone</span><span className="truncate">{nameB} gets {100 - shareA}%</span>
      </div>
    </div>
  );
}

/**
 * Admin-only read on a deal: the same trade judged by our model alone and by
 * the market alone (where they split is where an edge lives), how likely each
 * manager is to accept, and any forced-drop cost. The public calculator shows
 * the blended verdict only.
 */
function AdminRead({ result, nameA, nameB }: { result: NonNullable<ReturnType<typeof grade>>; nameA: string; nameB: string }) {
  const who = (f: "a" | "b" | null) => (f === "a" ? nameA : f === "b" ? nameB : "Even");
  const split = result.modelRead.favors !== result.marketRead.favors;
  return (
    <div className="space-y-1.5 rounded-md border border-border bg-surface-2 p-2 text-xs">
      <p className="text-[10px] font-bold uppercase text-muted-foreground">Admin read</p>
      <div className="grid grid-cols-2 gap-1.5">
        <div><p className="text-[10px] text-muted-foreground">Our model alone</p><p className="font-bold">{result.modelRead.verdict} · {who(result.modelRead.favors)}</p><p className="num text-[10px] text-muted-foreground">{result.modelRead.share.a}/{result.modelRead.share.b}</p></div>
        <div><p className="text-[10px] text-muted-foreground">Market alone</p><p className="font-bold">{result.marketRead.verdict} · {who(result.marketRead.favors)}</p><p className="num text-[10px] text-muted-foreground">{result.marketRead.share.a}/{result.marketRead.share.b}</p></div>
      </div>
      {split && <p className="text-[11px] font-semibold text-primary">Model and market disagree on who wins: that gap is the edge — the market side is what most managers will believe.</p>}
      <div className="grid grid-cols-2 gap-1.5">
        <div><p className="text-[10px] text-muted-foreground">{nameA} says yes</p><p className="num font-bold">~{result.accept.a}%</p></div>
        <div><p className="text-[10px] text-muted-foreground">{nameB} says yes</p><p className="num font-bold">~{result.accept.b}%</p></div>
      </div>
      {(result.spot.a > 0 || result.spot.b > 0) && <p className="text-[11px] text-muted-foreground">Forced-drop cost counted: {result.spot.a > 0 ? `${nameA} −${result.spot.a}` : ""}{result.spot.a > 0 && result.spot.b > 0 ? " · " : ""}{result.spot.b > 0 ? `${nameB} −${result.spot.b}` : ""} trade points.</p>}
    </div>
  );
}

function LensGrid({ lenses, nameA, nameB }: { lenses: ReturnType<typeof dealLenses>; nameA: string; nameB: string }) {
  return (
    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
      {lenses.map((l) => (
        <div key={l.key} className="rounded-md border border-border bg-surface-2 p-2" title={l.hint}>
          <p className="text-[10px] font-bold uppercase text-muted-foreground">{l.label}</p>
          <p className={cn("truncate text-xs font-extrabold", l.edge ? "text-primary" : "text-foreground")}>{l.edge === "a" ? nameA : l.edge === "b" ? nameB : "Even"}</p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3"><div className="h-full bg-primary" style={{ width: `${l.shareA}%` }} /></div>
          <p className="num mt-0.5 text-[10px] text-muted-foreground">{l.a} vs {l.b}</p>
        </div>
      ))}
    </div>
  );
}

function Dossier({ asset, board, onClose }: { asset: LabAsset | null; board: LabBoard; onClose: () => void }) {
  const g = asset ? tradeValueGrade(asset.value) : 0;
  const weeks = asset ? Object.entries(asset.byWeek).map(([w, p]) => ({ w: Number(w), p })).sort((a, b) => a.w - b.w) : [];
  const peak = Math.max(1, ...weeks.map((x) => x.p));
  const recent = asset?.recent ?? [];
  const rPeak = Math.max(1, ...recent);
  return (
    <Sheet open={!!asset} onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto pb-[max(1rem,env(safe-area-inset-bottom))]">
        {asset && (
          <div className="space-y-3 text-xs">
            <SheetHeader className="text-left">
              <div className="flex items-center gap-3">
                <Head asset={asset} size={56} />
                <div className="min-w-0 flex-1">
                  <SheetTitle className="truncate">{asset.name}</SheetTitle>
                  <p className="text-muted-foreground">{asset.position} {asset.nflTeam}{asset.injury && <span className="text-destructive"> · {asset.injury}</span>}</p>
                </div>
                <div className="text-right"><GradeChip value={asset.value} /><p className="mt-0.5 text-[9px] font-bold uppercase text-muted-foreground">{valueGradeTier(g)}</p></div>
              </div>
            </SheetHeader>
            <div className="grid grid-cols-4 gap-1.5">
              <Stat label="This week" value={asset.nowPoints ?? asset.weekly} />
              <Stat label="Per week" value={asset.weekly} />
              <Stat label="Pts left" value={asset.expectedPoints || "—"} />
              <Stat label="Range" value={`${tradeValueGrade(asset.low)}–${tradeValueGrade(asset.high)}`} />
            </div>
            {weeks.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">Remaining weeks (gold = fantasy playoffs)</p>
                <div className="flex h-24 items-end gap-1">
                  {weeks.map((x) => {
                    const slate = asset.slate?.find((s) => s.week === x.w);
                    const po = board.playoffWeeks.includes(x.w);
                    return (
                      <div key={x.w} className="flex flex-1 flex-col items-center gap-0.5" title={slate?.opp ? `vs ${slate.opp}, rank ${slate.rank ?? "—"}` : "Bye/out"}>
                        <span className="num text-[9px]">{x.p ? Math.round(x.p) : "–"}</span>
                        <div className={cn("w-full rounded-t", po ? "bg-dynasty" : "bg-primary/70", !x.p && "bg-destructive/30")} style={{ height: `${Math.max(4, (x.p / peak) * 64)}px` }} />
                        <span className="text-[9px] text-muted-foreground">{x.w}</span>
                        <span className="max-w-full truncate text-[8px] text-muted-foreground">{slate?.opp ?? "BYE"}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            {recent.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">Last {recent.length} games</p>
                <div className="flex h-14 items-end gap-1">
                  {recent.map((p, i) => <div key={i} className="flex flex-1 flex-col items-center"><span className="num text-[9px]">{p}</span><div className="w-full rounded-t bg-surface-3" style={{ height: `${Math.max(3, (p / rPeak) * 36)}px` }} /></div>)}
                </div>
              </div>
            )}
            {asset.factors && asset.factors.length > 0 && (
              <div>
                <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">What moves his value</p>
                <div className="space-y-1">
                  {asset.factors.map((f) => (
                    <div key={f.key} className="flex items-center gap-2">
                      <span className={cn("num w-12 shrink-0 text-right font-bold", f.pct > 0 ? "text-success" : f.pct < 0 ? "text-destructive" : "text-muted-foreground")}>{f.pct > 0 ? "+" : ""}{f.pct}%</span>
                      <span className="min-w-0"><b>{f.label}</b> <span className="text-muted-foreground">{f.note}</span></span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <p className="rounded-md bg-surface-2 p-2">Floor / ceiling <b>{asset.floor ?? "—"} / {asset.ceiling ?? "—"}</b></p>
              <p className="rounded-md bg-surface-2 p-2">Boom / bust <b>{asset.boomRate == null ? "—" : `${Math.round(asset.boomRate * 100)}%`} / {asset.bustRate == null ? "—" : `${Math.round(asset.bustRate * 100)}%`}</b></p>
              <p className="rounded-md bg-surface-2 p-2">Workload share <b>{asset.roleShare == null ? "—" : `${Math.round(asset.roleShare * 100)}%`}</b> <TrendIcon t={asset.trend} /></p>
              <p className="rounded-md bg-surface-2 p-2">Schedule rank <b>{asset.sosRank ?? "—"}</b> <span className="text-muted-foreground">(1 = easiest)</span></p>
              <p className="col-span-2 rounded-md bg-surface-2 p-2">Model #{asset.modelRank ?? "—"} vs market #{asset.marketRank ?? "—"}{asset.signal ? ` — ${asset.signal === "sell-high" ? "the market likes him more than we do: sell high" : "the market is lower than our model: buy low"}` : " — model and market agree"}</p>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function TitleShift({ board, extras, deal, names }: { board: LabBoard; extras: HqExtras; deal: Deal; names: Record<string, string> }) {
  // The two 1,500-season runs are deferred a beat so taps stay instant.
  const key = JSON.stringify(deal);
  const [rows, setRows] = useState<ReturnType<typeof tradeOddsShift> | null>(null);
  useEffect(() => {
    setRows(null);
    const t = setTimeout(() => { try { setRows(tradeOddsShift(board, extras, deal)); } catch { setRows([]); } }, 250);
    return () => clearTimeout(t);
  }, [key, board, extras]);
  return (
    <div className="rounded-md border border-dynasty/40 bg-dynasty/10 p-2 text-xs">
      <p className="text-[10px] font-bold uppercase text-dynasty">Title odds shift · 1,500 simulated seasons each way</p>
      {!rows ? <p className="mt-1 animate-pulse text-muted-foreground">Simulating the rest of the season…</p> : rows.length === 0 ? <p className="mt-1 text-muted-foreground">Schedule not available yet.</p> : (
        <div className="mt-1 grid grid-cols-2 gap-2">
          {rows.map((r) => (
            <div key={r.teamId}>
              <p className="truncate font-bold">{names[r.teamId] ?? "Team"}</p>
              <p>🏆 {r.titleBefore}% → <b>{r.titleAfter}%</b><Delta v={r.titleAfter - r.titleBefore} small /></p>
              <p className="text-muted-foreground">Playoffs {r.playoffBefore}% → <b className="text-foreground">{r.playoffAfter}%</b><Delta v={r.playoffAfter - r.playoffBefore} small /></p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
