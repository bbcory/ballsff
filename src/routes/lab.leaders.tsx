import { useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { Card, Chip, Empty, Loading, PlayerLine, PosChips, RankNum, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";
import { StatsStamp } from "@/components/lab/stats-stamp";
import { Input } from "@/components/ui/input";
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
const GROUPS: B.LeaderGroup[] = ["Usage", "Deep & scoring", "Efficiency", "Next Gen", "Passing"];
const winLabel = (win: B.LeaderWindow, last: number | null | undefined) => (win === 1 ? `week ${last ?? "—"}` : win === 3 ? "last 3 games" : "season");

function LeadersPage() {
  const { pool, intel, loading } = useBoard();
  const [mode, setMode] = useState<"single" | "combo">("single");
  const [picker, setPicker] = useState(false);
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const go = (id: string) => void navigate({to: "/lab/trends", search: {player:id, pos: undefined}});
  const [stat, setStat] = useState<B.LeaderStat>("tgt");
  const [combo, setCombo] = useState<B.LeaderStat[]>(["tgtShare", "snap"]);
  const [win, setWin] = useState<B.LeaderWindow>(0);
  const [pos, setPos] = useState("ALL");
  const [group, setGroup] = useState<B.LeaderGroup>(() => B.LEADER_META["tgt"].group);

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
  const pick = (s: B.LeaderStat) => (mode === "single" ? setStat(s) : toggle(s));

  const blurb = mode === "single"
    ? `${meta.label} — ${winLabel(win, intel?.lastWeek)}. ${meta.hint} ${meta.total ? "Ranked per game, totals in the bar." : meta.ratio ? "Minimum volume applies." : ""}`
    : `Pick 2–4 stats. Each becomes a percentile vs. the field (${winLabel(win, intel?.lastWeek)}), and the combo score is their average out of 100.`;

  return (
    <ToolPage title="Leaders" blurb={blurb}
>
      <StatsStamp intel={intel} />
      <div className="sticky top-0 z-20 mb-3 space-y-2 rounded-xl border border-border bg-background/95 p-3 backdrop-blur">
        <div className="flex gap-1"><Chip active={win === 0} onClick={() => setWin(0)}>Season</Chip><Chip active={win === 3} onClick={() => setWin(3)}>Last 3</Chip><Chip active={win === 1} onClick={() => setWin(1)}>Last week</Chip></div>
        <div className="flex gap-1 overflow-x-auto"><PosChips value={pos} onChange={setPos} options={["ALL","QB","RB","WR","TE"]} /></div>
        <div className="flex gap-1"><Chip active={mode === "single"} onClick={() => setMode("single")}>One stat</Chip><Chip active={mode === "combo"} onClick={() => setMode("combo")}>Combine stats</Chip></div>
        <div className="flex items-center gap-1 border-t border-border/60 pt-2">
          <div className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
            {GROUPS.map((g) => (
              <button key={g} type="button" onClick={() => setGroup(g)} className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-bold uppercase ${group === g ? "bg-lab/15 text-lab" : "text-muted-foreground"}`}>{g}</button>
            ))}
          </div>
          <button type="button" onClick={() => setPicker((v) => !v)} className="shrink-0 rounded-md border border-border px-2 py-1 text-[10px] font-bold uppercase text-muted-foreground">{picker ? "Collapse" : "All stats"}</button>
        </div>
        {picker ? (
          <div className="max-h-[50dvh] space-y-3 overflow-y-auto">
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search stats" className="h-9" />
            {GROUPS.map((g) => {
              const list = ALL_STATS.filter((s) => B.LEADER_META[s].group === g && `${B.LEADER_META[s].label} ${B.LEADER_META[s].hint}`.toLowerCase().includes(search.toLowerCase()));
              if (!list.length) return null;
              return (
                <section key={g}>
                  <h3 className="mb-1 text-[10px] font-bold uppercase text-lab">{g}</h3>
                  <div className="grid grid-cols-2 gap-1">
                    {list.map((s) => {
                      const on = mode === "single" ? stat === s : combo.includes(s);
                      return (
                        <button key={s} type="button" onClick={() => { pick(s); if (mode === "single") setPicker(false); }} className={`rounded-lg border px-2 py-1.5 text-left ${on ? "border-lab bg-lab/15" : "border-border bg-surface-2"}`}>
                          <span className={`block truncate text-xs font-semibold ${on ? "text-lab" : ""}`}>{B.LEADER_META[s].label}</span>
                          <span className="line-clamp-2 block text-[10px] leading-tight text-muted-foreground">{B.LEADER_META[s].hint}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
            {ALL_STATS.filter((s) => B.LEADER_META[s].group === group).map((s) => {
              const on = mode === "single" ? stat === s : combo.includes(s);
              return <button key={s} type="button" onClick={() => pick(s)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${on ? "border-lab bg-lab/15 text-lab" : "border-border text-muted-foreground"}`}>{B.LEADER_META[s].label}</button>;
            })}
          </div>
        )}
        <p className="text-xs text-muted-foreground">{mode === "single" ? meta.label : combo.map(s => B.LEADER_META[s].label).join(" + ")} · {pos === "ALL" ? "All positions" : pos} · {winLabel(win,intel?.lastWeek)}</p>
      </div>
      {(mode === "single" ? rows : comboRows).length > 0 && <div className="mb-3 grid grid-cols-3 items-end gap-2">{[1,0,2].map(i => {const r = (mode === "single" ? rows : comboRows)[i]; if(!r) return null; return <button key={r.player.id} onClick={() => go(r.player.id)} className={`min-w-0 rounded-xl border border-border bg-surface-1 p-2 text-center ${i === 0 ? "pt-6" : "pt-3"}`}>{r.player.headshot && <img loading="lazy" decoding="async" src={r.player.headshot} alt="" className="mx-auto h-12 w-12 rounded-full bg-surface-2 object-cover" />}<span className="block text-lg font-bold text-lab">#{i+1}</span><span className="block truncate text-xs font-semibold">{r.player.name}</span><span className="text-xs text-muted-foreground">{"score" in r ? r.score : show(r)}</span></button>;})}</div>}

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

      {mode === "single" ? (
        !rows.length ? <Empty>No qualified players for this stat and window.</Empty> : (
          <Card>
            <div className="divide-y divide-border">{rows.map((r, i) => (
              <div key={r.player.id} className="cursor-pointer py-1" onClickCapture={e => {e.stopPropagation(); go(r.player.id);}}>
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
            <div key={r.player.id} className="cursor-pointer py-1.5" onClickCapture={e => {e.stopPropagation(); go(r.player.id);}}>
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
