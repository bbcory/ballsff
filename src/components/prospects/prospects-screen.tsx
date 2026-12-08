/**
 * Prospects (Rookie Research Center): Home, Board, Mock, Past and the prospect page.
 * Stock, Mine (watchlist + your own board) and Compare live in prospect-tools.tsx.
 * App theme. Everything on screen comes from prospects.functions; filtering and sorting
 * are pure in lib/prospects.ts. Charting (PFF) numbers are never shown here.
 */
import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Search, Star } from "lucide-react";

import { DraftScene, Headshot } from "@/components/draft-night/parts";
import { LoadingLine } from "@/components/loading";
import { boardView, PROSPECT_SPORTS, sortableStats, statGroups, type BoardRow, type BoardSort, type ProspectDetail, type ProspectSport } from "@/lib/prospects";
import { useAuth } from "@/lib/auth";
import { myProspectsQuery, pastClassQuery, prospectBoardQuery, prospectDetailQuery, prospectsHomeQuery, prospectsSignedIn } from "@/lib/prospects.functions";
import { editionLabel } from "@/lib/scouting";
import { cn } from "@/lib/utils";

import { GradeBadge, Problem, Section, Trend, when } from "./prospect-bits";
import { ComparePage, ComparePicker, LeagueCard, LeagueHome, MineTab, ProspectActions, StockTab } from "./prospect-tools";

export type ProspectsSearch = { sport?: ProspectSport; tab?: "board" | "mock" | "past" | "stock" | "mine"; p?: string; vs?: string; year?: number; pos?: string };
const SPORT_LABEL: Record<ProspectSport, string> = { nfl: "NFL", nba: "NBA", nhl: "NHL", mlb: "MLB" };
const TABS = [["home", "Home"], ["board", "Board"], ["stock", "Stock"], ["mine", "Mine"], ["mock", "Mock"], ["past", "Past"]] as const;

