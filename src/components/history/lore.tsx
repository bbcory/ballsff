import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useMemo, useState } from "react";
import { Crown, Medal, Swords, Trophy } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { loreQuery, type Lore } from "@/lib/league-lore.functions";
import { headToHead, winPct } from "@/lib/league-lore";

export function useLore() {
  const { activeLeagueId } = useActiveLeague();
  const q = useQuery(loreQuery(activeLeagueId));
  const name = (id: string | null | undefined) => (id ? q.data?.teams.find((t) => t.id === id)?.name ?? "Team" : "—");
  return { ...q, name };
}

type G = Lore["games"][number];

export function LoreState({ q, children }: { q: ReturnType<typeof useLore>; children: React.ReactNode }) {
  if (q.isLoading) return <p className="panel p-6 text-center text-sm text-muted-foreground">Digging through the archives…</p>;
  if (q.error) return <p className="panel p-6 text-center text-sm text-destructive">{q.error instanceof Error ? q.error.message : "Couldn't load history"}</p>;
  if (!q.data?.games.length) return <p className="panel p-6 text-center text-sm text-muted-foreground">No finished games yet. History fills in automatically as weeks go final.</p>;
  return <>{children}</>;
}

export function GameLink({ game, children, className = "" }: { game: G; children: React.ReactNode; className?: string }) {
  if (game.box) return <Link to="/history/game/$id" params={{ id: game.id }} className={className}>{children}</Link>;
  if (game.id.startsWith("n-")) return <Link to="/matchups/$week/$home" params={{ week: String(game.week), home: game.homeId }} className={className}>{children}</Link>;
  return <div className={className}>{children}</div>;
}

export function TeamLink({ id, name }: { id: string; name: string }) {
  return <Link to="/history/manager/$franchise" params={{ franchise: id }} className="font-semibold hover:text-primary">{name}</Link>;
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="panel mb-4 p-4">
    <h3 className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{title}</h3>
    {children}
  </section>
);

