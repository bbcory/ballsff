import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, Crown, Medal, Swords, Trophy } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { loreQuery, type Lore } from "@/lib/league-lore.functions";
import { DRAFT_SKIP, headToHead, winPct } from "@/lib/league-lore";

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
          <Link key={s.season} to="/history/season/$year" params={{ year: String(s.season) }} search={{ view: s.trophies.champion ? "bracket" : "standings" }} className="panel block p-4 hover:border-primary/50">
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
  const withDrafts = [...(q.data?.draftOnly ?? []), ...(q.data?.seasons ?? [])].filter((s) => s.draft.picks.length).sort((a, b) => b.season - a.season);
  const [yr, setYr] = useState<number | null>(null);
  const [view, setView] = useState<"teams" | "board">("teams");
  const s = withDrafts.find((x) => x.season === yr) ?? withDrafts[0];
  // A draft can exist before any game is played (a new league's startup draft), so this
  // tab doesn't wait for finished games like the rest of History.
  if (q.isLoading) return <p className="panel p-6 text-center text-sm text-muted-foreground">Digging through the archives…</p>;
  if (q.error) return <p className="panel p-6 text-center text-sm text-destructive">{q.error instanceof Error ? q.error.message : "Couldn't load history"}</p>;
  return !s ? <p className="panel p-6 text-center text-sm text-muted-foreground">No draft boards saved yet. A draft shows up here once it's finished.</p> : (
    <>
      <YearChips years={withDrafts.map((x) => x.season)} value={s.season} onChange={setYr} />
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface p-1" role="tablist" aria-label="Draft view">
        {([["teams", "Rosters by team"], ["board", "Full board"]] as const).map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)} className={`h-9 rounded-lg text-xs font-semibold ${view === k ? "bg-primary/15 text-primary" : "text-muted-foreground"}`}>{label}</button>
        ))}
      </div>
      {view === "teams" ? <DraftByTeam key={s.season} draft={s.draft} name={q.name} season={s.season} sport={q.data?.sport ?? "nfl"} /> : <DraftBoard draft={s.draft} name={q.name} />}
    </>
  );
}

type DraftPick = Lore["seasons"][number]["draft"]["picks"][number];
const POS_ORDER = ["QB", "RB", "WR", "TE", "K", "PK", "DST", "D/ST", "DEF", "DL", "LB", "DB"];

/**
 * Each team's original drafted roster for a season: every pick in order with round and
 * pick number, position counts, the team's best value pick and points from its picks
 * (when the season has been played). Pick a team from the chips.
 */
