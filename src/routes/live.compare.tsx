import { useEffect, useMemo, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { LiveShell } from "@/components/live/live-shell";
import { SPORTS, isSportKey, type SportKey } from "@/lib/sports-config";
import { playerPageQuery } from "@/lib/sports-players-queries";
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
  const first = v.split("-")[0]!.replace(/[%,]/g, "");
  return Number(first);
}

type Career = NonNullable<NonNullable<Awaited<ReturnType<NonNullable<ReturnType<typeof playerPageQuery>["queryFn"]>>>["page"]>["career"]>;
type Page = NonNullable<Awaited<ReturnType<NonNullable<ReturnType<typeof playerPageQuery>["queryFn"]>>>["page"]>;

/** Key stat used to flag best/worst seasons in the dropdown, by priority. */
const KEY_STATS: Array<[string, boolean]> = [["PTS", false], ["YDS", false], ["OPS", false], ["HR", false], ["ERA", true], ["P", false], ["G", false]];

/** Historic players show the team they played the most games for; current players keep their current team. */
function displayTeam(page: Page) {
  const rows = page.career?.rows ?? [];
  const lastYear = Number(seasonYear(rows.at(-1)?.season ?? "")) || 0;
  if (!rows.length || lastYear >= new Date().getFullYear() - 1) return page.profile.team?.code ?? rows.at(-1)?.team ?? "";
  const gpIdx = page.career!.labels.findIndex((l) => /^GP$/i.test(l));
  const totals = new Map<string, number>();
  for (const r of rows) {
    if (!r.team) continue;
    const gp = gpIdx >= 0 ? num(r.values[gpIdx]) : 1;
    totals.set(r.team, (totals.get(r.team) ?? 0) + (Number.isFinite(gp) ? gp : 1));
  }
  return [...totals].sort((x, y) => y[1] - x[1])[0]?.[0] ?? page.profile.team?.code ?? "";
}

function seasonOptions(career: Career | null) {
  if (!career) return [];
  const bySeason = new Map<string, { team: string; values: string[] }>();
  for (const r of career.rows) {
    const prev = bySeason.get(r.season);
    // Last row per season is the combined line; keep listing every team played for.
    const teams = prev ? [...new Set([...prev.team.split("/").filter(Boolean), r.team].filter(Boolean))] : [r.team].filter(Boolean);
    bySeason.set(r.season, { team: teams.slice(0, 2).join("/"), values: r.values });
  }
  const key = KEY_STATS.find(([l]) => career.labels.includes(l));
  const ki = key ? career.labels.indexOf(key[0]) : -1;
  const gi = career.labels.findIndex((l) => /^GP$/i.test(l));
  const list = [...bySeason].map(([season, v]) => ({ season, team: v.team, stat: ki >= 0 ? num(v.values[ki]) : NaN, raw: ki >= 0 ? v.values[ki] : "", gp: gi >= 0 ? num(v.values[gi]) : NaN }));
  const maxGp = Math.max(0, ...list.map((o) => (Number.isFinite(o.gp) ? o.gp : 0)));
  const eligible = list.filter((o) => Number.isFinite(o.stat) && (!maxGp || !Number.isFinite(o.gp) || o.gp >= maxGp / 2));
  const better = (x: number, y: number) => (key?.[1] ? x < y : x > y);
  let best: string | undefined, worst: string | undefined;
  if (eligible.length >= 3) {
    best = eligible.reduce((m, o) => (better(o.stat, m.stat) ? o : m)).season;
    worst = eligible.reduce((m, o) => (better(m.stat, o.stat) ? o : m)).season;
  }
  return list.reverse().map((o) => ({
    season: o.season,
    label: [seasonYear(o.season), o.team, o.raw && key ? `${o.raw} ${key[0]}` : "", o.season === best ? "★ Best" : o.season === worst ? "▼ Low" : ""].filter(Boolean).join(" · "),
  }));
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
          <Slot sport={search.sport} id={search.a} season={search.as} onPick={(id) => set({ a: id, as: undefined })} onSeason={(as) => set({ as })} onClear={() => set({ a: undefined, as: undefined })} />
          <Slot sport={search.sport} id={search.b} season={search.bs} onPick={(id) => set({ b: id, bs: undefined })} onSeason={(bs) => set({ bs })} onClear={() => set({ b: undefined, bs: undefined })} />
        </div>
        <Table sport={search.sport} a={search.a} as={search.as} b={search.b} bs={search.bs} />
      </div>
    </LiveShell>
  );
}

function usePlayer(sport: SportKey, id?: string | undefined) {
  return useQuery({ ...playerPageQuery(sport, id ?? ""), enabled: Boolean(id) });
}