// Shows the first few rows, with a "Show all" toggle for the rest of a long list.
export function ExpandList<T>({ items, initial = 5, render }: { items: T[]; initial?: number; render: (x: T) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (items.length <= initial) return <>{items.map((x, i) => <Fragment key={i}>{render(x)}</Fragment>)}</>;
  const shown = open ? items : items.slice(0, initial);
  return (
    <>
      {shown.map((x, i) => <Fragment key={i}>{render(x)}</Fragment>)}
      <button onClick={() => setOpen(!open)} className="mt-2 text-xs font-bold uppercase tracking-widest text-primary hover:underline">
        {open ? "Show less" : `Show all ${items.length}`}
      </button>
    </>
  );
}

// ---------- Record book ----------
export function RecordBook() {
  const q = useLore();
  return (
    <LoreState q={q}>
      {q.data && (() => {
        const r = q.data.records;
        const line = (x: (typeof r.highs)[number], val: string) => (
          <GameLink key={`${x.game.id}${x.team}`} game={x.game} className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 text-sm last:border-0">
            <span className="min-w-0 truncate"><b>{q.name(x.team)}</b> <span className="text-muted-foreground">vs {q.name(x.opp)} · {x.game.season} W{x.game.week}{x.game.playoff ? " · Playoffs" : ""}</span></span>
            <span className="shrink-0 font-mono text-xs">{val}</span>
          </GameLink>
        );
        return (
          <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
            <Section title="Highest scores"><ExpandList items={r.highs} render={(x) => line(x, x.pts.toFixed(1))} /></Section>
            <Section title="Lowest scores"><ExpandList items={r.lows} render={(x) => line(x, x.pts.toFixed(1))} /></Section>
            <Section title="Biggest blowouts"><ExpandList items={r.blowouts} render={(x) => line(x, `+${(x.pts - x.oppPts).toFixed(1)}`)} /></Section>
            <Section title="Closest games"><ExpandList items={r.closest} render={(x) => line(x, `+${(x.pts - x.oppPts).toFixed(2)}`)} /></Section>
            <Section title="Playoff explosions"><ExpandList items={r.playoffHighs} render={(x) => line(x, x.pts.toFixed(1))} /></Section>
            <Section title="Most points in a season">
              <ExpandList items={r.bestSeasons} render={(s) => <div key={`${s.season}${s.team}`} className="flex justify-between border-b border-border/50 py-1.5 text-sm last:border-0"><span><b>{q.name(s.team)}</b> <span className="text-muted-foreground">{s.season} ({s.w}–{s.l})</span></span><span className="font-mono text-xs">{s.pf.toFixed(1)}</span></div>} />
            </Section>
            <Section title="Best regular seasons">
              <ExpandList items={r.bestRecords} render={(s) => <div key={`${s.season}${s.team}`} className="flex justify-between border-b border-border/50 py-1.5 text-sm last:border-0"><span><b>{q.name(s.team)}</b> <span className="text-muted-foreground">{s.season}</span></span><span className="font-mono text-xs">{s.w}–{s.l}</span></div>} />
            </Section>
            <Section title="Longest streaks">
              <ExpandList items={r.streaks} render={(s) => <div key={`${s.team}${s.kind}`} className="flex justify-between border-b border-border/50 py-1.5 text-sm last:border-0"><span><b>{q.name(s.team)}</b> <span className="text-muted-foreground">{s.from} → {s.to}</span></span><span className={`font-mono text-xs ${s.kind === "W" ? "text-primary" : "text-destructive"}`}>{s.len}{s.kind}</span></div>} />
            </Section>
          </div>
        );
      })()}
    </LoreState>
  );
}

// ---------- Trophy room ----------
export function TrophyCase() {
  const q = useLore();
  return (
    <LoreState q={q}>
      <div className="space-y-3">
        {q.data?.seasons.map((s) => (
          <Link key={s.season} to="/history/season/$year" params={{ year: String(s.season) }} className="panel block p-4 hover:border-primary/50">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary"><Trophy className="h-6 w-6" /></div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{s.season} Champion</p>
                <p className="truncate text-lg font-black">{s.trophies.champion ? q.name(s.trophies.champion) : "Season in progress"}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <div><p className="text-muted-foreground">Runner-up</p><p className="truncate font-semibold">{q.name(s.trophies.runnerUp)}</p></div>
              <div><p className="text-muted-foreground">Reg. season #1</p><p className="truncate font-semibold">{q.name(s.trophies.regTop)}</p></div>
              <div><p className="text-muted-foreground">Last place</p><p className="truncate font-semibold">{q.name(s.trophies.last)}</p></div>
            </div>
          </Link>
        ))}
      </div>
    </LoreState>
  );
}

// ---------- Seasons ----------
export function SeasonsList() {
  const q = useLore();
  return (
    <LoreState q={q}>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {q.data?.seasons.map((s) => (
          <Link key={s.season} to="/history/season/$year" params={{ year: String(s.season) }} className="panel p-4 hover:border-primary/50">
            <p className="text-2xl font-black">{s.season}</p>
            <p className="text-sm text-muted-foreground">Champion: <b className="text-foreground">{q.name(s.trophies.champion)}</b></p>
            <p className="text-sm text-muted-foreground">Best record: {q.name(s.standings[0]?.team)} ({s.standings[0]?.w}–{s.standings[0]?.l})</p>
          </Link>
        ))}
      </div>
    </LoreState>
  );
}

// ---------- Managers ----------
export function ManagersList() {
  const q = useLore();
  return (
    <LoreState q={q}>
      <div className="space-y-2">
        {q.data?.careers.map((c) => (
          <Link key={c.team} to="/history/manager/$franchise" params={{ franchise: c.team }} className="panel flex items-center gap-3 p-3 hover:border-primary/50">
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{q.name(c.team)}{!q.data!.teams.find((t) => t.id === c.team)?.current && <span className="ml-1 text-xs font-normal text-muted-foreground">(former)</span>}</p>
              <p className="text-xs text-muted-foreground">{c.seasons.length} seasons · {c.w}–{c.l}{c.t ? `–${c.t}` : ""} · {(winPct(c) * 100).toFixed(0)}% · {c.playoffs} playoff trips</p>
            </div>
            {c.titles.length > 0 && <span className="flex items-center gap-1 text-sm font-bold text-primary"><Crown className="h-4 w-4" />{c.titles.length}</span>}
          </Link>
        ))}
      </div>
    </LoreState>
  );
}

// ---------- Head to head ----------
export function HeadToHead({ initialA }: { initialA?: string }) {
  const q = useLore();
  const teams = q.data?.teams ?? [];
  const [a, setA] = useState<string | null>(initialA ?? null);
  const [b, setB] = useState<string | null>(null);
  const A = a ?? teams[0]?.id ?? null;
  const B = b ?? teams.find((t) => t.id !== A)?.id ?? null;
  const h = useMemo(() => (A && B && q.data ? headToHead(q.data.games, A, B) : null), [A, B, q.data]);
  const pick = (v: string | null, set: (s: string) => void) => (
    <select value={v ?? ""} onChange={(e) => set(e.target.value)} className="w-full rounded-lg border border-border bg-surface-2 px-2 py-2 text-sm">
      {teams.map((t) => <option key={t.id} value={t.id}>{t.name}{t.current ? "" : " (former)"}</option>)}
    </select>
  );
  return (
    <LoreState q={q}>
      <div className="mb-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
        {pick(A, setA)}<Swords className="h-4 w-4 text-muted-foreground" />{pick(B, setB)}
      </div>
      {h && (
        <>
          <div className="panel mb-4 grid grid-cols-3 p-4 text-center">
            <div><p className="text-3xl font-black">{h.aw}</p><p className="text-xs text-muted-foreground">{h.apf.toFixed(1)} pts</p></div>
            <div className="self-center text-xs uppercase tracking-widest text-muted-foreground">{h.games.length} games{h.ties ? ` · ${h.ties} ties` : ""}</div>
            <div><p className="text-3xl font-black">{h.bw}</p><p className="text-xs text-muted-foreground">{h.bpf.toFixed(1)} pts</p></div>
          </div>
          {h.games.length === 0 && <p className="panel p-4 text-center text-sm text-muted-foreground">These two have never played.</p>}
          <div className="space-y-2">
            <ExpandList items={h.games} initial={10} render={({ game, ap, bp }) => (
              <GameLink key={game.id} game={game} className="panel flex items-center justify-between p-3 text-sm hover:border-primary/50">
                <span className={ap > bp ? "font-bold" : "text-muted-foreground"}>{ap.toFixed(1)}</span>
                <span className="text-xs text-muted-foreground">{game.season} · Week {game.week}{game.playoff ? " · Playoffs" : ""}{game.box || game.id.startsWith("n-") ? " · Box score ›" : ""}</span>
                <span className={bp > ap ? "font-bold" : "text-muted-foreground"}>{bp.toFixed(1)}</span>
              </GameLink>
            )} />
          </div>
        </>
      )}
    </LoreState>
  );
}

// ---------- Drafts ----------
export function DraftsTab() {
  const q = useLore();
  const withDrafts = (q.data?.seasons ?? []).filter((s) => s.draft.picks.length);
  const [yr, setYr] = useState<number | null>(null);
  const s = withDrafts.find((x) => x.season === yr) ?? withDrafts[0];
  return (
    <LoreState q={q}>
      {!s ? <p className="panel p-6 text-center text-sm text-muted-foreground">No draft boards saved yet.</p> : (
        <>
          <YearChips years={withDrafts.map((x) => x.season)} value={s.season} onChange={setYr} />
          <DraftBoard draft={s.draft} name={q.name} />
        </>
      )}
    </LoreState>
  );
}

export function DraftBoard({ draft, name }: { draft: Lore["seasons"][number]["draft"]; name: (id: string) => string }) {
  const hasPts = draft.picks.some((p) => p.pts > 0);
  return (
    <>
      {hasPts && (
        <div className="grid grid-cols-1 gap-x-4 md:grid-cols-2">
           <Section title="Biggest steals"><ExpandList items={draft.steals} render={(p) => <PickLine key={p.overall} p={p} name={name} />} /></Section>
          <Section title="Biggest busts"><ExpandList items={draft.busts} render={(p) => <PickLine key={p.overall} p={p} name={name} />} /></Section>
        </div>
      )}
      <Section title="Full board">{draft.picks.map((p) => <PickLine key={p.overall} p={p} name={name} />)}</Section>
    </>
  );
}

function PickLine({ p, name }: { p: Lore["seasons"][number]["draft"]["picks"][number]; name: (id: string) => string }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 text-sm last:border-0">
      <span className="w-12 shrink-0 font-mono text-xs text-muted-foreground">{p.round}.{p.overall}</span>
      <span className="min-w-0 flex-1 truncate"><b>{p.name}</b> <span className="text-xs text-muted-foreground">{p.pos} · {name(p.team)}</span></span>
      {p.pts > 0 && <span className="shrink-0 font-mono text-xs">{p.pts.toFixed(0)}</span>}
    </div>
  );
}

