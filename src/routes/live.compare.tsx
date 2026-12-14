import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Crown, X } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { PlayerPortrait } from "@/components/live/player-portrait";
import { SPORTS, isSportKey, type SportKey } from "@/lib/sports-config";
import { playerPageQuery } from "@/lib/sports-players-queries";
import { allSeasons, playsCollegeIn, type SeasonRow } from "@/lib/college-link";
import { searchScores, type SearchHit } from "@/lib/scores-search.functions";

type Search = { sport: SportKey; a?: string | undefined; as?: string | undefined; b?: string | undefined; bs?: string | undefined };

export const Route = createFileRoute("/live/compare")({
  validateSearch: (s: { sport?: unknown; a?: unknown; as?: unknown; b?: unknown; bs?: unknown }): Search => ({
    sport: isSportKey(s.sport) && s.sport !== "ufc" ? (s.sport as SportKey) : "nba",
    a: str(s.a, 24),
    as: str(s.as, 20),
    b: str(s.b, 24),
    bs: str(s.bs, 20),
  }),
  head: () => ({
    meta: [
      { title: `Compare Player Seasons | ${APP_NAME}` },
      { name: "description", content: "Put any two player seasons side by side — any year, any sport — and see who comes out ahead stat by stat." },
      { property: "og:title", content: `Compare Player Seasons | ${APP_NAME}` },
      { property: "og:description", content: "Side-by-side season stats for any two players in the same sport." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ComparePage,
});

const str = (v: unknown, n: number) => (typeof v === "string" || typeof v === "number" ? String(v).slice(0, n) : undefined);

/** Stats where a smaller number is the better season. */
const LOWER_BETTER = /^(TO|TOV|PF|ERA|WHIP|GAA|L|BB\/9|INT|FUM|LOST|PIM|GA|BS|HR\/9)$/i;

/** Show every season as its start year: "1995-96" and "1995" both become "1995". */
const seasonYear = (s: string) => s.match(/\d{4}/)?.[0] ?? s;

function num(v: string | undefined) {
  if (!v) return NaN;
  const first = (v.split("-")[0] ?? "").replace(/[%,]/g, "");
  return Number(first);
}

type Page = NonNullable<Awaited<ReturnType<NonNullable<ReturnType<typeof playerPageQuery>["queryFn"]>>>["page"]>;

/** Key stat used to flag best/worst seasons in the list, by priority. */
const KEY_STATS: Array<[string, boolean]> = [["PTS", false], ["YDS", false], ["OPS", false], ["HR", false], ["ERA", true], ["P", false], ["G", false]];

/** Every season to choose from, newest first: pro years, then college years. Best/Low are judged within each level. */
function seasonOptions(page: Page | null | undefined) {
  const rows = allSeasons(page);
  const out: Array<{ season: string; year: string; team: string; stat: string; tag: "best" | "low" | null; college: boolean }> = [];
  for (const college of [false, true]) {
    const set = rows.filter((r) => r.college === college);
    if (!set.length) continue;
    const labels = set[0]!.labels;
    const key = KEY_STATS.find(([l]) => labels.includes(l));
    const ki = key ? labels.indexOf(key[0]) : -1;
    const gi = labels.findIndex((l) => /^GP$/i.test(l));
    const list = set.map((r) => ({ r, stat: ki >= 0 ? num(r.values[ki]) : NaN, raw: ki >= 0 ? r.values[ki] ?? "" : "", gp: gi >= 0 ? num(r.values[gi]) : NaN }));
    const maxGp = Math.max(0, ...list.map((o) => (Number.isFinite(o.gp) ? o.gp : 0)));
    const eligible = list.filter((o) => Number.isFinite(o.stat) && (!maxGp || !Number.isFinite(o.gp) || o.gp >= maxGp / 2));
    const better = (x: number, y: number) => (key?.[1] ? x < y : x > y);
    let best: string | undefined, worst: string | undefined;
    if (eligible.length >= 3) {
      best = eligible.reduce((m, o) => (better(o.stat, m.stat) ? o : m)).r.key;
      worst = eligible.reduce((m, o) => (better(m.stat, o.stat) ? o : m)).r.key;
    }
    out.push(...list.reverse().map((o) => ({
      season: o.r.key, year: seasonYear(o.r.season), team: o.r.team, college,
      stat: o.raw && key ? `${o.raw} ${key[0]}` : "",
      tag: o.r.key === best ? ("best" as const) : o.r.key === worst ? ("low" as const) : null,
    })));
  }
  return out;
}

/** The chosen season's line for a player (or his newest when nothing valid is chosen). */
function pickRow(page: Page | null | undefined, key: string | undefined): SeasonRow | undefined {
  const rows = allSeasons(page);
  return rows.find((r) => r.key === key) ?? rows.filter((r) => !r.college).at(-1) ?? rows.at(-1);
}

/** The two chosen seasons lined up stat by stat, with who wins each and the tally. */
function gradeSeasons(pa: Page | null | undefined, pb: Page | null | undefined, as: string | undefined, bs: string | undefined) {
  const rowA = pickRow(pa, as), rowB = pickRow(pb, bs);
  if (!pa || !pb || !rowA || !rowB) return null;
  // College and pro seasons can be mixed: each side brings its own stat labels and only shared ones are lined up.
  const lines = rowA.labels.flatMap((label, i) => {
    const j = rowB.labels.indexOf(label);
    return j < 0 ? [] : [{ label, va: rowA.values[i] ?? "–", vb: rowB.values[j] ?? "–" }];
  });
  let winsA = 0, winsB = 0;
  const graded = lines.map((l) => {
    const x = num(l.va), y = num(l.vb);
    let win: "a" | "b" | null = null;
    if (Number.isFinite(x) && Number.isFinite(y) && x !== y && !/^(GP|GS|AGE)$/i.test(l.label)) {
      win = (LOWER_BETTER.test(l.label) ? x < y : x > y) ? "a" : "b";
      if (win === "a") winsA++; else winsB++;
    }
    // Bar lengths: each side against the bigger of the two (nothing drawn for text values).
    const top = Math.max(Math.abs(x), Math.abs(y));
    const bars = Number.isFinite(x) && Number.isFinite(y) && top > 0 ? { a: Math.abs(x) / top, b: Math.abs(y) / top } : null;
    return { ...l, win, bars };
  });
  return { rowA, rowB, graded, winsA, winsB };
}

function ComparePage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/live/compare" });
  const set = (patch: Partial<Search>) => navigate({ search: (s) => ({ ...s, ...patch }), replace: true });
  const sports = SPORTS.filter((s) => s.key !== "ufc");
  const pa = usePlayer(search.sport, search.a).data?.page;
  const pb = usePlayer(search.sport, search.b).data?.page;
  const result = search.a && search.b ? gradeSeasons(pa, pb, search.as, search.bs) : null;
  const lead = result && result.winsA !== result.winsB ? (result.winsA > result.winsB ? "a" : "b") : null;

  return (
    <LiveShell title="Compare" back>
      <div className="space-y-3 px-3 pb-8 pt-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {sports.map((s) => (
            <button key={s.key} type="button" onClick={() => set({ sport: s.key, a: undefined, as: undefined, b: undefined, bs: undefined })}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold ${search.sport === s.key ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2 text-muted-foreground"}`}>
              {s.label}
            </button>
          ))}
        </div>
        <div className="relative grid grid-cols-2 gap-2">
          <Slot sport={search.sport} id={search.a} season={search.as} lead={lead === "a"} onPick={(id) => set({ a: id, as: undefined })} onSeason={(as) => set({ as })} onClear={() => set({ a: undefined, as: undefined })} onOther={(sport, id) => set({ sport, a: id, as: undefined, b: undefined, bs: undefined })} />
          <Slot sport={search.sport} id={search.b} season={search.bs} lead={lead === "b"} onPick={(id) => set({ b: id, bs: undefined })} onSeason={(bs) => set({ bs })} onClear={() => set({ b: undefined, bs: undefined })} onOther={(sport, id) => set({ sport, a: id, as: undefined, b: undefined, bs: undefined })} />
          {search.a && search.b ? <span aria-hidden className="pointer-events-none absolute left-1/2 top-[42px] flex h-8 w-8 -translate-x-1/2 items-center justify-center rounded-full border border-primary/60 bg-background font-display text-xs text-primary shadow-[var(--shadow-glow)]">VS</span> : null}
        </div>
        <Table pa={pa} pb={pb} result={result} picked={Boolean(search.a && search.b)} />
        <p className="px-1 text-[10px] leading-snug text-muted-foreground">Seasons are labeled by the year they started: "1995" means the 1995-96 season.</p>
      </div>
    </LiveShell>
  );
}

function usePlayer(sport: SportKey, id?: string | undefined) {
  return useQuery({ ...playerPageQuery(sport, id ?? ""), enabled: Boolean(id) });
}

function Slot({ sport, id, season, lead, onPick, onSeason, onClear, onOther }: { sport: SportKey; id?: string | undefined; season?: string | undefined; lead: boolean; onPick: (id: string) => void; onSeason: (s: string) => void; onClear: () => void; onOther: (sport: SportKey, id: string) => void }) {
  const { data, isLoading } = usePlayer(sport, id);
  const page = data?.page;
  const opts = useMemo(() => seasonOptions(page), [page]);
  const seasons = opts.map((o) => o.season);
  const value = season && seasons.includes(season) ? season : seasons[0] ?? "";
  const teamCode = opts.find((o) => o.season === value)?.team ?? "";

  if (!id) return <PlayerPicker sport={sport} onPick={onPick} onOther={onOther} />;
  return (
    <div className={`relative rounded-2xl border p-2.5 text-center transition-colors ${lead ? "border-primary/70 bg-primary/5 shadow-[var(--shadow-glow)]" : "border-border bg-surface-1"}`}>
      <button type="button" aria-label="Change player" onClick={onClear} className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2"><X className="h-4 w-4" /></button>
      {lead ? <span className="absolute left-2 top-2 flex items-center gap-1 rounded-full bg-primary px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary-foreground"><Crown className="h-3 w-3" aria-hidden />Edge</span> : null}
      <div className={`mx-auto w-fit rounded-full p-0.5 ${lead ? "bg-primary" : "bg-border"}`}>
        <PlayerPortrait key={`${sport}:${id}`} sport={sport} id={id} headshot={page?.profile.headshot} name={page?.profile.name ?? ""} size={68} />
      </div>
      <div className="mt-1.5 line-clamp-2 min-h-[2.2em] text-sm font-extrabold leading-tight">{page?.profile.name ?? (isLoading ? "Loading…" : "Unknown")}</div>
      <div className="truncate text-[11px] text-muted-foreground">{[page?.profile.position, teamCode].filter(Boolean).join(" · ") || " "}</div>
      {seasons.length > 0 ? (
        <SeasonPicker name={page?.profile.name ?? "Player"} value={value} options={opts} onChange={onSeason} />
      ) : !isLoading && <div className="mt-2 text-[10px] text-muted-foreground">No season stats available.</div>}
    </div>
  );
}

type SeasonOption = ReturnType<typeof seasonOptions>[number];

/**
 * Season selector (Dec 12, 2026, Cory: the sideways chips were cut off inside a half-width card).
 * One clear button with the season, team and headline stat, arrows to step a year at a time, and
 * a full list in a sheet with the best and lowest seasons marked.
 */
function SeasonPicker({ name, value, options, onChange }: { name: string; value: string; options: SeasonOption[]; onChange: (season: string) => void }) {
  const [open, setOpen] = useState(false);
  const i = Math.max(0, options.findIndex((o) => o.season === value));
  const cur = options[i];
  // Options run newest first: "earlier" is the next one down the list.
  const earlier = options[i + 1], later = options[i - 1];
  const tag = (o: SeasonOption) => o.tag === "best" ? <span className="rounded-full bg-success/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-success">Best</span> : o.tag === "low" ? <span className="rounded-full bg-destructive/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-destructive">Low</span> : null;
  if (!cur) return null;
  return (
    <div className="mt-2">
      <div className="flex items-stretch gap-1">
        <button type="button" disabled={!earlier} onClick={() => earlier && onChange(earlier.season)} aria-label="Earlier season" className="flex w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground disabled:opacity-30"><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" onClick={() => setOpen(true)} aria-label={`Season: ${cur.year}. Choose a season`} className="flex min-w-0 flex-1 items-center justify-center gap-1 rounded-lg border border-primary/50 bg-primary/10 px-2 py-1.5">
          <span className="font-display text-lg leading-none tabular-nums">{cur.year}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
        </button>
        <button type="button" disabled={!later} onClick={() => later && onChange(later.season)} aria-label="Later season" className="flex w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-muted-foreground disabled:opacity-30"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <p className="mt-1 flex min-h-[16px] items-center justify-center gap-1 text-center text-[10px] text-muted-foreground">
        <span className="min-w-0 truncate">{[cur.team, cur.college ? "college" : "", cur.stat].filter(Boolean).join(" · ")}</span>
        {tag(cur)}
      </p>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="max-h-[75dvh] overflow-y-auto rounded-t-2xl pb-[max(1rem,env(safe-area-inset-bottom))]">
          <SheetHeader><SheetTitle className="text-left text-base">{name}: pick a season</SheetTitle></SheetHeader>
          <ul className="mt-2 space-y-1">
            {options.map((o) => (
              <li key={o.season}>
                <button type="button" onClick={() => { onChange(o.season); setOpen(false); }} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left ${o.season === value ? "border-primary bg-primary/10" : "border-border bg-surface-2/50"}`}>
                  <span className="w-12 shrink-0 font-display text-xl leading-none tabular-nums">{o.year}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{o.team || "—"}{o.college ? <span className="ml-1.5 rounded-full bg-surface-2 px-1.5 py-0.5 align-middle text-[9px] font-bold uppercase text-muted-foreground">College</span> : null}</span>
                    {o.stat ? <span className="block text-xs tabular-nums text-muted-foreground">{o.stat}</span> : null}
                  </span>
                  {tag(o)}
                  {o.season === value ? <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden /> : null}
                </button>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>
    </div>
  );
}

function PlayerPicker({ sport, onPick, onOther }: { sport: SportKey; onPick: (id: string) => void; onOther: (sport: SportKey, id: string) => void }) {
  const [q, setQ] = useState("");
  const [deb, setDeb] = useState("");
  useEffect(() => { const t = setTimeout(() => setDeb(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const { data, isFetching } = useQuery({
    queryKey: ["compare-search", deb],
    queryFn: () => searchScores({ data: { q: deb } }),
    enabled: deb.length >= 2,
    staleTime: 5 * 60_000,
  });
  const players = (data?.hits ?? []).filter((h: SearchHit) => h.kind === "player");
  // On a college tab a pro from that sport is a normal pick: his college seasons load under the same number.
  const hits = players.filter((h) => h.sport === sport || playsCollegeIn(h.sport, sport)).slice(0, 6);
  // Found, but in another sport: say so and offer the switch. "No players found" was wrong when
  // the player exists (an NFL player typed on the college tab).
  const others = hits.length ? [] : players.filter((h) => h.sport !== sport && !playsCollegeIn(h.sport, sport) && h.sport !== "ufc" && SPORTS.some((s) => s.key === h.sport)).slice(0, 3);
  const label = (k: SportKey) => SPORTS.find((s) => s.key === k)?.label ?? k.toUpperCase();
  const row = (h: SearchHit, onClick: () => void, sub: string) => (
    <button key={`${h.sport}:${h.id}`} type="button" onClick={onClick} className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left active:bg-surface-2">
      {h.image ? <img loading="lazy" decoding="async" src={h.image} alt="" className="h-8 w-8 shrink-0 rounded-full bg-surface-2 object-cover" /> : <div className="h-8 w-8 shrink-0 rounded-full bg-surface-2" />}
      <span className="min-w-0"><span className="block truncate text-xs font-semibold">{h.name}</span><span className="block truncate text-[10px] text-muted-foreground">{sub}</span></span>
    </button>
  );
  return (
    <div className="min-h-[168px] rounded-2xl border border-dashed border-border bg-surface-1 p-2.5">
      <p className="mb-1.5 text-center text-[10px] font-bold uppercase text-muted-foreground">Add a player</p>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search player" autoCapitalize="words" autoCorrect="off" spellCheck={false} enterKeyHint="search" className="w-full rounded-md border border-border bg-surface-2 px-2 py-2 text-base outline-none focus:border-primary" />
      <div className="mt-1 space-y-0.5">
        {hits.map((h) => row(h, () => onPick(h.id), h.sport === sport ? h.subtitle : [`${label(h.sport)} player`, "his college seasons"].join(" · ")))}
        {others.length > 0 && (
          <>
            <p className="px-1.5 pt-1 text-[10px] leading-snug text-muted-foreground">Not in {label(sport)}. Found in another sport: tap to compare there.</p>
            {others.map((h) => row(h, () => onOther(h.sport, h.id), [label(h.sport), h.subtitle].filter(Boolean).join(" · ")))}
          </>
        )}
        {deb.length >= 2 && isFetching && hits.length === 0 && others.length === 0 && <div className="px-1.5 py-1 text-[10px] text-muted-foreground">Searching…</div>}
        {deb.length >= 2 && !isFetching && hits.length === 0 && others.length === 0 && <div className="px-1.5 py-1 text-[10px] text-muted-foreground">No players found. Try the last name on its own.</div>}
      </div>
    </div>
  );
}

type Result = NonNullable<ReturnType<typeof gradeSeasons>>;

/** The comparison: a verdict up top, then each shared stat with both numbers and a bar toward the bigger one. */
function Table({ pa, pb, result, picked }: { pa: Page | null | undefined; pb: Page | null | undefined; result: Result | null; picked: boolean }) {
  if (!picked || !result || !pa || !pb) {
    return <p className="rounded-2xl border border-dashed border-border px-3 py-6 text-center text-xs text-muted-foreground">{picked ? "Loading both seasons…" : "Pick two players and a season for each to compare."}</p>;
  }
  const { rowA, rowB, graded, winsA, winsB } = result;
  const last = (n: string) => n.split(" ").filter((w) => !/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(w)).at(-1) ?? n;
  const tagA = `${last(pa.profile.name)} '${seasonYear(rowA.season).slice(-2)}`, tagB = `${last(pb.profile.name)} '${seasonYear(rowB.season).slice(-2)}`;
  const verdict = winsA === winsB ? (winsA ? "Dead even" : "Nothing to separate them") : `${winsA > winsB ? tagA : tagB} takes it`;
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface-1">
      <div className="border-b border-border bg-surface-2/70 px-3 py-3 text-center">
        <p className="text-[10px] font-bold uppercase text-muted-foreground">{rowA.college && rowB.college ? "College seasons" : rowA.college !== rowB.college ? "College vs pro" : pa.career?.title ?? "Head to head"}</p>
        <div className="mt-1 flex items-center justify-center gap-3">
          <span className={`font-display text-4xl leading-none tabular-nums ${winsA > winsB ? "text-primary" : "text-foreground/60"}`}>{winsA}</span>
          <span className="text-sm font-extrabold uppercase">{verdict}</span>
          <span className={`font-display text-4xl leading-none tabular-nums ${winsB > winsA ? "text-primary" : "text-foreground/60"}`}>{winsB}</span>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-2 text-[11px] font-semibold">
          <span className="truncate text-left">{tagA} <span className="font-normal text-muted-foreground">{rowA.team}</span></span>
          <span className="truncate text-right">{tagB} <span className="font-normal text-muted-foreground">{rowB.team}</span></span>
        </div>
      </div>
      {graded.map((l) => (
        <div key={l.label} className="border-b border-border/50 px-3 py-2 last:border-0">
          <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 tabular-nums">
            <span className={`text-left font-display text-xl leading-none ${l.win === "a" ? "text-primary" : l.win === "b" ? "text-foreground/55" : ""}`}>{l.va}</span>
            <span className="text-[10px] font-bold uppercase text-muted-foreground">{l.label}</span>
            <span className={`text-right font-display text-xl leading-none ${l.win === "b" ? "text-primary" : l.win === "a" ? "text-foreground/55" : ""}`}>{l.vb}</span>
          </div>
          {l.bars ? (
            <div className="mt-1.5 grid grid-cols-2 gap-1" aria-hidden>
              <span className="flex h-1.5 justify-end overflow-hidden rounded-full bg-surface-2"><span className={`h-full rounded-full ${l.win === "a" ? "bg-primary" : "bg-foreground/25"}`} style={{ width: `${Math.max(4, l.bars.a * 100)}%` }} /></span>
              <span className="flex h-1.5 overflow-hidden rounded-full bg-surface-2"><span className={`h-full rounded-full ${l.win === "b" ? "bg-primary" : "bg-foreground/25"}`} style={{ width: `${Math.max(4, l.bars.b * 100)}%` }} /></span>
            </div>
          ) : null}
        </div>
      ))}
      {graded.length === 0 ? <p className="px-3 py-3 text-xs text-muted-foreground">These two seasons don't share any stat columns to line up.</p> : null}
      {rowA.college !== rowB.college ? <p className="border-t border-border/50 px-3 py-2 text-[10px] text-muted-foreground">One season is college, one is pro. Only the stats both keep are shown.</p> : null}
    </div>
  );
}