function Slot({ sport, id, season, onPick, onSeason, onClear }: { sport: SportKey; id?: string | undefined; season?: string | undefined; onPick: (id: string) => void; onSeason: (s: string) => void; onClear: () => void }) {
  const { data, isLoading } = usePlayer(sport, id);
  const page = data?.page;
  const opts = useMemo(() => seasonOptions(page?.career ?? null), [page]);
  const seasons = opts.map((o) => o.season);
  const value = season && seasons.includes(season) ? season : seasons[0] ?? "";
  const teamCode = page ? displayTeam(page) : "";

  if (!id) return <PlayerPicker sport={sport} onPick={onPick} />;
  return (
    <div className="rounded-lg border border-border bg-surface-1 p-2">
      <div className="flex items-start gap-2">
        {page?.profile.headshot ? <img src={page.profile.headshot} alt="" className="h-10 w-10 shrink-0 rounded-full bg-surface-2 object-cover" /> : <div className="h-10 w-10 shrink-0 rounded-full bg-surface-2" />}
        <div className="min-w-0 flex-1">
          <div className="truncate text-[13px] font-bold leading-tight">{page?.profile.name ?? (isLoading ? "Loading…" : "Unknown")}</div>
          <div className="truncate text-[10px] text-muted-foreground">{[page?.profile.position, teamCode].filter(Boolean).join(" · ")}</div>
        </div>
        <button type="button" aria-label="Change player" onClick={onClear} className="text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
      </div>
      {seasons.length > 0 ? (
        <select value={value} onChange={(e) => onSeason(e.target.value)} className="mt-2 w-full rounded-md border border-border bg-surface-2 px-2 py-1 text-[12px] font-semibold">
          {opts.map((o) => <option key={o.season} value={o.season}>{o.label}</option>)}
        </select>
      ) : !isLoading && <div className="mt-2 text-[10px] text-muted-foreground">No season stats available.</div>}
    </div>
  );
}

function PlayerPicker({ sport, onPick }: { sport: SportKey; onPick: (id: string) => void }) {
  const [q, setQ] = useState("");
  const [deb, setDeb] = useState("");
  useEffect(() => { const t = setTimeout(() => setDeb(q.trim()), 250); return () => clearTimeout(t); }, [q]);
  const { data, isFetching } = useQuery({
    queryKey: ["compare-search", deb],
    queryFn: () => searchScores({ data: { q: deb } }),
    enabled: deb.length >= 2,
    staleTime: 5 * 60_000,
  });
  const hits = (data?.hits ?? []).filter((h: SearchHit) => h.kind === "player" && h.sport === sport).slice(0, 6);
  return (
    <div className="rounded-lg border border-dashed border-border bg-surface-1 p-2">
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search player" className="w-full rounded-md border border-border bg-surface-2 px-2 py-1.5 text-[12px] outline-none focus:border-primary" />
      <div className="mt-1 space-y-0.5">
        {hits.map((h) => (
          <button key={h.id} type="button" onClick={() => onPick(h.id)} className="flex w-full items-center gap-1.5 rounded px-1 py-1 text-left active:bg-surface-2">
            {h.image ? <img src={h.image} alt="" className="h-6 w-6 rounded-full bg-surface-2 object-cover" /> : <div className="h-6 w-6 rounded-full bg-surface-2" />}
            <span className="min-w-0"><span className="block truncate text-[11px] font-semibold">{h.name}</span><span className="block truncate text-[9px] text-muted-foreground">{h.subtitle}</span></span>
          </button>
        ))}
        {deb.length >= 2 && !isFetching && hits.length === 0 && <div className="px-1 py-1 text-[10px] text-muted-foreground">No players found.</div>}
      </div>
    </div>
  );
}

function Table({ sport, a, as, b, bs }: { sport: SportKey; a?: string | undefined; as?: string | undefined; b?: string | undefined; bs?: string | undefined }) {
  const pa = usePlayer(sport, a).data?.page;
  const pb = usePlayer(sport, b).data?.page;
  const sa = pa?.career && (as && pa.career.rows.some((r) => r.season === as) ? as : pa.career.rows.at(-1)?.season);
  const sb = pb?.career && (bs && pb.career.rows.some((r) => r.season === bs) ? bs : pb.career.rows.at(-1)?.season);
  if (!a || !b || !pa?.career || !pb?.career || !sa || !sb) {
    return <p className="px-1 pt-4 text-center text-[12px] text-muted-foreground">Pick two players and a season for each to compare.</p>;
  }
  // A traded player can have several rows for one season; the last row is the combined/total line.
  const rowA = pa.career.rows.filter((r) => r.season === sa).at(-1);
  const rowB = pb.career.rows.filter((r) => r.season === sb).at(-1);
  const labelsB = pb.career.labels;
  const lines = pa.career.labels.flatMap((label, i) => {
    const j = labelsB.indexOf(label);
    return j < 0 ? [] : [{ label, va: rowA?.values[i] ?? "–", vb: rowB?.values[j] ?? "–" }];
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
        <span className="truncate">{pa.profile.name.split(" ").at(-1)} '{seasonYear(sa).slice(-2)} <span className="text-muted-foreground">{rowA?.team}</span></span>
        <span className="px-2 text-[10px] tabular-nums text-muted-foreground">{winsA}–{winsB}</span>
        <span className="truncate text-right">{pb.profile.name.split(" ").at(-1)} '{seasonYear(sb).slice(-2)} <span className="text-muted-foreground">{rowB?.team}</span></span>
      </div>
      {graded.map((l) => (
        <div key={l.label} className="grid grid-cols-[1fr_auto_1fr] items-center border-b border-border/50 px-3 py-1.5 text-[13px] tabular-nums last:border-0">
          <span className={l.win === "a" ? "font-bold text-primary" : "text-foreground/80"}>{l.va}</span>
          <span className="w-16 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{l.label}</span>
          <span className={`text-right ${l.win === "b" ? "font-bold text-primary" : "text-foreground/80"}`}>{l.vb}</span>
        </div>
      ))}
      <div className="px-3 py-1.5 text-[9px] text-muted-foreground">{pa.career.title}</div>
    </div>
  );
}