export function ProspectsScreen() {
  const search = useSearch({ strict: false }) as ProspectsSearch;
  const navigate = useNavigate();
  const { ready, user, isSiteAdmin } = useAuth();
  // Tell the queries which door to use (signed in or public) before any of them run.
  prospectsSignedIn(Boolean(user));
  // Everyone gets the NFL; the other sports stay with the site admin until their classes have data.
  const sport: ProspectSport = isSiteAdmin ? search.sport ?? "nfl" : "nfl";
  const tab = search.tab ?? "home";
  const go = (patch: { [K in keyof ProspectsSearch]?: ProspectsSearch[K] | undefined }) => void navigate({ to: "/prospects" as never, search: ((s: ProspectsSearch) => { const next = { ...s, ...patch } as Record<string, unknown>; for (const k of Object.keys(next)) if (next[k] === undefined) delete next[k]; return next; }) as never, replace: !("p" in patch) });
  const open = (id: string) => go({ p: id });
  const [picking, setPicking] = useState(false);

  return (
    <DraftScene scene="app" title="Prospects" subtitle={`${SPORT_LABEL[sport]} draft research`} fallback="/live">
      {!ready ? <LoadingLine>Loading…</LoadingLine> : search.p ? (
        search.vs && search.vs !== search.p
          ? <ComparePage id={search.p} vs={search.vs} onBack={() => go({ vs: undefined })} onChange={() => { setPicking(true); go({ vs: undefined }); }} open={(id) => go({ p: id, vs: undefined })} />
          : <ProspectPage id={search.p} onBack={() => { setPicking(false); go({ p: undefined, vs: undefined }); }} picking={picking} setPicking={setPicking} onVs={(vs) => go({ vs })} />
      ) : (
        <>
          {isSiteAdmin && <div className="flex gap-1.5">
            {PROSPECT_SPORTS.map((s) => (
              <button key={s} type="button" onClick={() => go({ sport: s === "nfl" ? undefined : s, year: undefined, pos: undefined })} className={cn("h-9 flex-1 rounded-lg border text-xs font-bold", sport === s ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}>{SPORT_LABEL[s]}</button>
            ))}
          </div>}
          <nav className="grid grid-cols-6 gap-1 rounded-xl border border-border bg-surface-2 p-1">
            {TABS.map(([k, label]) => (
              <button key={k} type="button" onClick={() => go({ tab: k === "home" ? undefined : k, year: undefined, pos: undefined })} className={cn("h-9 rounded-lg text-[11px] font-bold", tab === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}>{label}</button>
            ))}
          </nav>
          {tab === "home" && <HomeTab sport={sport} open={open} toBoard={() => go({ tab: "board" })} />}
          {tab === "board" && <BoardTab sport={sport} year={search.year} pos={search.pos} setYear={(y) => go({ year: y, pos: undefined })} setPos={(p) => go({ pos: p })} open={open} />}
          {tab === "stock" && <StockTab sport={sport} open={open} />}
          {tab === "mine" && <MineTab sport={sport} open={open} />}
          {tab === "mock" && <MockTab sport={sport} />}
          {tab === "past" && <PastTab sport={sport} year={search.year} pos={search.pos} setYear={(y) => go({ year: y })} setPos={(p) => go({ pos: p })} />}
        </>
      )}
    </DraftScene>
  );
}

/* ---------------- Home ---------------- */

function HomeTab({ sport, open, toBoard }: { sport: ProspectSport; open: (id: string) => void; toBoard: () => void }) {
  const q = useQuery(prospectsHomeQuery(sport));
  if (q.isLoading) return <LoadingLine>Loading the class…</LoadingLine>;
  if (q.error) return <Problem error={q.error} />;
  const d = q.data!;
  if (!d.count) return <Empty sport={sport} />;
  const movers = [...d.risers.map((m) => ({ ...m, up: true })), ...d.fallers.map((m) => ({ ...m, up: false }))];
  return (
    <div className="space-y-3">
      {d.edition?.headline && (
        <section className="panel p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-primary">This week's mock · {editionLabel(d.edition.key)}</p>
          <p className="mt-1 font-display text-2xl uppercase leading-none">{d.edition.headline}</p>
          <ul className="mt-2 space-y-1 text-[13px] leading-snug text-muted-foreground">{d.edition.lines.slice(0, 3).map((l) => <li key={l}>{l}</li>)}</ul>
        </section>
      )}
      <LeagueHome sport={sport} open={open} />
      <button type="button" onClick={toBoard} className="panel flex w-full items-center gap-3 p-3 text-left">
        <Search className="h-5 w-5 shrink-0 text-muted-foreground" />
        <span className="min-w-0 flex-1 text-sm"><span className="font-bold">{d.count} prospects</span> <span className="text-muted-foreground">in the {d.year} class. Search, filter and sort the board.</span></span>
      </button>
      {movers.length > 0 && (
        <section className="panel p-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">Movers{d.edition?.prev ? ` since ${editionLabel(d.edition.prev)}` : ""}</p>
          <div className="mt-1 divide-y divide-border">
            {movers.map((m) => (
              <button key={`${m.name}${m.up}`} type="button" disabled={!m.prospectId} onClick={() => m.prospectId && open(m.prospectId)} className="block w-full py-2 text-left">
                <span className="flex items-center gap-2">
                  {m.up ? <ArrowUp className="h-4 w-4 shrink-0 text-success" /> : <ArrowDown className="h-4 w-4 shrink-0 text-destructive" />}
                  <span className="min-w-0 flex-1 truncate text-sm font-bold">{m.name} <span className="font-normal text-muted-foreground">{m.pos}</span></span>
                  <span className="num shrink-0 text-xs text-muted-foreground">pick {m.from} → <span className="font-bold text-foreground">{m.to}</span></span>
                </span>
                {m.why && <span className="mt-0.5 block pl-6 text-[12px] leading-snug text-muted-foreground">{m.why}</span>}
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="panel p-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">Latest news</p>
        {d.news.length === 0 && <p className="mt-1 text-[13px] text-muted-foreground">No news saved yet. It fills in as each prospect's page is read.</p>}
        <div className="mt-1 divide-y divide-border">
          {d.news.map((n) => (
            <div key={n.link} className="py-2">
              <button type="button" onClick={() => open(n.prospectId)} className="text-[11px] font-bold text-primary">{n.name} · {n.pos}</button>
              <a href={n.link} target="_blank" rel="noopener noreferrer" className="mt-0.5 flex items-start gap-1.5 text-[13px] font-semibold leading-snug">
                <span className="min-w-0 flex-1">{n.headline}</span><ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </a>
              <p className="text-[11px] text-muted-foreground">{when(n.published)}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function Empty({ sport }: { sport: ProspectSport }) {
  return <p className="panel p-4 text-sm text-muted-foreground">No {SPORT_LABEL[sport]} prospects are listed for the next draft yet. This fills in when the class is posted.</p>;
}

/* ---------------- Board ---------------- */

function BoardTab({ sport, year, pos, setYear, setPos, open }: { sport: ProspectSport; year: number | undefined; pos: string | undefined; setYear: (y: number | undefined) => void; setPos: (p: string | undefined) => void; open: (id: string) => void }) {
  const q = useQuery(prospectBoardQuery(sport, year));
  const [text, setText] = useState("");
  const [sort, setSort] = useState<BoardSort>({ by: "bb" });
  const [watching, setWatching] = useState(false);
  const { user } = useAuth();
  const mine = useQuery({ ...myProspectsQuery(sport, q.data?.year ?? 0), enabled: Boolean(user && q.data?.year) });
  const watchSet = useMemo(() => new Set(mine.data?.watch ?? []), [mine.data]);
  const all = q.data?.rows ?? [];
  const rows = useMemo(() => (watching ? all.filter((r) => watchSet.has(r.id)) : all), [all, watching, watchSet]);
  const positions = useMemo(() => [...new Set(rows.map((r) => r.pos).filter(Boolean))], [rows]);
  const inPos = useMemo(() => rows.filter((r) => !pos || r.pos === pos), [rows, pos]);
  const stats = useMemo(() => (pos ? sortableStats(inPos) : []), [inPos, pos]);
  const graded = rows.some((r) => r.grade);
  const active: BoardSort = sort.by === "stat" && !stats.includes(sort.label) ? { by: "bb" } : sort.by === "bb" && !graded ? { by: "rank" } : sort;
  const view = useMemo(() => boardView(rows, { pos, q: text, sort: active }), [rows, pos, text, active]);
  if (q.isLoading) return <LoadingLine>Loading the board…</LoadingLine>;
  if (q.error) return <Problem error={q.error} />;
  const d = q.data!;
  if (!d.rows.length) return <Empty sport={sport} />;
  const statLabel = active.by === "stat" ? active.label : null;
  return (
    <div className="space-y-2.5">
      <div className="flex gap-2">
        <label className="flex h-10 min-w-0 flex-1 items-center gap-2 rounded-lg border border-border bg-surface px-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Player or school" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" />
        </label>
        {d.years.length > 1 && (
          <select aria-label="Draft class" value={d.year} onChange={(e) => setYear(Number(e.target.value) === d.years[0] ? undefined : Number(e.target.value))} className="h-10 shrink-0 rounded-lg border border-border bg-surface px-2 text-xs font-semibold text-foreground">
            {d.years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        )}
      </div>
      <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5" data-no-pull>
        {watchSet.size > 0 && <button type="button" onClick={() => setWatching(!watching)} className={cn("inline-flex h-8 shrink-0 items-center gap-1 rounded-full border px-3 text-xs font-bold", watching ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}><Star className={cn("h-3.5 w-3.5", watching && "fill-current")} />Watching</button>}
        {[undefined, ...positions].map((p) => (
          <button key={p ?? "all"} type="button" onClick={() => { setPos(p); setSort({ by: "bb" }); }} className={cn("h-8 shrink-0 rounded-full border px-3 text-xs font-bold", pos === p ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}>{p ?? "All"}</button>
        ))}
      </div>
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground">Sort</span>
        <select aria-label="Sort by" value={active.by === "stat" ? `stat:${active.label}` : active.by} onChange={(e) => { const v = e.target.value; setSort(v.startsWith("stat:") ? { by: "stat", label: v.slice(5) } : v === "name" ? { by: "name" } : v === "rank" ? { by: "rank" } : { by: "bb" }); }} className="h-8 rounded-lg border border-border bg-surface px-2 text-xs font-semibold text-foreground">
          {graded && <option value="bb">BB grade</option>}
          <option value="rank">Outside board</option>
          <option value="name">Name</option>
          {stats.map((l) => <option key={l} value={`stat:${l}`}>{l} (this season)</option>)}
        </select>
        <span className="ml-auto text-muted-foreground">{view.length} shown</span>
      </div>
      {!pos && <p className="text-[11px] text-muted-foreground">Pick a position to sort by a stat.</p>}
      {graded && <p className="text-[11px] leading-snug text-muted-foreground">BB grade is our own: outside opinion 50%, how he played 20%, age 20%, production 10% (20% for RBs and LBs, where it predicted pro careers best), each against the class at his position. The weights were set by testing against the 2019 to 2023 drafts.</p>}
      <div className="panel divide-y divide-border overflow-hidden">
        {view.map((r) => <BoardLine key={r.id} r={r} statLabel={statLabel} byGrade={active.by === "bb"} onOpen={() => open(r.id)} />)}
        {view.length === 0 && <p className="p-3 text-sm text-muted-foreground">Nobody matches that.</p>}
      </div>
    </div>
  );
}

function BoardLine({ r, statLabel, byGrade, onOpen }: { r: BoardRow; statLabel: string | null; byGrade: boolean; onOpen: () => void }) {
  const i = statLabel && r.stat ? r.stat.labels.indexOf(statLabel) : -1;
  return (
    <button type="button" onClick={onOpen} className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left">
      <span className="num w-7 shrink-0 pt-1 text-center text-sm font-extrabold text-muted-foreground">{byGrade ? r.grade?.rank ?? "·" : r.rank ?? "·"}</span>
      <Headshot src={r.headshot} name={r.name} className="h-9 w-9 text-xs" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5"><span className="truncate text-sm font-bold">{r.name}</span><Trend n={r.trend} /></span>
        <span className="block truncate text-[11px] text-muted-foreground">{[r.pos + (r.posRank ? ` #${r.posRank}` : ""), r.school, r.size].filter(Boolean).join(" · ")}</span>
        {r.tag && <span className="mt-0.5 block text-[12px] leading-snug text-foreground/85">{r.tag}</span>}
      </span>
      <span className="shrink-0 text-right">
        {statLabel ? (
          <><span className="num block text-sm font-extrabold">{i >= 0 ? r.stat!.values[i] : "–"}</span><span className="block text-[10px] text-muted-foreground">{statLabel}</span></>
        ) : r.grade ? (
          <><GradeBadge letter={r.grade.letter} className="ml-auto h-8 w-9 text-lg" /><span className="mt-0.5 block text-[10px] text-muted-foreground">{byGrade ? (r.rank ? `board #${r.rank}` : "") : `BB #${r.grade.rank}`}</span></>
        ) : r.mockPick ? (
          <><span className="num block text-sm font-extrabold">#{r.mockPick}</span><span className="block max-w-[5.5rem] truncate text-[10px] text-muted-foreground">{r.mockTeam}</span></>
        ) : null}
      </span>
    </button>
  );
}

/* ---------------- Mock ---------------- */

function MockTab({ sport }: { sport: ProspectSport }) {
  const q = useQuery(prospectsHomeQuery(sport));
  const e = q.data?.edition;
  return (
    <section className="panel space-y-2 p-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-primary">Weekly mock draft</p>
      {e?.headline ? <p className="font-display text-2xl uppercase leading-none">{e.headline}</p> : <p className="text-sm text-muted-foreground">No mock for this class yet.</p>}
      {e && <ul className="space-y-1 text-[13px] leading-snug text-muted-foreground">{e.lines.map((l) => <li key={l}>{l}</li>)}</ul>}
      <Link to={"/mock-draft-monthly" as never} search={{ sport } as never} className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">Open the full mock</Link>
      <p className="text-[11px] text-muted-foreground">Every pick with a value tag, a grade for each team, and how the class rates. New every Tuesday.</p>
    </section>
  );
}

/* ---------------- Prospect page ---------------- */

const OUTCOME_TONE: Record<string, string> = { star: "text-success", starter: "text-primary", contributor: "text-foreground", backup: "text-muted-foreground" };
const PAST_GROUPS = ["QB", "RB", "WR", "TE", "OL", "DL", "LB", "DB"] as const;
const PAST_POS: Record<string, string[]> = { OL: ["OT", "OG", "G", "C", "OL", "T"], DL: ["DE", "DT", "DL", "EDGE", "NT"], LB: ["LB", "OLB", "ILB", "MLB"], DB: ["CB", "S", "FS", "SS", "DB"] };
/** Past draft classes: where each pick was ranked going in and what he became. */
export function PastTab({ sport, year, pos, setYear, setPos }: { sport: ProspectSport; year: number | undefined; pos: string | undefined; setYear: (y: number) => void; setPos: (p: string | undefined) => void }) {
  const q = useQuery({ ...pastClassQuery(year), enabled: sport === "nfl" });
  const [all, setAll] = useState(false);
  if (sport !== "nfl") return <div className="panel p-4 text-sm text-muted-foreground">Past classes are loaded for the NFL so far.</div>;
  if (q.isLoading) return <LoadingLine>Loading the class…</LoadingLine>;
  if (q.error) return <Problem error={q.error} />;
  const d = q.data;
  if (!d || d.rows.length === 0) return <div className="panel p-4 text-sm text-muted-foreground">Past classes haven't been loaded yet.</div>;
  const match = (p: string) => !pos || p === pos || (PAST_POS[pos] ?? []).includes(p);
  const rows = d.rows.filter((r) => match(r.pos));
  const shown = all ? rows : rows.slice(0, 64);
  return (
    <div className="space-y-3">
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1" data-no-pull>
        {d.years.map((y) => <button key={y} type="button" onClick={() => { setAll(false); setYear(y); }} className={cn("h-8 shrink-0 rounded-full border px-3 text-xs font-bold", d.year === y ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}>{y}</button>)}
      </div>
      <section className="panel p-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-primary">How the {d.year} class turned out</p>
        <ul className="mt-1.5 space-y-1 text-[13px] leading-snug">{d.lines.map((l) => <li key={l}>{l}</li>)}</ul>
      </section>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1" data-no-pull>
        <button type="button" onClick={() => setPos(undefined)} className={cn("h-8 shrink-0 rounded-full border px-3 text-xs font-bold", !pos ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}>All</button>
        {PAST_GROUPS.map((g) => <button key={g} type="button" onClick={() => setPos(g)} className={cn("h-8 shrink-0 rounded-full border px-3 text-xs font-bold", pos === g ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}>{g}</button>)}
      </div>
      <section className="panel divide-y divide-border">
        {shown.map((r) => (
          <div key={r.pick} className="flex items-center gap-3 px-3 py-2">
            <span className="num w-8 shrink-0 text-center text-sm font-extrabold">{r.pick}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-bold">{r.name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">{[r.pos, r.school, r.preRank ? `ranked #${r.preRank} before the draft` : ""].filter(Boolean).join(" · ")}</span>
              {r.line && <span className="block truncate text-[11px] text-muted-foreground">{r.line}</span>}
            </span>
            {r.label && <span className={cn("max-w-[5.5rem] shrink-0 text-right text-[11px] font-bold leading-tight", OUTCOME_TONE[r.tier ?? ""] ?? "text-muted-foreground")}>{r.label}</span>}
          </div>
        ))}
        {rows.length === 0 && <p className="p-3 text-[13px] text-muted-foreground">No {pos} picks in this class.</p>}
      </section>
      {rows.length > 64 && <button type="button" onClick={() => setAll(!all)} className="w-full text-center text-[12px] font-bold text-primary">{all ? "Show the first two rounds" : `Show all ${rows.length} picks`}</button>}
      <p className="px-1 text-[11px] leading-relaxed text-muted-foreground">Star: All-Pro or two Pro Bowls. Starter: a Pro Bowl, or a starter in more than half his seasons. Contributor: plays about half the games. Results are through the current season.</p>
    </div>
  );
}

export function ProspectPage({ id, onBack, onVs, picking, setPicking }: { id: string; onBack: () => void; onVs: (vs: string) => void; picking: boolean; setPicking: (v: boolean) => void }) {
  const q = useQuery(prospectDetailQuery(id));
  if (q.isLoading) return <LoadingLine>Loading the prospect…</LoadingLine>;
  if (q.error) return <Problem error={q.error} />;
  const p = q.data;
  if (!p) return <div className="panel space-y-2 p-4 text-sm"><p>That prospect isn't in the class.</p><button type="button" onClick={onBack} className="font-bold text-primary">Back to the board</button></div>;
  const facts = [["Height / weight", p.size], ["Age", p.age], ["Class", p.classYear], ["From", p.birthPlace]].filter(([, v]) => v);
  return (
    <div className="space-y-3">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground"><ArrowLeft className="h-4 w-4" /> {p.year} board</button>
      <section className="panel p-4">
        <div className="flex items-center gap-3">
          <Headshot src={p.headshot} name={p.name} className="h-16 w-16 text-lg" />
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl uppercase leading-none">{p.name}</h1>
            <p className="mt-1 truncate text-sm text-muted-foreground">{[p.pos, p.school].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <ProspectActions p={p} onCompare={() => setPicking(true)} />
        {p.grade && (
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-border bg-surface-2 p-3">
            <GradeBadge letter={p.grade.letter} className="h-14 w-14 text-3xl" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">BB grade · #{p.grade.rank} of {p.grade.of}</p>
              <p className="text-[11px] text-muted-foreground">#{p.grade.posRank} at his position · weights checked against the 2019 to 2023 drafts</p>
              {p.gradeParts && (
                <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5">
                  {([["Outside view", p.gradeParts.outlook], ["Production", p.gradeParts.production], ["On the field", p.gradeParts.onField], ["Age", p.gradeParts.age]] as const).map(([label, v]) => (
                    <div key={label}>
                      <p className="flex justify-between text-[10px] text-muted-foreground"><span>{label}</span><span>{v == null ? "not enough yet" : ""}</span></p>
                      <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-background"><div className="h-full rounded-full bg-primary" style={{ width: `${v == null ? 0 : Math.max(4, Math.round(v))}%` }} /></div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        <div className="mt-3 grid grid-cols-3 gap-2">
          <Tile label="Outside board" value={p.rank ? `#${p.rank}` : "–"} extra={<Trend n={p.trend} />} />
          <Tile label={`${p.pos} rank`} value={p.posRank ? `#${p.posRank}` : "–"} />
          <Tile label="Mocked" value={p.mockPick ? `#${p.mockPick}` : "–"} sub={p.mockTeam ?? undefined} />
        </div>
        {facts.length > 0 && (
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            {facts.map(([k, v]) => <div key={k}><dt className="text-muted-foreground">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
          </dl>
        )}
      </section>

      <LeagueCard p={p} />

      {picking && <ComparePicker p={p} onPick={(vs) => { setPicking(false); onVs(vs); }} onClose={() => setPicking(false)} />}

      {p.read && (p.read.summary || p.read.headline) && (
        <section className="panel p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-primary">The read</p>
            {p.read.tierLabel && <span className="rounded-full border border-primary/50 bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary">{p.read.tierLabel}</span>}
          </div>
          {p.read.headline && <p className="mt-1 font-display text-2xl uppercase leading-[1.05]">{p.read.headline}</p>}
          <p className="mt-2 text-[14px] leading-relaxed">{p.read.summary}</p>
          {p.read.wins.length > 0 && <ReadList title="How he wins" items={p.read.wins} tone="text-success" />}
          {p.read.concerns.length > 0 && <ReadList title="The worry" items={p.read.concerns} tone="text-warning" />}
          {p.read.projection && <div className="mt-3"><p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">What he becomes</p><p className="mt-1 text-[13px] leading-relaxed">{p.read.projection}</p></div>}
          {p.read.watch && <div className="mt-3"><p className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">Watch for</p><p className="mt-1 text-[13px] leading-relaxed">{p.read.watch}</p></div>}
          <p className="mt-3 border-t border-border pt-2 text-[11px] text-muted-foreground">{p.read.ai ? `Written by BB Sports AI from public coverage and our own numbers${p.read.writtenAt ? ` · ${when(p.read.writtenAt)}` : ""}.` : "Built from his numbers. A fuller written read is added for the top of the class."}</p>
          {p.read.sources.length > 0 && (
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">Read for this: {p.read.sources.map((s, i) => <span key={s.url}>{i > 0 && " · "}<a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.title}</a></span>)}</p>
          )}
        </section>
      )}

      {p.inClass.some((f) => f.rank) && (
        <Section title={`Against the class's ${p.pos}s`}>
          <div className="space-y-2.5">
            {p.inClass.filter((f) => f.rank).map((f) => (
              <div key={f.name}>
                <div className="flex items-baseline justify-between gap-2 text-[13px]"><span><span className="num font-extrabold">{f.value}</span> <span className="text-muted-foreground">{f.name}</span></span><span className="num text-xs text-muted-foreground">#{f.rank} of {f.of}</span></div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(4, Math.round((1 - (f.rank! - 1) / Math.max(1, f.of)) * 100))}%` }} /></div>
              </div>
            ))}
          </div>
          {(p.trajectory.length > 0 || p.bigGames.length > 0) && <ul className="mt-3 space-y-1 border-t border-border pt-2 text-[13px] leading-snug text-muted-foreground">{[...p.trajectory, ...p.bigGames].map((t) => <li key={t}>{t}</li>)}</ul>}
        </Section>
      )}

      {p.comps && (
        <Section title="Players like him">
          {p.comps.summary && <p className="mb-2 text-[13px] leading-snug">{p.comps.summary}</p>}
          <div className="divide-y divide-border">
            {p.comps.rows.map((c) => (
              <div key={`${c.year}-${c.pick}`} className="flex items-center gap-3 py-2">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold">{c.name}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{[c.pos, c.school, `${c.year} pick ${c.pick}`].filter(Boolean).join(" · ")}</span>
                  <span className="block truncate text-[11px] text-muted-foreground">{c.line}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className={cn("block max-w-[5.5rem] text-[11px] font-bold leading-tight", OUTCOME_TONE[c.tier] ?? "text-muted-foreground")}>{c.label}</span>
                  <span className="num block text-[10px] text-muted-foreground">{c.similarity}% alike</span>
                </span>
              </div>
            ))}
          </div>
          <p className="mt-2 border-t border-border pt-2 text-[11px] leading-relaxed text-muted-foreground">Matched on size, last college season{p.comps.ranked ? " and how highly each was ranked before his draft" : ""}, against every pick since 2019. It shows what that profile has become, not how he plays.</p>
        </Section>
      )}

      {p.stat ? (
        <Section title={`${p.stat.seasonLabel ? `${p.stat.seasonLabel} season` : "This season"}`}>
          <div className="space-y-3">
            {statGroups(p.stat.labels, p.stat.values).map((g) => (
              <div key={g.title + g.cells[0]?.label}>
                {g.title && <p className="mb-1 text-[11px] font-bold text-muted-foreground">{g.title}</p>}
                <div className="grid grid-cols-4 gap-1.5">
                  {g.cells.map((c, i) => <div key={`${c.label}${i}`} className="rounded-lg bg-surface-2 px-1 py-1.5 text-center"><p className="num text-sm font-extrabold">{c.value || "–"}</p><p className="text-[10px] uppercase text-muted-foreground">{c.label}</p></div>)}
                </div>
              </div>
            ))}
          </div>
        </Section>
      ) : (
        <Section title="Stats"><p className="text-[13px] text-muted-foreground">{p.statsAt ? "No college stats are listed for him." : "His college stats haven't been read yet. They load in the background, top-ranked players first."}</p></Section>
      )}

      {p.career && p.career.rows.length > 0 && (
        <Section title="Career by season">
          <Table head={["Season", "Team", ...p.career.labels]} rows={p.career.rows.map((r) => [r.season, r.team, ...r.values])} />
        </Section>
      )}

      {p.gameLog.rows.length > 0 && <GameLog p={p} />}

      <Section title="Stock">
        <Stock p={p} />
      </Section>

      <Section title="News">
        {p.news.length === 0 && <p className="text-[13px] text-muted-foreground">No recent news about him.</p>}
        <div className="divide-y divide-border">
          {p.news.map((n) => (
            <a key={n.link} href={n.link} target="_blank" rel="noopener noreferrer" className="flex items-start gap-1.5 py-2">
              <span className="min-w-0 flex-1"><span className="block text-[13px] font-semibold leading-snug">{n.headline}</span><span className="text-[11px] text-muted-foreground">{when(n.published)}</span></span>
              <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </a>
          ))}
        </div>
      </Section>
    </div>
  );
}

function ReadList({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  return (
    <div className="mt-3">
      <p className={cn("text-[10px] font-bold uppercase tracking-[0.08em]", tone)}>{title}</p>
      <ul className="mt-1 space-y-1.5 text-[13px] leading-relaxed">{items.map((t) => <li key={t} className="flex gap-2"><span className={cn("mt-[8px] h-1 w-1 shrink-0 rounded-full bg-current", tone)} /><span>{t}</span></li>)}</ul>
    </div>
  );
}
function Tile({ label, value, sub, extra }: { label: string; value: string; sub?: string | undefined; extra?: ReactNode }) {
  return (
    <div className="rounded-lg bg-surface-2 px-2 py-2 text-center">
      <p className="num flex items-center justify-center gap-1 text-lg font-extrabold">{value}{extra}</p>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
      {sub && <p className="text-[10px] leading-tight text-muted-foreground">{sub}</p>}
    </div>
  );
}
/** A wide table that scrolls sideways inside its own box; the first column stays put. */
function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="-mx-3 overflow-x-auto px-3" data-no-pull>
      <table className="w-max min-w-full border-collapse text-xs">
        <thead><tr>{head.map((h, i) => <th key={`${h}${i}`} className={cn("whitespace-nowrap px-2 py-1 text-[10px] font-bold uppercase text-muted-foreground", i === 0 ? "sticky left-0 bg-card text-left" : "text-right")}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, k) => <tr key={k} className="border-t border-border">{r.map((c, i) => <td key={i} className={cn("num whitespace-nowrap px-2 py-1.5", i === 0 ? "sticky left-0 bg-card text-left font-semibold" : "text-right")}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
function GameLog({ p }: { p: ProspectDetail }) {
  const [all, setAll] = useState(false);
  const rows = all ? p.gameLog.rows : p.gameLog.rows.slice(0, 6);
  return (
    <Section title="Game log">
      <Table head={["Game", "Result", ...p.gameLog.labels]} rows={rows.map((g) => [`${when(g.date)} ${g.homeAway === "@" || /away/i.test(g.homeAway) ? "@" : "vs"} ${g.opponent}`.trim(), [g.result, g.score].filter(Boolean).join(" "), ...g.values])} />
      {p.gameLog.rows.length > 6 && <button type="button" onClick={() => setAll(!all)} className="mt-2 text-[12px] font-bold text-primary">{all ? "Show fewer" : `Show all ${p.gameLog.rows.length} games`}</button>}
    </Section>
  );
}
/** Board rank over time. Lower is better, so the line rises as he climbs. */
function Stock({ p }: { p: ProspectDetail }) {
  const pts = p.history.filter((h) => h.rank != null);
  if (pts.length < 2) return <p className="text-[13px] text-muted-foreground">His rank is saved every day{pts[0] ? ` starting ${when(pts[0].day)}` : ""}. The chart appears once there are a few days to show.</p>;
  const lo = Math.min(...pts.map((h) => h.rank!)), hi = Math.max(...pts.map((h) => h.rank!));
  const W = 320, H = 80, span = Math.max(1, hi - lo);
  const xy = pts.map((h, i) => `${(i / (pts.length - 1)) * W},${6 + ((h.rank! - lo) / span) * (H - 12)}`).join(" ");
  const first = pts[0]!, last = pts[pts.length - 1]!;
  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-20 w-full" preserveAspectRatio="none" role="img" aria-label={`Board rank from ${first.rank} to ${last.rank}`}>
        <polyline points={xy} fill="none" className="stroke-primary" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <p className="mt-1 flex justify-between text-[11px] text-muted-foreground"><span>{when(first.day)} · #{first.rank}</span><span>best #{lo} · low #{hi}</span><span>{when(last.day)} · #{last.rank}</span></p>
    </div>
  );
}