// ---------- Trades ----------
export function TradesTab({ season, team }: { season?: number; team?: string }) {
  const q = useLore();
  const list = (q.data?.trades ?? []).filter((t) => (!season || t.season === season) && (!team || t.teamA === team || t.teamB === team));
  const nt = (q.data?.seasons ?? []).filter((s) => s.noTrade.length && (!season || s.season === season));
  return (
    <LoreState q={q}>
      {!season && <TradeStatsPanel team={team} />}
      {nt.map((s) => (
        <Section key={s.season} title={`${s.season} record with no trades`}>
          {s.noTrade.filter((r) => !team || r.team === team).map((r) => (
            <div key={r.team} className="flex justify-between border-b border-border/50 py-1.5 text-sm last:border-0">
              <span className="font-semibold">{q.name(r.team)}</span>
              <span className="font-mono text-xs">actual {r.aw}–{r.al} · no trades <b className={r.w > r.aw ? "text-destructive" : r.w < r.aw ? "text-primary" : ""}>{r.w}–{r.l}</b></span>
            </div>
          ))}
        </Section>
      ))}
      {list.length === 0 ? <p className="panel p-6 text-center text-sm text-muted-foreground">No trades found.</p> : (
        <div className="space-y-2">
          <ExpandList items={list} initial={8} render={(t) => {
            const win = t.value.a === t.value.b ? null : t.value.a > t.value.b ? t.teamA : t.teamB;
            const side = (tm: string, gets: typeof t.aGets, v: number) => (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{q.name(tm)} {win === tm && <Medal className="inline h-3.5 w-3.5 text-primary" />}</p>
                {gets.map((p) => <p key={p.id} className="truncate text-xs text-muted-foreground">+ {p.name} <span className="opacity-70">{p.pos}</span></p>)}
                <p className="mt-1 font-mono text-xs">{v.toFixed(1)} started pts after</p>
              </div>
            );
            return (
              <div key={t.id} className="panel p-3">
                <p className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{t.season} · Week {t.week}</p>
                <div className="flex gap-3">{side(t.teamA, t.aGets, t.value.a)}{side(t.teamB, t.bGets, t.value.b)}</div>
              </div>
            );
          }} />
        </div>
      )}
    </LoreState>
  );
}

