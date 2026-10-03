import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Loader2, MapPin, Search, User, X } from "lucide-react";

import { searchSportEntities, type SearchHit } from "@/lib/scores-search.functions";
import { findStubMatchups } from "@/lib/stubs.functions";
import type { SportKey } from "@/lib/sports-config";
import { Input } from "@/components/ui/input";
import { StageChip, TeamMark } from "@/components/stubs/stubs-ui";

export type MatchupGame = Awaited<ReturnType<typeof findStubMatchups>>["games"][number];

function useDebounced(value: string, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const fmtDate = (d: string) =>
  d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "";

/** Pick a team/fighter (and optionally their opponent) → every meeting since 2018, newest first. */
export function MatchupFinder({ sport, competition, picked, onPick }: {
  sport: SportKey;
  competition: string;
  picked: MatchupGame | null;
  onPick: (g: MatchupGame | null) => void;
}) {
  const ufc = sport === "ufc";
  const [a, setA] = useState<SearchHit | null>(null);
  const [b, setB] = useState<SearchHit | null>(null);
  const [place, setPlace] = useState("");
  const [year, setYear] = useState("");
  const [where, setWhere] = useState<"any" | "home" | "away">("any");
  const [kind, setKind] = useState<"all" | "regular" | "big">("all");

  useEffect(() => { setA(null); setB(null); setPlace(""); setYear(""); setWhere("any"); setKind("all"); }, [sport, competition]);

  const scope = sport === "soccer" ? (a?.competition || competition) : competition;
  const q = useQuery({
    queryKey: ["stub-matchups", sport, scope, a?.id, b?.id],
    queryFn: () => findStubMatchups({ data: { sport, competition: scope, teamId: a!.id, ...(b ? { opponentId: b.id } : {}) } }),
    enabled: !!a,
    staleTime: 30 * 60_000,
  });

  const all = q.data?.games ?? [];
  const years = useMemo(() => [...new Set(all.map((g) => g.gameDate.slice(0, 4)))].sort().reverse(), [all]);
  const topPlaces = useMemo(() => {
    const n = new Map<string, number>();
    for (const g of all) {
      const city = ufc ? g.venue.split(" · ")[0] : g.venue.split(" · ")[1];
      if (city) n.set(city, (n.get(city) ?? 0) + 1);
    }
    return [...n.entries()].sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k]) => k);
  }, [all, ufc]);

  const list = useMemo(() => {
    const p = place.trim().toLowerCase();
    return all.filter((g) => {
      if (year && !g.gameDate.startsWith(year)) return false;
      if (kind === "big" && !(ufc ? g.stage === "Title fight" : g.stage)) return false;
      if (kind === "regular" && (ufc ? g.stage === "Title fight" : g.stage)) return false;
      if (p && !g.venue.toLowerCase().includes(p)) return false;
      if (!ufc && a && where !== "any") {
        const homeIsA = g.home.name === a.name || a.name.startsWith(g.home.name);
        if ((where === "home") !== homeIsA) return false;
      }
      return true;
    });
  }, [all, place, year, where, a, ufc, kind]);
  const hasBig = all.some((g) => (ufc ? g.stage === "Title fight" : g.stage));

  const noun = ufc ? "fighter" : "team";
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-1.5">
        <Picker sport={sport} competition={competition} kind={ufc ? "player" : "team"} value={a} onChange={(h) => { setA(h); onPick(null); }} placeholder={ufc ? "Fighter" : "Team"} />
        <span className="text-[10px] font-bold uppercase text-muted-foreground">vs</span>
        <Picker sport={sport} competition={competition} kind={ufc ? "player" : "team"} value={b} onChange={(h) => { setB(h); onPick(null); }} placeholder={`Any ${ufc ? "opponent" : "opponent"}`} disabled={!a} />
      </div>

      {!a ? (
        <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">
          Pick a {noun} — add an opponent to see only games between them.
        </p>
      ) : q.isLoading ? (
        <div className="space-y-1.5">
          <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground"><Loader2 className="h-3 w-3 animate-spin" /> Pulling every {ufc ? "fight" : "game"} since 2018…</p>
          {[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-surface-2/60" />)}
        </div>
      ) : (
        <>
          <div className="flex gap-1.5">
            <div className="relative flex-1">
              <MapPin className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input placeholder={ufc ? "Event or weight class" : "Stadium or city"} value={place} onChange={(e) => setPlace(e.target.value)} className="h-9 pl-8 text-sm" />
            </div>
            <select value={year} onChange={(e) => setYear(e.target.value)} className="h-9 rounded-md border border-border bg-surface-2 px-2 text-xs">
              <option value="">All years</option>
              {years.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          {hasBig && (
            <div className="flex gap-1">
              {(["all", "regular", "big"] as const).map((k) => (
                <Chip key={k} on={kind === k} onClick={() => setKind(k)}>
                  {k === "all" ? "All" : k === "regular" ? (ufc ? "Non-title" : "Regular season") : ufc ? "Title fights" : "Playoffs"}
                </Chip>
              ))}
            </div>
          )}
          {(topPlaces.length > 1 || !ufc) && (
            <div className="-mx-0.5 flex gap-1 overflow-x-auto pb-0.5">
              {!ufc && (["any", "home", "away"] as const).map((w) => (
                <Chip key={w} on={where === w} onClick={() => setWhere(w)}>{w === "any" ? "Home + away" : w === "home" ? `At ${a.name.split(" ").pop()}` : "On the road"}</Chip>
              ))}
              {topPlaces.length > 1 && topPlaces.map((p) => (
                <Chip key={p} on={place === p} onClick={() => setPlace(place === p ? "" : p)}>{p}</Chip>
              ))}
            </div>
          )}
          <p className="px-0.5 text-[10px] text-muted-foreground">{list.length} {ufc ? "fight" : "game"}{list.length === 1 ? "" : "s"} · newest first</p>
          {list.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-3 text-center text-xs text-muted-foreground">No matches. Try loosening the filters.</p>
          ) : (
            <div className="max-h-96 space-y-1.5 overflow-y-auto">
              {list.map((g) => {
                const on = picked?.externalId === g.externalId;
                return (
                  <button key={g.externalId} type="button" onClick={() => onPick(on ? null : g)}
                    className={`flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left ${on ? "border-primary bg-primary/10" : "border-border bg-surface-2/60"}`}>
                    <TeamMark logo={g.away.logo} code={g.away.code} name={g.away.name} color={g.away.color} size={26} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">
                        {g.away.name} <span className="text-muted-foreground">{ufc ? "vs" : "@"}</span> {g.home.name}
                      </p>
                      {g.stage ? <StageChip stage={g.stage} className="mb-0.5" /> : null}
                      <p className="truncate text-[10px] text-muted-foreground">
                        <span className="font-semibold text-foreground/80">{fmtDate(g.gameDate)}</span>
                        {" · "}
                        {ufc || g.status === "pre" ? g.statusDetail : `${g.away.score}-${g.home.score}${g.status === "in" ? " · Live" : ""}`}
                        {g.venue ? ` · ${g.venue}` : ""}
                      </p>
                    </div>
                    <TeamMark logo={g.home.logo} code={g.home.code} name={g.home.name} color={g.home.color} size={26} />
                    {on && <Check className="h-4 w-4 shrink-0 text-primary" />}
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold ${on ? "border-primary bg-primary/12 text-primary" : "border-border bg-surface-2/70 text-muted-foreground"}`}>
      {children}
    </button>
  );
}

function Picker({ sport, competition, kind, value, onChange, placeholder, disabled }: {
  sport: SportKey; competition: string; kind: "team" | "player"; value: SearchHit | null; onChange: (h: SearchHit | null) => void; placeholder: string; disabled?: boolean;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const term = useDebounced(text.trim());
  const res = useQuery({
    queryKey: ["stub-entity-search", sport, competition, term.toLowerCase()],
    queryFn: () => searchSportEntities({ data: { q: term, sport, competition } }),
    enabled: open && term.length >= (sport === "ufc" ? 2 : 1),
    staleTime: 10 * 60_000,
  });
  const hits = res.data?.hits ?? [];

  if (value) {
    return (
      <div className="flex h-10 min-w-0 items-center gap-1.5 rounded-md border border-primary/50 bg-primary/8 px-2">
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden bg-surface-2 ${kind === "player" ? "rounded-full" : "rounded"}`}>
          {value.image ? <img src={value.image} alt="" className="h-full w-full object-contain" /> : <User className="h-3.5 w-3.5" />}
        </span>
        <span className="min-w-0 flex-1 truncate text-xs font-semibold">{value.name}</span>
        <button type="button" aria-label="Clear" onClick={() => { onChange(null); setText(""); }}><X className="h-3.5 w-3.5 text-muted-foreground" /></button>
      </div>
    );
  }
  return (
    <div className="relative min-w-0">
      <Search className="absolute left-2 top-3 h-3.5 w-3.5 text-muted-foreground" />
      <Input value={text} disabled={disabled} onChange={(e) => { setText(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)} placeholder={placeholder} className="h-10 pl-7 pr-6 text-xs" />
      {res.isFetching && <Loader2 className="absolute right-2 top-3 h-3.5 w-3.5 animate-spin text-primary" />}
      {open && term.length >= 1 && !res.isFetching && (
        <div className="absolute left-0 right-0 top-11 z-20 max-h-64 min-w-[12rem] overflow-y-auto rounded-lg border border-border bg-popover shadow-lg">
          {hits.length === 0 ? (
            <p className="p-2.5 text-[11px] text-muted-foreground">No matches here.</p>
          ) : hits.map((h) => (
            <button key={`${h.sport}${h.id}`} type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(h); setOpen(false); }}
              className="flex w-full items-center gap-2 border-b border-border/60 px-2.5 py-2 text-left last:border-b-0 active:bg-surface-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden bg-surface-2 ${kind === "player" ? "rounded-full" : "rounded"}`}>
                {h.image ? <img src={h.image} alt="" loading="lazy" className="h-full w-full object-contain" /> : <User className="h-4 w-4" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-xs font-semibold">{h.name}</span>
                <span className="block truncate text-[10px] text-muted-foreground">{h.subtitle}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
