import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { ComboScatter } from "@/components/charts/combo-scatter";

export const Route = createFileRoute("/lab/leaders")({
  head: () => ({
    meta: [
      { title: "Usage & Advanced Leaders — Lab | BB Sports" },
      { name: "description", content: "Targets, WOPR, EPA, efficiency and custom stat combos — weekly and season leaders." },
      { property: "og:title", content: "Usage & Advanced Leaders — Lab" },
      { property: "og:description", content: "Targets, WOPR, EPA, efficiency and custom stat combos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeadersPage,
});

function useBoard() {
  const lab = useLab();
  const intel = useLabIntel();
  return { ...lab, intel: intel.data ?? null, loading: lab.poolLoading || !lab.pool || intel.isLoading };
}

const ALL_STATS = Object.keys(B.LEADER_META) as B.LeaderStat[];
const GROUPS: B.LeaderGroup[] = ["Usage", "Efficiency", "Next Gen", "Passing"];
const winLabel = (win: B.LeaderWindow, last: number | null | undefined) => (win === 1 ? `week ${last ?? "—"}` : win === 3 ? "last 3 games" : "season");

function LeadersPage() {
  const { pool, intel, loading } = useBoard();
  const [mode, setMode] = useState<"single" | "combo">("single");
  const [group, setGroup] = useState<B.LeaderGroup>("Usage");
  const [stat, setStat] = useState<B.LeaderStat>("tgt");
  const [combo, setCombo] = useState<B.LeaderStat[]>(["tgtShare", "snap"]);
  const [win, setWin] = useState<B.LeaderWindow>(0);
  const [pos, setPos] = useState("ALL");

  const rows = useMemo(() => {
    if (mode !== "single" || !pool) return [];
    const list = B.leaders(pool.players, intel, stat, win, pos);
    return B.LEADER_META[stat].total ? [...list].sort((a, b) => b.perGame - a.perGame) : list;
  }, [mode, pool, intel, stat, win, pos]);
  const comboRows = useMemo(() => (mode === "combo" && pool ? B.comboLeaders(pool.players, intel, combo, win, pos) : []), [mode, pool, intel, combo, win, pos]);

  if (loading) return <Loading />;
  const meta = B.LEADER_META[stat];
  const show = (r: (typeof rows)[number]) => (meta.total ? r.perGame : r.value);
  const top = rows[0] ? Math.abs(show(rows[0])) || 1 : 1;
  const toggle = (s: B.LeaderStat) => setCombo((c) => (c.includes(s) ? c.filter((x) => x !== s) : c.length >= 4 ? c : [...c, s]));

  const blurb = mode === "single"
    ? `${meta.label} — ${winLabel(win, intel?.lastWeek)}. ${meta.hint} ${meta.total ? "Ranked per game, totals in the bar." : meta.ratio ? "Minimum volume applies." : ""}`
    : `Pick 2–4 stats. Each becomes a percentile vs. the field (${winLabel(win, intel?.lastWeek)}), and the combo score is their average out of 100.`;

  return (
    <ToolPage title="Leaders" blurb={blurb}
      chips={<>
        <Chip active={mode === "single"} onClick={() => setMode("single")}>One stat</Chip>
        <Chip active={mode === "combo"} onClick={() => setMode("combo")}>Combine stats</Chip>
        <span className="mx-1 w-px shrink-0 bg-border" />
        {GROUPS.map((g) => <Chip key={g} active={group === g} onClick={() => setGroup(g)}>{g}</Chip>)}
      </>}>
      <div className="mb-2 flex gap-1.5 overflow-x-auto">
        {ALL_STATS.filter((s) => B.LEADER_META[s].group === group).map((s) => (
          <Chip key={s} active={mode === "single" ? stat === s : combo.includes(s)} onClick={() => (mode === "single" ? setStat(s) : toggle(s))}>{B.LEADER_META[s].label}</Chip>
        ))}
      </div>

      {mode === "combo" && (
        <div className="mb-2 space-y-2">
          <div className="flex gap-1.5 overflow-x-auto">
            {B.COMBO_PRESETS.map((p) => (
              <button key={p.label} type="button" onClick={() => setCombo(p.stats)} title={p.hint}
                className="shrink-0 rounded-md border border-lab/40 bg-lab/10 px-2 py-1 text-[11px] font-semibold text-foreground">{p.label}</button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] uppercase text-muted-foreground">Combo</span>
            {combo.map((s) => (
              <button key={s} type="button" onClick={() => toggle(s)} className="flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px]">
                {B.LEADER_META[s].label}<X className="h-3 w-3 text-muted-foreground" />
              </button>
            ))}
            {combo.length < 2 && <span className="text-[11px] text-muted-foreground">add another stat above</span>}
          </div>
        </div>
      )}

      <div className="mb-3 flex gap-1.5 overflow-x-auto">
        <Chip active={win === 0} onClick={() => setWin(0)}>Season</Chip><Chip active={win === 3} onClick={() => setWin(3)}>Last 3</Chip><Chip active={win === 1} onClick={() => setWin(1)}>Last week</Chip>
        <span className="mx-1 w-px shrink-0 bg-border" />
        <PosChips value={pos} onChange={setPos} options={["ALL", "QB", "RB", "WR", "TE"]} />
      </div>

      {mode === "single" ? (
        !rows.length ? <Empty>No qualified players for this stat and window.</Empty> : (
          <Card>
            <div className="divide-y divide-border">{rows.map((r, i) => (
              <div key={r.player.id} className="py-1">
                <div className="flex items-center gap-1"><RankNum n={i + 1} /><div className="min-w-0 flex-1"><PlayerLine p={r.player}
                  sub={`${r.player.pos} · ${r.player.team} · ${r.games}g · ${r.ppg} PPR/g`}
                  right={<span className="text-right"><span className="flex items-center justify-end gap-1 font-display text-lg leading-none tabular-nums">{show(r)}{r.trend !== null && Math.abs(r.trend) >= (meta.ratio ? 0.1 : 0.5) && (r.trend > 0 ? <ArrowUp className="h-3.5 w-3.5 text-success" /> : <ArrowDown className="h-3.5 w-3.5 text-destructive" />)}</span><span className="text-[9px] uppercase text-muted-foreground">{meta.total ? `${meta.unit}/g` : meta.unit}</span></span>} /></div></div>
                <div className="ml-7 flex items-center gap-2">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-lab" style={{ width: `${Math.max(4, (Math.max(0, show(r)) / top) * 100)}%` }} /></span>
                  <span className="w-16 text-right text-[10px] tabular-nums text-muted-foreground">{meta.total ? `${r.value} tot` : ""}{r.trend !== null ? ` ${r.trend > 0 ? "+" : ""}${r.trend}` : ""}</span>
                </div>
              </div>
            ))}</div>
          </Card>
        )
      ) : combo.length < 2 ? <Empty>Pick at least two stats to combine.</Empty> : !comboRows.length ? <Empty>No player has all of these stats in this window.</Empty> : (
        <>
        <Card>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Map · top-right is strong in both</p>
          <ComboScatter xLabel={B.LEADER_META[combo[0]!].label} yLabel={B.LEADER_META[combo[1]!].label}
            points={comboRows.slice(0, 60).flatMap((r, i) => {
              const a = r.parts.find((p) => p.stat === combo[0]); const b = r.parts.find((p) => p.stat === combo[1]);
              return a && b ? [{ id: r.player.id, name: r.player.name, x: a.pct, y: b.pct, xRaw: a.value, yRaw: b.value, top: i < 5 }] : [];
            })} />
        </Card>
        <div className="h-2" />
        <Card>
          <div className="divide-y divide-border">{comboRows.map((r, i) => (
            <div key={r.player.id} className="py-1.5">
              <div className="flex items-center gap-1"><RankNum n={i + 1} /><div className="min-w-0 flex-1"><PlayerLine p={r.player}
                sub={`${r.player.pos} · ${r.player.team} · ${r.games}g · ${r.ppg} PPR/g`}
                right={<span className="text-right"><span className="block font-display text-lg leading-none tabular-nums">{r.score}</span><span className="text-[9px] uppercase text-muted-foreground">combo /100</span></span>} /></div></div>
              <div className="ml-7 mt-1 grid gap-x-3 gap-y-1" style={{ gridTemplateColumns: `repeat(${Math.min(r.parts.length, 2)}, minmax(0, 1fr))` }}>
                {r.parts.map((p) => (
                  <div key={p.stat} className="min-w-0">
                    <div className="flex justify-between text-[10px] text-muted-foreground"><span className="truncate">{B.LEADER_META[p.stat].label}</span><span className="tabular-nums text-foreground">{p.value}</span></div>
                    <span className="block h-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-lab" style={{ width: `${Math.max(3, p.pct)}%` }} /></span>
                  </div>
                ))}
              </div>
            </div>
          ))}</div>
        </Card>
        </>
      )}
    </ToolPage>
  );
}