/** All-time trade stats: most-traded players, best players traded for, each manager's net, partners, lopsided deals. */
function TradeStatsPanel({ team }: { team?: string | undefined }) {
  const q = useLore();
  const st = q.data?.tradeStats;
  if (!st || !q.data?.trades.length) return null;
  const hit = (...ids: string[]) => !team || ids.includes(team);
  const assets = st.bestAssets.filter((x) => hit(x.to, x.from));
  const wins = st.biggestWins.filter((w) => hit(w.winner, w.loser));
  return <div className="mb-3 space-y-3">
    <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">{st.bySeason.map((s) => <span key={s.season} className="rounded-full border border-border px-2 py-0.5"><b className="text-foreground">{s.count}</b> in {s.season}</span>)}</div>
    {st.mostTraded.some((p) => p.times > 1) && <Section title="Most traded players">
      <ExpandList items={st.mostTraded.filter((p) => p.times > 1)} initial={5} render={(p) => <div key={p.player} className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 text-sm last:border-0"><span className="min-w-0 truncate"><b>{p.name}</b> <span className="text-xs text-muted-foreground">{p.pos} · {p.seasons.join(", ")}</span></span><span className="shrink-0 font-mono text-xs">{p.times}× traded · {p.teams.length} teams</span></div>} />
    </Section>}
    {assets.length > 0 && <Section title="Best players traded for">
      <ExpandList items={assets} initial={5} render={(x) => <div key={`${x.tradeId}-${x.player}`} className="border-b border-border/50 py-1.5 text-sm last:border-0"><div className="flex items-center justify-between gap-2"><b className="min-w-0 truncate">{x.name} <span className="text-xs font-normal text-muted-foreground">{x.pos}</span></b><span className="shrink-0 font-mono text-xs">{x.pts.toFixed(1)} pts in {x.starts} starts</span></div><p className="text-xs text-muted-foreground">{q.name(x.to)} got him from {q.name(x.from)} · {x.season} wk {x.week}</p></div>} />
    </Section>}
    <Section title="Trade standings">
      <p className="mb-1 text-xs text-muted-foreground">Started points from players each team got vs. what the players they gave up scored for their new teams.</p>
      {st.teams.filter((t) => hit(t.team)).map((t) => <div key={t.team} className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 text-sm last:border-0"><span className="min-w-0 truncate font-semibold">{q.name(t.team)} <span className="text-xs font-normal text-muted-foreground">{t.trades} trade{t.trades === 1 ? "" : "s"}</span></span><span className="shrink-0 font-mono text-xs">+{t.got.toFixed(0)} / −{t.gave.toFixed(0)} <b className={t.net > 0 ? "text-primary" : t.net < 0 ? "text-destructive" : ""}>{t.net > 0 ? "+" : ""}{t.net.toFixed(1)}</b></span></div>)}
    </Section>
    {st.partners.length > 0 && <Section title="Favorite trade partners">
      {st.partners.filter((p) => hit(p.a, p.b)).slice(0, 5).map((p) => <div key={`${p.a}-${p.b}`} className="flex justify-between border-b border-border/50 py-1.5 text-sm last:border-0"><span className="min-w-0 truncate">{q.name(p.a)} ⇄ {q.name(p.b)}</span><span className="font-mono text-xs">{p.count} trades</span></div>)}
    </Section>}
    {wins.length > 0 && <Section title="Most lopsided trades">
      {wins.slice(0, 5).map((w) => <div key={w.tradeId} className="flex items-center justify-between gap-2 border-b border-border/50 py-1.5 text-sm last:border-0"><span className="min-w-0 truncate"><b>{q.name(w.winner)}</b> over {q.name(w.loser)} <span className="text-xs text-muted-foreground">{w.season} wk {w.week}</span></span><span className="shrink-0 font-mono text-xs">{w.won.toFixed(0)}–{w.lost.toFixed(0)} <b className="text-primary">+{w.margin.toFixed(1)}</b></span></div>)}
    </Section>}
  </div>;
}

// ---------- Superlatives ----------
export function SuperlativesTab({ season }: { season?: number }) {
  const q = useLore();
  const [yr, setYr] = useState<number | "all">(season ?? "all");
  const list = yr === "all" ? q.data?.allTime : q.data?.seasons.find((s) => s.season === yr)?.superlatives;
  return (
    <LoreState q={q}>
      {!season && <YearChips years={(q.data?.seasons ?? []).map((s) => s.season)} value={yr} onChange={setYr} allowAll />}
      <SuperlativeGrid list={list ?? []} name={q.name} />
    </LoreState>
  );
}

export function SuperlativeGrid({ list, name }: { list: Lore["allTime"]; name: (id: string) => string }) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {list.map((s) => (
        <div key={s.key} className="panel p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-primary">{s.title}</p>
          <p className="mt-1 text-lg font-black">{name(s.team)}</p>
          <p className="text-xs text-muted-foreground">{s.blurb} · <span className="font-mono">{s.value}</span></p>
        </div>
      ))}
    </div>
  );
}

export function YearChips<T extends number | "all">({ years, value, onChange, allowAll }: { years: number[]; value: T; onChange: (v: any) => void; allowAll?: boolean }) {
  const opts: (number | "all")[] = allowAll ? ["all", ...years] : years;
  return (
    <div className="-mx-1 no-scrollbar mb-4 flex gap-2 overflow-x-auto px-1 pb-1">
      {opts.map((y) => (
        <button key={y} onClick={() => onChange(y)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${value === y ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>
          {y === "all" ? "All-Time" : y}
        </button>
      ))}
    </div>
  );
}

export { Section };
