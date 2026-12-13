import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";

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

function ComparePage() {
  const search = Route.useSearch();
  const navigate = useNavigate({ from: "/live/compare" });
  const set = (patch: Partial<Search>) => navigate({ search: (s) => ({ ...s, ...patch }), replace: true });
  const sports = SPORTS.filter((s) => s.key !== "ufc");

  return (
    <LiveShell title="Compare" back>
      <div className="space-y-3 px-3 pb-8 pt-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {sports.map((s) => (
            <button key={s.key} type="button" onClick={() => set({ sport: s.key, a: undefined, as: undefined, b: undefined, bs: undefined })}
              className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-semibold ${search.sport === s.key ? "border-primary bg-primary/15 text-foreground" : "border-border bg-surface-2 text-muted-foreground"}`}>
              {s.label}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground">Seasons are labeled by the year they started — "1995" means the 1995-96 season.</p>
        <div className="grid grid-cols-2 gap-2">
          <Slot sport={search.sport} id={search.a} season={search.as} onPick={(id) => set({ a: id, as: undefined })} onSeason={(as) => set({ as })} onClear={() => set({ a: undefined, as: undefined })} onOther={(sport, id) => set({ sport, a: id, as: undefined, b: undefined, bs: undefined })} />
          <Slot sport={search.sport} id={search.b} season={search.bs} onPick={(id) => set({ b: id, bs: undefined })} onSeason={(bs) => set({ bs })} onClear={() => set({ b: undefined, bs: undefined })} onOther={(sport, id) => set({ sport, a: id, as: undefined, b: undefined, bs: undefined })} />
        </div>
        <Table sport={search.sport} a={search.a} as={search.as} b={search.b} bs={search.bs} />
      </div>
    </LiveShell>
  );
}

function usePlayer(sport: SportKey, id?: string | undefined) {
  return useQuery({ ...playerPageQuery(sport, id ?? ""), enabled: Boolean(id) });
}

function Slot({ sport, id, season, onPick, onSeason, onClear, onOther }: { sport: SportKey; id?: string | undefined; season?: string | undefined; onPick: (id: string) => void; onSeason: (s: string) => void; onClear: () => void; onOther: (sport: SportKey, id: string) => void }) {
  const { data, isLoading } = usePlayer(sport, id);
  const page = data?.page;
  const opts = useMemo(() => seasonOptions(page), [page]);
  const seasons = opts.map((o) => o.season);
  const value = season && seasons.includes(season) ? season : seasons[0] ?? "";
  const teamCode = opts.find((o) => o.season === value)?.team ?? "";

  if (!id) return <PlayerPicker sport={sport} onPick={onPick} onOther={onOther} />;
  return (
    <div className="rounded-lg border border-border bg-surface-1 p-2">
      <div className="flex items-start gap-2">
        <PlayerPortrait key={`${sport}:${id}`} sport={sport} id={id} headshot={page?.profile.headshot} name={page?.profile.name ?? ""} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-bold leading-tight">{page?.profile.name ?? (isLoading ? "Loading…" : "Unknown")}</div>
          <div className="truncate text-[10px] text-muted-foreground">{[page?.profile.position, teamCode].filter(Boolean).join(" · ")}</div>
        </div>
        <button type="button" aria-label="Change player" onClick={onClear} className="text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
      </div>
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
      {h.image ? <img src={h.image} alt="" className="h-8 w-8 shrink-0 rounded-full bg-surface-2 object-cover" /> : <div className="h-8 w-8 shrink-0 rounded-full bg-surface-2" />}
      <span className="min-w-0"><span className="block truncate text-xs font-semibold">{h.name}</span><span className="block truncate text-[10px] text-muted-foreground">{sub}</span></span>
    </button>
  );
  return (
    <div className="rounded-lg border border-dashed border-border bg-surface-1 p-2">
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

function Table({ sport, a, as, b, bs }: { sport: SportKey; a?: string | undefined; as?: string | undefined; b?: string | undefined; bs?: string | undefined }) {
  const pa = usePlayer(sport, a).data?.page;
  const pb = usePlayer(sport, b).data?.page;
  // College and pro seasons can be mixed: each side brings its own stat labels and only shared ones are lined up.
  const rowA = pickRow(pa, as);
  const rowB = pickRow(pb, bs);
  if (!a || !b || !pa || !pb || !rowA || !rowB) {
    return <p className="px-1 pt-4 text-center text-[12px] text-muted-foreground">Pick two players and a season for each to compare.</p>;
  }
  const labelsB = rowB.labels;
  const lines = rowA.labels.flatMap((label, i) => {
    const j = labelsB.indexOf(label);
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
    return { ...l, win };
  });
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface-1">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-border bg-surface-2 px-3 py-2 text-[11px] font-bold">
        <span className="truncate">{pa.profile.name.split(" ").at(-1)} '{seasonYear(rowA.season).slice(-2)} <span className="text-muted-foreground">{rowA.team}</span></span>
        <span className="px-2 text-[10px] tabular-nums text-muted-foreground">{winsA}–{winsB}</span>
        <span className="truncate text-right">{pb.profile.name.split(" ").at(-1)} '{seasonYear(rowB.season).slice(-2)} <span className="text-muted-foreground">{rowB.team}</span></span>
      </div>
      {graded.map((l) => (
        <div key={l.label} className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-border/50 px-3 py-1.5 text-[13px] tabular-nums last:border-0">
          <span className={l.win === "a" ? "font-bold text-primary" : "text-foreground/80"}>{l.va}</span>
          <span className="w-16 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{l.label}</span>
          <span className={`text-right ${l.win === "b" ? "font-bold text-primary" : "text-foreground/80"}`}>{l.vb}</span>
        </div>
      ))}
      {lines.length === 0 ? <p className="px-3 py-3 text-xs text-muted-foreground">These two seasons don't share any stat columns to line up.</p> : null}
      <div className="px-3 py-1.5 text-[9px] text-muted-foreground">{rowA.college !== rowB.college ? "One season is college, one is pro. Only the stats both keep are shown." : rowA.college ? "College seasons" : pa.career?.title ?? ""}</div>
    </div>
  );
}