export function DraftByTeam({ draft, name, season, sport }: { draft: Lore["seasons"][number]["draft"]; name: (id: string) => string; season: number; sport: string }) {
  const byTeam = useMemo(() => {
    const m = new Map<string, DraftPick[]>();
    for (const p of draft.picks) m.set(p.team, [...(m.get(p.team) ?? []), p]);
    // Teams in the order of their first pick (draft order).
    return [...m.entries()].sort((a, b) => (a[1][0]?.overall ?? 0) - (b[1][0]?.overall ?? 0));
  }, [draft.picks]);
  const [team, setTeam] = useState<string | null>(null);
  const current = byTeam.find(([t]) => t === team) ?? byTeam[0];
  const chipRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    chipRow.current?.querySelector<HTMLElement>("[data-active='true']")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  }, [current?.[0]]);
  if (!current) return null;
  const [teamId, picks] = current;
  const teamsCount = byTeam.length;
  const hasPts = draft.picks.some((p) => p.pts > 0);
  const counts = new Map<string, number>();
  for (const p of picks) counts.set(p.pos || "?", (counts.get(p.pos || "?") ?? 0) + 1);
  const posRank = (pos: string) => { const i = POS_ORDER.indexOf(pos); return i < 0 ? 99 : i; };
  const posList = [...counts.entries()].sort((a, b) => posRank(a[0]) - posRank(b[0]));
  const total = picks.reduce((n, p) => n + p.pts, 0);
  const steal = hasPts ? [...picks].filter((p) => !p.skip).sort((a, b) => b.value - a.value)[0] : undefined;
  const bust = hasPts ? [...picks].filter((p) => !p.skip && p.round <= 3).sort((a, b) => a.value - b.value)[0] : undefined;
  const slot = picks[0] ? ((picks[0].overall - 1) % Math.max(1, teamsCount)) + 1 : null;
  // The app's own season has weekly points but no lineups, so "started" points stay 0 there.
  const hasGames = picks.some((p) => (p.journey?.season.games ?? 0) > 0);
  const withPts = picks.reduce((n, p) => n + (p.journey?.withTeam.pts ?? 0), 0);
  const stillHere = picks.filter((p) => p.journey ? p.journey.endTeam === teamId : true).length;

  return (
    <>
      <div ref={chipRow} className="-mx-1 no-scrollbar mb-3 flex snap-x gap-2 overflow-x-auto overscroll-x-contain px-1 pb-1">
        {byTeam.map(([t, ps]) => (
          <button key={t} type="button" data-active={t === teamId} onClick={() => setTeam(t)} className={`shrink-0 snap-start rounded-full border px-3 py-1.5 text-xs font-semibold ${t === teamId ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>
            <span className="mr-1 font-mono text-[10px] opacity-70">{((ps[0]?.overall ?? 1) - 1) % Math.max(1, teamsCount) + 1}</span>{name(t)}
          </button>
        ))}
      </div>

      <section className="panel mb-3 p-4">
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{season} draft · {slot ? `pick ${slot}` : ""} · {picks.length} players</p>
        <h3 className="mt-0.5 font-display text-2xl uppercase leading-none">{name(teamId)}</h3>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {posList.map(([pos, n]) => <span key={pos} className="rounded-md border border-border bg-surface-2 px-2 py-0.5 text-[11px] font-semibold"><span className="text-muted-foreground">{pos}</span> {n}</span>)}
        </div>
        {(hasPts || hasGames) && (
          <div className="mt-3 grid grid-cols-4 gap-2 text-center">
            <div className="rounded-lg bg-surface-2 py-2"><p className="font-display text-lg leading-none">{(hasPts ? total : withPts).toFixed(0)}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{hasPts ? "Started pts" : "Pts for team"}</p></div>
            <div className="rounded-lg bg-surface-2 py-2"><p className="font-display text-lg leading-none">{stillHere}/{picks.length}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">Kept</p></div>
            <div className="rounded-lg bg-surface-2 px-1 py-2"><p className="truncate text-[12px] font-semibold leading-tight text-success">{steal?.name ?? "—"}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">Best pick</p></div>
            <div className="rounded-lg bg-surface-2 px-1 py-2"><p className="truncate text-[12px] font-semibold leading-tight text-destructive">{bust && bust.value < 0 ? bust.name : "—"}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">Biggest miss</p></div>
          </div>
        )}
      </section>

      <p className="mb-2 px-1 text-[11px] text-muted-foreground">Tap a player for points per game, trades and where he ended up.</p>
      <div className="space-y-2">
        {picks.map((p) => <DraftPickCard key={p.overall} p={p} teamId={teamId} name={name} sport={sport} hasPts={hasPts} />)}
      </div>
    </>
  );
}

const POS_TONE: Record<string, string> = {
  QB: "bg-chart-1/15 text-chart-1 ring-chart-1/50", RB: "bg-chart-2/15 text-chart-2 ring-chart-2/50",
  WR: "bg-chart-3/15 text-chart-3 ring-chart-3/50", TE: "bg-chart-4/15 text-chart-4 ring-chart-4/50",
};
const posTone = (pos: string) => POS_TONE[pos.toUpperCase()] ?? "bg-chart-5/15 text-chart-5 ring-chart-5/50";

function PickPhoto({ id, name, pos, sport }: { id: string; name: string; pos: string; sport: string }) {
  const numeric = /^\d+$/.test(id);
  const league = sport === "nba" ? "nba" : sport === "nfl" || !sport ? "nfl" : null;
  const sources = numeric && league && !DRAFT_SKIP.has(pos.toUpperCase()) ? [`https://a.espncdn.com/i/headshots/${league}/players/full/${id}.png`] : [];
  const [failed, setFailed] = useState(false);
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  return (
    <span className={`relative inline-flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-surface-2 ring-2 ${posTone(pos)}`}>
      {sources[0] && !failed
        ? <img decoding="async" src={sources[0]} alt="" loading="lazy" className="h-full w-full scale-110 object-cover object-top" onError={() => setFailed(true)} />
        : <span className="font-display text-base">{initials}</span>}
    </span>
  );
}

function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: string | undefined; tone?: string | undefined }) {
  return (
    <div className="rounded-xl bg-surface-2 px-2.5 py-2">
      <p className="truncate text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className={`mt-0.5 font-display text-xl leading-none tabular-nums ${tone ?? ""}`}>{value}</p>
      {sub && <p className="mt-1 truncate text-[10px] text-muted-foreground">{sub}</p>}
    </div>
  );
}

/** One drafted player: a roomy row that opens into his season story. */
function DraftPickCard({ p, teamId, name, sport, hasPts }: { p: DraftPick; teamId: string; name: (id: string) => string; sport: string; hasPts: boolean }) {
  const [open, setOpen] = useState(false);
  const j = p.journey;
  const pos = (p.pos || "—").toUpperCase();
  const firstLeave = j?.path.find((s) => s.from === teamId);
  const status = !j ? null
    : firstLeave?.kind === "trade" ? { text: `Traded → ${name(firstLeave.to ?? "")}`, tone: "bg-warning/15 text-warning" }
    : firstLeave ? { text: "Dropped", tone: "bg-destructive/15 text-destructive" }
    : j.endTeam === teamId ? { text: j.keptSeasons ? `Kept +${j.keptSeasons} yr` : "Kept", tone: "bg-success/15 text-success" }
    : null;
  const tag = hasPts && !p.skip && p.value >= 12 ? { t: "Steal", c: "text-success" } : hasPts && !p.skip && p.round <= 3 && p.value <= -12 ? { t: "Bust", c: "text-destructive" } : null;
  const headline = j?.withTeam.ppg ?? j?.season.ppg ?? null;
  const fmt = (n: number | null | undefined) => (n == null ? "—" : n.toFixed(1));
  const finishDiff = j?.finish != null ? j.posRank - j.finish : null;
  const afterLabel = j?.after?.kind === "trade" ? "Since traded" : "After leaving";

  return (
    <div className={`panel overflow-hidden p-0 transition-shadow ${open ? "ring-1 ring-primary/40" : ""}`}>
      <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} className="flex w-full items-center gap-3 px-3 py-3 text-left active:bg-surface-2/60">
        <span className="flex w-11 shrink-0 flex-col items-center rounded-lg border border-border bg-surface-2 py-1.5">
          <span className="font-display text-base leading-none">R{p.round}</span>
          <span className="mt-0.5 font-mono text-[10px] text-muted-foreground">#{p.overall}</span>
        </span>
        <PickPhoto id={p.player} name={p.name} pos={pos} sport={sport} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold leading-tight">{p.name}</span>
          <span className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={`rounded px-1.5 py-px text-[10px] font-bold ring-1 ${posTone(pos)}`}>{pos}{j ? j.posRank : ""}</span>
            {status && <span className={`max-w-[11rem] truncate rounded px-1.5 py-px text-[10px] font-semibold ${status.tone}`}>{status.text}</span>}
            {tag && <b className={`text-[10px] uppercase ${tag.c}`}>{tag.t}</b>}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block font-display text-xl leading-none tabular-nums">{fmt(headline)}</span>
          <span className="block text-[9px] font-bold uppercase tracking-wide text-muted-foreground">ppg</span>
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="border-t border-border/60 bg-surface/40 px-3 pb-3 pt-3">
          {!j || (!j.season.games && !j.path.length) ? (
            <p className="text-xs text-muted-foreground">No game data for this player yet. Points per game show up once weeks are played.</p>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Stat label={`With ${name(teamId)}`} value={fmt(j.withTeam.ppg)} sub={`${j.withTeam.games} games · ${j.withTeam.pts.toFixed(0)} pts`} />
                {j.after
                  ? <Stat label={afterLabel} value={fmt(j.after.ppg)} sub={`${j.after.games} games${j.withTeam.ppg != null && j.after.ppg != null ? ` · ${j.after.ppg >= j.withTeam.ppg ? "+" : ""}${(j.after.ppg - j.withTeam.ppg).toFixed(1)}` : ""}`} tone={j.withTeam.ppg != null && j.after.ppg != null ? (j.after.ppg > j.withTeam.ppg ? "text-success" : "text-destructive") : undefined} />
                  : <Stat label="Whole season" value={fmt(j.season.ppg)} sub={`${j.season.games} games · ${j.season.pts.toFixed(0)} pts`} />}
                <Stat label="Finish" value={j.finish ? `${pos}${j.finish}` : "—"} sub={`Drafted ${pos}${j.posRank}${finishDiff ? ` · ${finishDiff > 0 ? "+" : ""}${finishDiff}` : ""}`} tone={finishDiff ? (finishDiff > 0 ? "text-success" : "text-destructive") : undefined} />
                <Stat label="Best week" value={j.best ? j.best.pts.toFixed(1) : "—"} sub={j.best ? `Week ${j.best.week}` : undefined} />
              </div>
              {(j.after || j.withTeam.started > 0) && (
                <p className="mt-2 text-[11px] text-muted-foreground">
                  {j.after ? `Whole season: ${fmt(j.season.ppg)} ppg over ${j.season.games} games. ` : ""}
                  {j.withTeam.started > 0 ? `Started ${j.withTeam.started} of ${j.withTeam.games} games for ${name(teamId)}.` : ""}
                </p>
              )}

              <p className="mb-1.5 mt-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Path</p>
              <ol className="relative ml-1.5 space-y-2.5 border-l border-border pl-4">
                <PathDot tone="bg-primary" title={`Drafted by ${name(teamId)}`} sub={`Round ${p.round}, pick ${p.overall}`} />
                {j.path.map((s, i) => (
                  <PathDot key={i}
                    tone={s.kind === "trade" ? "bg-warning" : s.kind === "dropped" ? "bg-destructive" : "bg-chart-3"}
                    title={s.kind === "trade" ? `Traded to ${name(s.to ?? "")}` : s.kind === "dropped" ? `Dropped by ${name(s.from ?? "")}` : `Picked up by ${name(s.to ?? "")}`}
                    sub={[s.season !== p.season ? String(s.season) : "", s.approx ? (s.kind === "dropped" ? "Now a free agent" : "") : `Week ${s.week}`, s.kind === "trade" && s.got?.length ? `${name(s.from ?? "")} got ${s.got.join(", ")}` : ""].filter(Boolean).join(" · ") || undefined} />
                ))}
                <PathDot tone={j.endTeam ? "bg-success" : "bg-muted-foreground"}
                  title={j.current
                    ? (j.endTeam ? `${j.endTeam === teamId ? "Still on" : "Now on"} ${name(j.endTeam)}` : "Now a free agent")
                    : (j.endTeam ? `${j.endTeam === teamId ? "Stayed with" : "Ended the season with"} ${name(j.endTeam)}` : "Ended the season unrostered")}
                  sub={j.keptSeasons ? `${name(teamId)} had him ${j.keptSeasons} more season${j.keptSeasons === 1 ? "" : "s"}` : undefined} />
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function PathDot({ tone, title, sub }: { tone: string; title: string; sub?: string | undefined }) {
  return (
    <li className="relative">
      <span className={`absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full ring-2 ring-background ${tone}`} />
      <p className="text-[13px] font-semibold leading-tight">{title}</p>
      {sub && <p className="text-[11px] leading-snug text-muted-foreground">{sub}</p>}
    </li>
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
type LoreData = NonNullable<ReturnType<typeof useLore>["data"]>;
type TradeRow = LoreData["trades"][number];
type Stats = LoreData["tradeStats"];
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(1)}`;

export function TradesTab({ season, team: teamProp }: { season?: number; team?: string }) {
  const q = useLore();
  const [yr, setYr] = useState<number | "all">(season ?? "all");
  const [teamSel, setTeamSel] = useState<string>("");
  const [sort, setSort] = useState<"new" | "lopsided" | "big">("new");
  const [open, setOpen] = useState<string | null>(null);
  const team = teamProp ?? (teamSel || undefined);
  const years = useMemo(() => [...new Set((q.data?.trades ?? []).map((t) => t.season))].sort((a, b) => b - a), [q.data]);
  const list = useMemo(() => {
    const l = (q.data?.trades ?? []).filter((t) => (yr === "all" || t.season === yr) && (!team || t.teamA === team || t.teamB === team));
    if (sort === "lopsided") return [...l].sort((a, b) => Math.abs(b.value.a - b.value.b) - Math.abs(a.value.a - a.value.b));
    if (sort === "big") return [...l].sort((a, b) => b.aGets.length + b.bGets.length - (a.aGets.length + a.bGets.length));
    return l;
  }, [q.data, yr, team, sort]);
  const stats: Stats | undefined = yr === "all" ? q.data?.tradeStats : (q.data?.tradeStatsBySeason?.[String(yr)] as Stats | undefined);
  const nt = (q.data?.seasons ?? []).filter((s) => s.noTrade.length && (yr === "all" || s.season === yr));
  const managers = useMemo(() => [...new Set((q.data?.trades ?? []).flatMap((t) => [t.teamA, t.teamB]))].sort((a, b) => q.name(a).localeCompare(q.name(b))), [q.data, q.name]);
  return (
    <LoreState q={q}>
      {!season && <YearChips years={years} value={yr} onChange={setYr} allowAll />}
      {!teamProp && managers.length > 2 && <select aria-label="Manager" value={teamSel} onChange={(e) => setTeamSel(e.target.value)} className="mb-3 h-9 w-full rounded-md border border-border bg-surface px-2 text-sm">
        <option value="">Every manager</option>{managers.map((m) => <option key={m} value={m}>{q.name(m)}</option>)}
      </select>}
      {stats && stats.summary.trades > 0 && <TradeStatsPanel stats={stats} team={team} onOpen={setOpen} allTime={yr === "all"} />}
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
      <div className="mb-2 mt-4 flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{list.length} trade{list.length === 1 ? "" : "s"}</p>
        <div className="flex gap-1">{([["new", "Newest"], ["lopsided", "Most lopsided"], ["big", "Biggest"]] as const).map(([k, l]) => <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)} className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${sort === k ? "border-primary/60 bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>{l}</button>)}</div>
      </div>
      {list.length === 0 ? <p className="panel p-6 text-center text-sm text-muted-foreground">No trades found.</p> : (
        <div className="space-y-2">
          <ExpandList items={list} initial={8} render={(t) => <TradeCard t={t} name={q.name} onOpen={() => setOpen(t.id)} />} />
        </div>
      )}
      <TradeDetail id={open} onClose={() => setOpen(null)} onOpen={setOpen} />
    </LoreState>
  );
}

function TradeCard({ t, name, onOpen }: { t: TradeRow; name: (id: string) => string; onOpen: () => void }) {
  const win = t.value.a === t.value.b ? null : t.value.a > t.value.b ? t.teamA : t.teamB;
  const side = (tm: string, gets: TradeRow["aGets"], v: number) => (
    <div className="min-w-0 flex-1">
      <p className="truncate text-sm font-bold">{name(tm)} {win === tm && <Medal className="inline h-3.5 w-3.5 text-primary" />}</p>
      {gets.map((p) => <p key={p.id} className="truncate text-xs text-muted-foreground">+ {p.name} <span className="opacity-70">{p.pos}</span></p>)}
      <p className="mt-1 font-mono text-xs">{v.toFixed(1)} pts of value</p>
    </div>
  );
  return (
    <button type="button" onClick={onOpen} className="panel block w-full p-3 text-left transition hover:border-primary/40">
      <p className="mb-2 flex items-center justify-between text-xs font-bold uppercase tracking-widest text-muted-foreground"><span>{t.season} · Week {t.week}{t.flips ? <span className="ml-1.5 rounded bg-surface px-1 normal-case tracking-normal">includes a flip</span> : null}</span>{win && <span className="font-mono normal-case tracking-normal text-primary">+{Math.abs(t.value.a - t.value.b).toFixed(1)}</span>}</p>
      <div className="flex gap-3">{side(t.teamA, t.aGets, t.value.a)}{side(t.teamB, t.bGets, t.value.b)}</div>
    </button>
  );
}

/** One trade, every number: who got whom, what each player scored for his new team after vs his old team before, and the verdict. */
function TradeDetail({ id, onClose, onOpen }: { id: string | null; onClose: () => void; onOpen: (id: string) => void }) {
  const q = useLore();
  const t = q.data?.trades.find((x) => x.id === id) ?? null;
  const assets = (q.data?.tradeStats.assets ?? []).filter((a) => a.tradeId === id);
  const later = (player: string) => (q.data?.tradeStats.assets ?? []).filter((a) => a.player === player && a.tradeId !== id && (t ? a.season > t.season || (a.season === t.season && a.week > t.week) : false));
  const history = t ? (q.data?.trades ?? []).filter((x) => x.id !== t.id && [x.teamA, x.teamB].sort().join() === [t.teamA, t.teamB].sort().join()) : [];
  const ppg = (pts: number, n: number) => (n ? (pts / n).toFixed(1) : "—");
  return (
    <Sheet open={Boolean(t)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto">
        {t && <>
          <SheetHeader><SheetTitle>{t.season} · Week {t.week} trade</SheetTitle>
            <SheetDescription>{t.value.a === t.value.b ? "Even so far." : `${q.name(t.value.a > t.value.b ? t.teamA : t.teamB)} won it by ${Math.abs(t.value.a - t.value.b).toFixed(1)} points.`} Value = points a player scored in that team's starting lineup after the deal. If they traded him away again, he counts what he scored for them plus his share of what they got for him.</SheetDescription></SheetHeader>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {([[t.teamA, t.aGets, t.value.a, t.value.b], [t.teamB, t.bGets, t.value.b, t.value.a]] as const).map(([tm, gets, mine, theirs]) => (
              <div key={tm} className={`rounded-xl border p-3 ${mine > theirs ? "border-primary/50 bg-primary/5" : "border-border"}`}>
                <div className="flex items-baseline justify-between gap-2"><p className="min-w-0 truncate font-display text-xl uppercase">{q.name(tm)}</p><span className={`font-mono text-sm ${mine > theirs ? "text-primary" : mine < theirs ? "text-destructive" : ""}`}>{signed(r1n(mine - theirs))}</span></div>
                <p className="text-[11px] text-muted-foreground">Value got {mine.toFixed(1)} · value given {theirs.toFixed(1)}</p>
                <ul className="mt-2 space-y-2">{gets.map((p) => { const a = assets.find((x) => x.player === p.id && x.to === tm); const again = later(p.id); return <li key={p.id} className="rounded-lg bg-surface px-2.5 py-2">
                  <p className="text-sm font-semibold">{p.name} <span className="text-xs font-normal text-muted-foreground">{p.pos}</span></p>
                  {a ? <div className="mt-1 grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <span><b className="text-foreground">{a.pts.toFixed(1)}</b> pts · {a.starts} starts<br /><span className="text-muted-foreground">{ppg(a.pts, a.starts)} a start for {q.name(tm)}</span></span>
                    <span className="text-muted-foreground">Before: {ppg(a.beforePts, a.beforeStarts)} a start<br />for {q.name(a.from)} ({a.beforeStarts})</span>
                  </div> : <p className="text-[11px] text-muted-foreground">No box scores for this season.</p>}
                  {a?.flip && (() => { const f = q.data?.trades.find((x) => x.id === a.flip!.tradeId); const got = f ? (f.teamA === tm ? f.aGets : f.bGets).map((g) => g.name).join(", ") : ""; return <button type="button" className="mt-1 block w-full rounded-md border border-primary/30 bg-primary/5 px-2 py-1.5 text-left text-[11px]" onClick={() => onOpen(a.flip!.tradeId)}>Flipped in week {a.flip.week}{got ? ` for ${got}` : ""}. Counts <b>{a.value.toFixed(1)}</b>: {a.flip.held.toFixed(1)} while here + {Math.round(a.flip.share * 100)}% of that deal's return →</button>; })()}
                  {!a?.flip && again.length > 0 && <button type="button" className="mt-1 text-[11px] font-semibold text-primary" onClick={() => onOpen(again[0]!.tradeId)}>Traded again: {again[0]!.season} wk {again[0]!.week} to {q.name(again[0]!.to)} →</button>}
                </li>; })}</ul>
              </div>
            ))}
          </div>
          {history.length > 0 && <div className="mt-4"><p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Other trades between these two ({history.length})</p>
            <div className="mt-2 space-y-1">{history.map((h) => <button key={h.id} type="button" onClick={() => onOpen(h.id)} className="flex w-full justify-between rounded-md border border-border px-2.5 py-2 text-left text-sm"><span>{h.season} · Week {h.week}</span><span className="font-mono text-xs">{h.value.a.toFixed(0)}–{h.value.b.toFixed(0)}</span></button>)}</div></div>}
        </>}
      </SheetContent>
    </Sheet>
  );
}
const r1n = (n: number) => Math.round(n * 10) / 10;

/** Trade stats for the chosen year (or all-time). Every row opens the trade behind it. */
function TradeStatsPanel({ stats: st, team, onOpen, allTime }: { stats: Stats; team?: string | undefined; onOpen: (id: string) => void; allTime: boolean }) {
  const q = useLore();
  const [journey, setJourney] = useState<string | null>(null);
  const hit = (...ids: string[]) => !team || ids.includes(team);
  const rowCls = "flex w-full items-center justify-between gap-2 border-b border-border/50 py-2 text-left text-sm last:border-0 hover:text-primary";
  const assets = st.bestAssets.filter((x) => hit(x.to, x.from));
  const wins = st.biggestWins.filter((w) => hit(w.winner, w.loser));
  const steals = st.steals.filter((x) => hit(x.to, x.from)), busts = st.busts.filter((x) => hit(x.to, x.from));
  const moved = st.mostTraded.filter((p) => p.times > (allTime ? 1 : 0) && (!team || p.moves.some((m) => m.to === team || m.from === team)));
  const teams = st.teams.filter((t) => hit(t.team));
  const top = st.teams[0];
  const maxWeek = Math.max(1, ...st.byWeek.map((w) => w.count));
  return <div className="mb-3 space-y-3">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      <Tile n={st.summary.trades} label={allTime ? "trades all-time" : "trades"} />
      <Tile n={st.summary.players} label="players moved" />
      {top && <Tile n={q.name(top.team)} label={`best trader · ${signed(top.net)}`} small />}
      {st.summary.busiestWeek ? <Tile n={`Wk ${st.summary.busiestWeek.week}`} label={`busiest · ${st.summary.busiestWeek.count} trades${allTime ? ` (${st.summary.busiestWeek.season})` : ""}`} small /> : <Tile n={st.byPos[0]?.pos ?? "—"} label="most traded position" small />}
    </div>
    {allTime && st.bySeason.length > 1 && <div className="flex flex-wrap gap-1.5 text-xs text-muted-foreground">{st.bySeason.map((s) => <span key={s.season} className="rounded-full border border-border px-2 py-0.5"><b className="text-foreground">{s.count}</b> in {s.season}</span>)}</div>}

    {wins.length > 0 && <Section title="Most lopsided trades">
      <ExpandList items={wins} initial={4} render={(w) => <button type="button" key={w.tradeId} onClick={() => onOpen(w.tradeId)} className={rowCls}><span className="min-w-0 truncate"><b>{q.name(w.winner)}</b> over {q.name(w.loser)} <span className="text-xs text-muted-foreground">{w.season} wk {w.week}</span></span><span className="shrink-0 font-mono text-xs">{w.won.toFixed(0)}–{w.lost.toFixed(0)} <b className="text-primary">+{w.margin.toFixed(1)}</b></span></button>} />
    </Section>}

    <Section title="Trade standings">
      <p className="mb-1 text-xs text-muted-foreground">Won–lost: each deal is decided by value (points the players scored in your starting lineup after it; a player you flipped counts his share of what you got for him). The +/− numbers count every point once, where it was scored. Tap a team for its best and worst trade.</p>
      {teams.map((t) => <TeamTradeRow key={t.team} t={t} name={q.name} onOpen={onOpen} />)}
    </Section>

    {assets.length > 0 && <Section title="Best players traded for">
      <ExpandList items={assets} initial={5} render={(x) => <button type="button" key={`${x.tradeId}-${x.player}`} onClick={() => onOpen(x.tradeId)} className={`${rowCls} flex-col items-stretch`}><span className="flex items-center justify-between gap-2"><b className="min-w-0 truncate">{x.name} <span className="text-xs font-normal text-muted-foreground">{x.pos}</span></b><span className="shrink-0 font-mono text-xs">{x.pts.toFixed(1)} pts · {x.starts} starts</span></span><span className="text-xs text-muted-foreground">{q.name(x.to)} got him from {q.name(x.from)} · {x.season} wk {x.week}</span></button>} />
    </Section>}

    {(steals.length > 0 || busts.length > 0) && <div className="grid gap-3 sm:grid-cols-2">
      {steals.length > 0 && <Section title="Steals">
        <p className="mb-1 text-xs text-muted-foreground">Points per start jumped after the trade.</p>
        <ExpandList items={steals} initial={4} render={(x) => <button type="button" key={`${x.tradeId}-${x.player}`} onClick={() => onOpen(x.tradeId)} className={rowCls}><span className="min-w-0 truncate"><b>{x.name}</b> <span className="text-xs text-muted-foreground">to {q.name(x.to)}</span></span><span className="shrink-0 font-mono text-xs">{x.ppgBefore} → <b className="text-primary">{x.ppgAfter}</b></span></button>} />
      </Section>}
      {busts.length > 0 && <Section title="Busts">
        <p className="mb-1 text-xs text-muted-foreground">Points per start fell off after the trade.</p>
        <ExpandList items={busts} initial={4} render={(x) => <button type="button" key={`${x.tradeId}-${x.player}`} onClick={() => onOpen(x.tradeId)} className={rowCls}><span className="min-w-0 truncate"><b>{x.name}</b> <span className="text-xs text-muted-foreground">to {q.name(x.to)}</span></span><span className="shrink-0 font-mono text-xs">{x.ppgBefore} → <b className="text-destructive">{x.ppgAfter}</b></span></button>} />
      </Section>}
    </div>}

    {moved.length > 0 && <Section title={allTime ? "Most traded players" : "Players moved"}>
      <ExpandList items={moved} initial={5} render={(p) => <div key={p.player} className="border-b border-border/50 py-2 text-sm last:border-0">
        <button type="button" onClick={() => setJourney(journey === p.player ? null : p.player)} className="flex w-full items-center justify-between gap-2 text-left"><span className="min-w-0 truncate"><b>{p.name}</b> <span className="text-xs text-muted-foreground">{p.pos}{allTime ? ` · ${p.seasons.join(", ")}` : ""}</span></span><span className="shrink-0 font-mono text-xs">{p.times}× · {p.teams.length} team{p.teams.length === 1 ? "" : "s"}</span></button>
        {journey === p.player && <ol className="mt-1.5 space-y-1 border-l-2 border-primary/40 pl-3">{p.moves.map((m) => <li key={m.tradeId}><button type="button" onClick={() => onOpen(m.tradeId)} className="text-left text-xs hover:text-primary">{m.season} wk {m.week}: {q.name(m.from)} → <b>{q.name(m.to)}</b></button></li>)}</ol>}
      </div>} />
    </Section>}

    {st.partners.filter((p) => hit(p.a, p.b)).length > 0 && <Section title="Favorite trade partners">
      {st.partners.filter((p) => hit(p.a, p.b)).slice(0, 6).map((p) => <button type="button" key={`${p.a}-${p.b}`} onClick={() => onOpen(p.tradeIds[p.tradeIds.length - 1]!)} className={rowCls}><span className="min-w-0 truncate">{q.name(p.a)} ⇄ {q.name(p.b)}</span><span className="font-mono text-xs">{p.count} trade{p.count === 1 ? "" : "s"}</span></button>)}
    </Section>}

    {st.byWeek.length > 1 && <Section title="When trades happen">
      <div className="flex h-20 items-end gap-1">{st.byWeek.map((w) => <div key={w.week} className="flex flex-1 flex-col items-center gap-1"><div className="w-full rounded-t bg-primary/60" style={{ height: `${(w.count / maxWeek) * 56}px` }} title={`${w.count} in week ${w.week}`} /><span className="text-[9px] text-muted-foreground">{w.week}</span></div>)}</div>
      {st.byPos.length > 0 && <p className="mt-2 text-xs text-muted-foreground">Positions moved: {st.byPos.map((x) => `${x.pos} ${x.count}`).join(" · ")}</p>}
    </Section>}
  </div>;
}

function Tile({ n, label, small }: { n: number | string; label: string; small?: boolean }) {
  return <div className="panel p-3"><p className={`truncate font-display uppercase leading-none ${small ? "text-lg" : "text-3xl"}`}>{n}</p><p className="mt-1 truncate text-[11px] text-muted-foreground">{label}</p></div>;
}

function TeamTradeRow({ t, name, onOpen }: { t: Stats["teams"][number]; name: (id: string) => string; onOpen: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  return <div className="border-b border-border/50 py-2 text-sm last:border-0">
    <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center justify-between gap-2 text-left"><span className="min-w-0 truncate font-semibold">{name(t.team)} <span className="text-xs font-normal text-muted-foreground">{t.won}–{t.lost}{t.even ? `–${t.even}` : ""} in {t.trades}</span></span><span className="shrink-0 font-mono text-xs">+{t.got.toFixed(0)} / −{t.gave.toFixed(0)} <b className={t.net > 0 ? "text-primary" : t.net < 0 ? "text-destructive" : ""}>{signed(t.net)}</b></span></button>
    {open && <div className="mt-1.5 flex flex-wrap gap-2">
      {t.best && <button type="button" onClick={() => onOpen(t.best!.tradeId)} className="rounded-md border border-primary/40 px-2 py-1 text-xs">Best trade <b className="text-primary">{signed(t.best.margin)}</b> →</button>}
      {t.worst && t.worst.tradeId !== t.best?.tradeId && <button type="button" onClick={() => onOpen(t.worst!.tradeId)} className="rounded-md border border-destructive/40 px-2 py-1 text-xs">Worst trade <b className="text-destructive">{signed(t.worst.margin)}</b> →</button>}
    </div>}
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
    <div className="-mx-1 no-scrollbar mb-4 flex gap-2 overflow-x-auto overscroll-x-contain px-1 pb-1 [touch-action:pan-x_pan-y] [-webkit-overflow-scrolling:touch]">
      {opts.map((y) => (
        <button key={y} onClick={() => onChange(y)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${value === y ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>
          {y === "all" ? "All-Time" : y}
        </button>
      ))}
    </div>
  );
}

export { Section };
