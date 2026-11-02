import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Search, Shield, Users } from "lucide-react";
import { getGuestLab } from "@/lib/guest-lab.functions";
import { SCORING_PRESETS, type LabPlayer } from "@/lib/lab";
import { byeWeeks, type LabIntel } from "@/lib/lab-boards";
import { GRAPH_METRICS, graphPoints, topGraphPoints } from "@/lib/lab-graphs";
import { buildNameIndex, normName, searchPlayers } from "@/lib/lab-ask";
import { defenseRows, intelTeams, metricStanding, recentPpr, recordedWeeks } from "@/lib/creator-intel";
import { trendValue } from "@/lib/trends-board";
import { AnalysisScatter } from "@/components/charts/analysis-scatter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export type IntelSelection = { id: string; preset: string };
const EMPTY_PLAYERS: LabPlayer[] = [];
const selectClass = "h-10 min-w-0 rounded-md border border-border bg-surface px-2 text-sm";
const number = (n: number | null | undefined) => n == null ? "—" : n.toFixed(1);

export default function IntelDatabase({ initial, onContent }: { initial?: IntelSelection; onContent: (selection: IntelSelection) => void }) {
  const [preset, setPreset] = useState(initial?.preset ?? "ppr");
  const [mode, setMode] = useState<"players" | "teams">("players");
  const [term, setTerm] = useState("");
  const [pos, setPos] = useState("ALL");
  const [sort, setSort] = useState("week");
  const [id, setId] = useState(initial?.id ?? "");
  const [team, setTeam] = useState("");
  const [window, setWindow] = useState(3);
  const q = useQuery({ queryKey: ["guest-lab", preset], queryFn: () => getGuestLab({ data: { preset } }), staleTime: 60_000 });
  const players = q.data?.pool.players ?? EMPTY_PLAYERS;
  const intel = q.data?.intel ?? null;
  const teams = useMemo(() => intelTeams(players, intel), [players, intel]);
  const index = useMemo(() => buildNameIndex(players.map((p, rank) => ({ id: p.id, name: p.name, rank }))), [players]);
  const ranks = useMemo(() => {
    const metric = GRAPH_METRICS.find((m) => m.key === "targetShare");
    return new Map(metric ? graphPoints(players, intel, metric, "ALL", window, 1).map((p) => [p.id, p.x]) : []);
  }, [players, intel, window]);
  const results = useMemo(() => {
    const matches = term.trim() ? new Set(searchPlayers(term, index, players.length).map((p) => p.id)) : null;
    return players.filter((p) => (pos === "ALL" || p.pos === pos) && (!matches || matches.has(p.id) || normName(p.team).includes(normName(term)))).sort((a, b) => {
      const score = (p: LabPlayer) => sort === "value" ? p.value : sort === "targets" ? ranks.get(p.id) ?? -1 : sort === "recent" ? recentPpr(intel, p.id, window) ?? -1 : p.week;
      return score(b) - score(a);
    });
  }, [players, pos, term, index, sort, ranks, intel, window]);
  const selected = players.find((p) => p.id === id) ?? results[0];
  const chosenTeam = team || teams[0] || "";
  const filteredTeams = teams.filter((t) => normName(t).includes(normName(term)));
  function pickPlayer(next: string) { setId(next); setMode("players"); }
  function pickTeam(next: string) { setTeam(next); setMode("teams"); setTerm(""); }
  return <div className="min-w-0">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4"><div><p className="text-xs font-bold uppercase text-lab">Football · Research desk</p><h2 className="mt-1 text-3xl">Intel database</h2><p className="mt-1 text-xs text-muted-foreground">{players.length} players · {teams.length} teams · Week {q.data?.pool.week ?? "—"}</p></div><select aria-label="Intel scoring" className={selectClass} value={preset} onChange={(e) => setPreset(e.target.value)}>{SCORING_PRESETS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></div>
    {q.isPending ? <p className="py-12 text-muted-foreground">Opening player and team records…</p> : q.isError ? <div role="alert" className="py-8"><p>Intel is unavailable right now.</p><Button variant="outline" onClick={() => void q.refetch()}>Retry</Button></div> : !q.data ? <p className="py-12 text-muted-foreground">No published snapshot is available for this scoring preset yet.</p> : <>
      <p className="mb-4 text-xs text-muted-foreground">Public {SCORING_PRESETS.find((p) => p.key === preset)?.label} snapshot · Updated {new Date(q.data.builtAt).toLocaleString()} · Historical graphs and defense allowances use PPR, not your league’s custom scoring.</p>
      <div className="grid min-w-0 gap-6 lg:grid-cols-[280px_minmax(0,1fr)]"><aside className="min-w-0 space-y-3"><div className="grid grid-cols-2 gap-2"><Button variant={mode === "players" ? "default" : "outline"} onClick={() => { setMode("players"); setTerm(""); }}><Users className="h-4 w-4" />Players</Button><Button variant={mode === "teams" ? "default" : "outline"} onClick={() => { setMode("teams"); setTerm(""); }}><Shield className="h-4 w-4" />Teams</Button></div><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input aria-label="Search intel database" placeholder={mode === "players" ? "Player name or team code" : "Team code, e.g. BUF"} className="pl-9" value={term} onChange={(e) => setTerm(e.target.value)} /></div>
        {mode === "players" && <div className="grid grid-cols-2 gap-2"><select aria-label="Intel position" className={selectClass} value={pos} onChange={(e) => setPos(e.target.value)}>{["ALL", "QB", "RB", "WR", "TE", "K", "DEF"].map((p) => <option key={p}>{p}</option>)}</select><select aria-label="Intel sort" className={selectClass} value={sort} onChange={(e) => setSort(e.target.value)}><option value="week">Week projection</option><option value="value">ROS value</option><option value="targets">Target share</option><option value="recent">Recent PPR</option></select></div>}
        <p className="text-xs text-muted-foreground">{mode === "players" ? results.length : filteredTeams.length} matches</p><div className="max-h-64 divide-y divide-border overflow-y-auto lg:max-h-[65dvh]">{mode === "players" ? results.map((p) => <Button key={p.id} variant="ghost" className={`h-16 w-full justify-start rounded-none px-2 text-left ${p.id === selected?.id ? "border-l-2 border-lab bg-surface" : ""}`} onClick={() => pickPlayer(p.id)}>{p.headshot && <img src={p.headshot} alt="" className="h-11 w-11 shrink-0 object-contain" />}<span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="text-xs text-muted-foreground">{p.pos} · {p.team}{p.injury ? ` · ${p.injury}` : ""}</span></span><span className="font-mono text-xs text-dynasty">{number(p.week)}</span></Button>) : filteredTeams.map((t) => <Button key={t} variant={t === chosenTeam ? "secondary" : "ghost"} className="h-12 w-full justify-start rounded-none" onClick={() => setTeam(t)}><Shield className="h-4 w-4 text-lab" />{t}</Button>)}{(mode === "players" ? results.length : filteredTeams.length) === 0 && <p className="py-6 text-sm text-muted-foreground">No matching records.</p>}</div></aside>
        <section className="min-w-0">{mode === "players" && selected ? <PlayerDossier key={selected.id} player={selected} players={players} intel={intel} preset={preset} window={window} setWindow={setWindow} onPlayer={pickPlayer} onTeam={pickTeam} onContent={onContent} /> : mode === "teams" && chosenTeam ? <TeamDossier team={chosenTeam} players={players} intel={intel} onPlayer={pickPlayer} /> : <p className="py-12 text-muted-foreground">Choose a record to open its dossier.</p>}</section>
      </div>
    </>}
  </div>;
}

function PlayerDossier({ player: p, players, intel, preset, window, setWindow, onPlayer, onTeam, onContent }: { player: LabPlayer; players: LabPlayer[]; intel: LabIntel | null; preset: string; window: number; setWindow: (n: number) => void; onPlayer: (id: string) => void; onTeam: (team: string) => void; onContent: (selection: IntelSelection) => void }) {
  const metrics = useMemo(() => GRAPH_METRICS.filter((m) => m.positions.includes(p.pos)), [p.pos]);
  const [metricKey, setMetricKey] = useState(p.pos === "QB" ? "attempts" : p.pos === "RB" ? "opportunity" : "targetShare");
  const [top, setTop] = useState(30);
  const metric = metrics.find((m) => m.key === metricKey) ?? metrics[0];
  const metricBoards = useMemo(() => new Map(metrics.map((m) => [m.key, graphPoints(players, intel, m, p.pos, window, 1)])), [metrics, players, intel, p.pos, window]);
  const points = metric ? metricBoards.get(metric.key) ?? [] : [];
  const standing = metricStanding(points, p.id);
  const rows = recordedWeeks(intel, p.id, 0).slice(0, 5);
  const bye = byeWeeks(intel, 1, 18).filter((b) => b.teams.includes(p.team));
  const profile = intel?.profile?.[p.id];
  return <div className="min-w-0 space-y-6"><header className="border-b border-border pb-4"><div className="flex flex-wrap items-end gap-3">{p.headshot && <img src={p.headshot} alt={p.name} className="h-24 w-24 shrink-0 object-contain sm:h-32 sm:w-32" />}<div className="min-w-0 flex-1"><p className="text-xs font-bold uppercase text-lab">{p.pos} · {p.team}</p><h3 className="mt-1 break-words text-3xl">{p.name}</h3><p className="mt-2 text-xs text-muted-foreground">{p.opp ? `vs ${p.opp}` : "No matchup recorded"}{p.injury ? ` · ${p.injury}` : ""}</p></div><div><p className="font-display text-4xl text-dynasty">{number(p.week)}</p><p className="text-[10px] uppercase text-muted-foreground">Week projection</p></div></div><p className="mt-3 text-xs text-muted-foreground">Floor {number(p.floor)} · Ceiling {number(p.ceiling)} · {p.games} recorded games</p></header><div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="outline" onClick={() => onTeam(p.team)}><Shield className="h-4 w-4" />{p.team} team intel</Button>{p.opp && <Button size="sm" variant="outline" onClick={() => onTeam(p.opp ?? "")}>Opponent · {p.opp}</Button>}<Button size="sm" onClick={() => onContent({ id: p.id, preset })}><ArrowUpRight className="h-4 w-4" />Send to Content Maker</Button></div>
    <div className="grid grid-cols-3 gap-x-3 gap-y-4 border-y border-border py-4">{[["ROS value / 99", p.value], ["ROS points / week", p.perWeek], ["Season points / game", p.ppg]].map(([label, value]) => <div key={String(label)}><p className="font-display text-3xl text-lab">{number(Number(value))}</p><p className="text-[11px] text-muted-foreground">{label}</p></div>)}</div><p className="text-xs text-muted-foreground">{profile?.age != null ? `Age ${profile.age} · ` : ""}{bye.length ? `Bye ${bye.map((b) => `W${b.week}`).join(", ")}` : "Bye not recorded"}{p.kickoff ? ` · Kickoff ${new Date(p.kickoff).toLocaleString()}` : ""}</p>
    <section><h3 className="text-2xl">Fantasy outlook</h3>{p.why?.length ? p.why.map((why, i) => <p key={i} className="mt-2 border-l-2 border-lab pl-3 text-sm">{why}</p>) : <p className="mt-2 text-sm text-muted-foreground">No detailed model explanation is stored for this player.</p>}<p className="mt-3 text-xs text-muted-foreground">Breakout score and calibrated model confidence are not included in this snapshot; no estimate is substituted.</p></section>
    {metrics.length > 0 && <section><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-2xl">Fantasy intel</h3><select aria-label="Intel time window" value={window} onChange={(e) => setWindow(Number(e.target.value))} className={selectClass}><option value={3}>Last 3 weeks</option><option value={5}>Last 5 weeks</option><option value={0}>Season</option></select></div><p className="mt-2 text-xs text-muted-foreground">Same-position comparisons · Percentiles measure magnitude, not whether a metric is good or bad · Missing records stay unavailable.</p><div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">{metrics.map((m) => { const s = metricStanding(metricBoards.get(m.key) ?? [], p.id); return <Button key={m.key} variant="outline" onClick={() => setMetricKey(m.key)} className={`h-auto min-h-24 min-w-0 flex-col items-start justify-start whitespace-normal p-3 text-left ${metric?.key === m.key ? "border-lab bg-surface" : ""}`}><span className="text-xs text-muted-foreground">{m.label}</span><span className="mt-1 font-mono text-lg text-lab">{s ? `${number(s.x)} ${m.unit}` : "—"}</span><span className="mt-1 text-[10px] text-muted-foreground">{s ? `${s.percentile}th percentile · ${s.games} games` : "No verified sample"}</span></Button>; })}</div>
      {metric && <div className="mt-5 border-y border-border py-4"><div className="flex flex-wrap justify-between gap-2"><h4 className="text-xl">{metric.label} · {p.name}</h4><select aria-label="Intel graph top players" className={selectClass} value={top} onChange={(e) => setTop(Number(e.target.value))}>{[12,24,30,50,0].map((n) => <option key={n} value={n}>{n ? `Top ${n} by PPR` : "All peers"}</option>)}</select></div><p className="mt-2 text-sm text-muted-foreground">{metric.definition}</p>{standing ? <><p className="mt-3 font-mono text-sm text-dynasty">{p.name}: {number(standing.x)} {metric.unit} · #{standing.metricRank} of {standing.peers} by metric · {standing.games} paired games</p><AnalysisScatter points={topGraphPoints(points, top, p.id)} selectedId={p.id} onSelect={onPlayer} xLabel={`${metric.label} ${metric.unit}`} yLabel={metric.key === "floor" ? "Observed ceiling · PPR" : "Historical PPR / game"} diagonal={metric.key === "expected"} /><div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto">{topGraphPoints(points, top, p.id).map((peer) => <Button key={peer.id} size="sm" variant={peer.id === p.id ? "default" : "ghost"} onClick={() => onPlayer(peer.id)}>{peer.name}</Button>)}</div></> : <p className="py-8 text-sm text-muted-foreground">No source-backed {metric.label.toLowerCase()} sample for {p.name} in this window.</p>}<p className="mt-3 text-xs text-muted-foreground">{metric.read}</p><p className="mt-2 text-[11px] text-muted-foreground">Source: {metric.source} · Recorded through week {intel?.lastWeek ?? "—"}</p></div>}
    </section>}
    <section><h3 className="text-2xl">Last five recorded games</h3><p className="mt-1 text-xs text-muted-foreground">Completed historical PPR · Byes and missing games are not zeroes.</p><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[390px] text-right text-xs"><thead className="text-muted-foreground"><tr>{["Week","PPR","Snap %","Carries","Targets","RZ looks"].map((l) => <th key={l} className="p-2">{l}</th>)}</tr></thead><tbody>{rows.map((r) => <tr key={r.w} className="border-t border-border"><td className="p-2">W{r.w}</td><td className="p-2 font-mono text-lab">{number(r.ppr)}</td><td className="p-2">{number(trendValue(intel, p.id, r.w, "snap"))}</td><td className="p-2">{r.car}</td><td className="p-2">{r.tgt ?? "—"}</td><td className="p-2">{number(trendValue(intel, p.id, r.w, "rz"))}</td></tr>)}</tbody></table></div>{!rows.length && <p className="py-5 text-sm text-muted-foreground">No recorded games yet.</p>}</section>
    {p.opp && <section><h3 className="text-2xl">This week’s matchup · {p.opp}</h3><DefenseTable team={p.opp} intel={intel} /></section>}
    {p.playoff.length > 0 && <section><h3 className="text-2xl">Fantasy playoff schedule</h3><div className="mt-3 flex flex-wrap gap-2">{p.playoff.map((w) => <Button key={w.week} variant="outline" disabled={!w.opp} onClick={() => w.opp && onTeam(w.opp)}>W{w.week} · {w.opp ?? "BYE"} · {number(w.proj)} pts</Button>)}</div></section>}
  </div>;
}

function DefenseTable({ team, intel }: { team: string; intel: LabIntel | null }) {
  const [window, setWindow] = useState<"season" | "last3">("season");
  const rows = defenseRows(intel, team, window);
  return <div className="mt-3"><div className="flex gap-2"><Button size="sm" variant={window === "season" ? "default" : "outline"} onClick={() => setWindow("season")}>Full season</Button><Button size="sm" variant={window === "last3" ? "default" : "outline"} onClick={() => setWindow("last3")}>Last 3 weeks</Button></div><p className="my-3 text-xs text-muted-foreground">PPR points allowed per game to each entire position group · Rank 1 allows the most (easiest), not best defense.</p><div className="divide-y divide-border">{rows.map((r) => <div key={r.pos} className="grid grid-cols-[40px_1fr_auto] items-center gap-3 py-3"><span className="font-bold">{r.pos}</span><span className="font-mono text-lg">{number(r.points)} <span className="text-xs text-muted-foreground">PPR / game</span></span><span className={`text-xs ${r.rank != null && r.rank <= 8 ? "text-success" : r.rank != null && r.rank >= 25 ? "text-destructive" : "text-muted-foreground"}`}>{r.rank == null ? "No data" : `#${r.rank}/${r.teams} · ${r.rank <= 8 ? "Favorable" : r.rank >= 25 ? "Tough" : "Neutral"}`}</span></div>)}</div><p className="mt-2 text-[11px] text-muted-foreground">Source: Lab defense-by-position records · Season game samples: {rows.map((r) => `${r.pos} ${r.games ?? "—"}`).join(" · ")}</p></div>;
}

function TeamDossier({ team, players, intel, onPlayer }: { team: string; players: LabPlayer[]; intel: LabIntel | null; onPlayer: (id: string) => void }) {
  const roster = players.filter((p) => p.team === team && ["QB","RB","WR","TE"].includes(p.pos)).sort((a,b) => b.week - a.week);
  const game = intel?.games.find((g) => g.week === intel.week && (g.home === team || g.away === team));
  const opp = game ? game.home === team ? game.away : game.home : null;
  const line = intel?.odds.find((g) => g.home === team || g.away === team);
  const implied = line ? line.home === team ? line.impliedHome : line.impliedAway : null;
  return <div className="space-y-6"><header className="flex items-center gap-4 border-b-2 border-lab pb-4"><Shield className="h-12 w-12 text-lab" /><div><p className="text-xs uppercase text-dynasty">NFL · Fantasy team dossier</p><h3 className="text-4xl">{team}</h3><p className="text-sm text-muted-foreground">{opp ? `Week ${intel?.week} · vs ${opp}` : "No current matchup recorded"}</p></div></header><section><h3 className="text-2xl">Defense against each position</h3><DefenseTable team={team} intel={intel} /></section><section><h3 className="text-2xl">Offensive context</h3><p className="mt-3 text-sm">Projected team scoring from the published line: <span className="font-mono text-lab">{number(implied)}</span></p><p className="mt-2 text-xs text-muted-foreground">Pace, pass rate over expected, defensive pressure and red-zone touchdown rate are not provided in this snapshot. Position allowances alone do not establish a pass/run funnel.</p></section><section><h3 className="text-2xl">Fantasy skill room</h3><p className="mt-1 text-xs text-muted-foreground">Ordered by this week’s preset projection, not an official depth chart.</p><div className="mt-3 divide-y divide-border">{roster.map((p) => <Button key={p.id} variant="ghost" className="h-16 w-full justify-start rounded-none text-left" onClick={() => onPlayer(p.id)}>{p.headshot && <img src={p.headshot} alt="" className="h-12 w-12 shrink-0 object-contain" />}<span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.name}</span><span className="text-xs text-muted-foreground">{p.pos}{p.injury ? ` · ${p.injury}` : ""}</span></span><span className="font-mono text-dynasty">{number(p.week)}</span></Button>)}</div>{!roster.length && <p className="py-5 text-sm text-muted-foreground">No skill-position players recorded for this team.</p>}</section></div>;
}