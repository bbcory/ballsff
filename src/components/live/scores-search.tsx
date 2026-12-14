import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Clock, Loader2, Search, User, X } from "lucide-react";

import { searchScores, type SearchHit } from "@/lib/scores-search.functions";
import { SPORTS } from "@/lib/sports-config";

function useDebounced(value: string, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

const label = (k: string) => SPORTS.find((s) => s.key === k)?.label ?? k.toUpperCase();

const RECENT_KEY = "scores-search-recent";
const RECENT_MAX = 5;

function readRecent(): SearchHit[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.slice(0, RECENT_MAX) : [];
  } catch {
    return [];
  }
}

function rememberHit(hit: SearchHit) {
  try {
    const next = [hit, ...readRecent().filter((h) => !(h.kind === hit.kind && h.sport === hit.sport && h.id === hit.id))].slice(0, RECENT_MAX);
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
}

/** Full-screen search for any team or player across every Scores sport. */
export function ScoresSearch({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [recent, setRecent] = useState<SearchHit[]>(() => readRecent());
  const input = useRef<HTMLInputElement>(null);
  const term = useDebounced(q.trim());
  useEffect(() => {
    input.current?.focus();
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  const res = useQuery({
    queryKey: ["scores-search", term.toLowerCase()],
    queryFn: () => searchScores({ data: { q: term } }),
    enabled: term.length >= 2,
    staleTime: 10 * 60_000,
    placeholderData: (prev) => prev,
  });
  const hits = term.length >= 2 ? res.data?.hits ?? [] : [];
  const teams = hits.filter((h) => h.kind === "team");
  const players = hits.filter((h) => h.kind === "player");

  const pick = (h: SearchHit) => {
    rememberHit(h);
    setRecent(readRecent());
    onClose();
  };
  const clearRecent = () => {
    try {
      localStorage.removeItem(RECENT_KEY);
    } catch {
      /* storage unavailable */
    }
    setRecent([]);
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background/98 backdrop-blur-md">
      <div className="border-b border-border pt-[var(--safe-top)]">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-2.5">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <input
              ref={input}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search any team or player"
              className="h-10 w-full rounded-xl border border-border bg-surface-2 pl-9 pr-9 text-sm outline-none focus:border-primary/60"
              enterKeyHint="search"
            />
            {res.isFetching && <Loader2 className="absolute right-3 top-3 h-4 w-4 animate-spin text-primary" />}
          </div>
          <button type="button" onClick={onClose} aria-label="Close search" className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-2">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
      <div className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-3 pb-[max(1.5rem,var(--safe-bottom))] pt-3">
        {term.length < 2 ? (
          recent.length > 0 ? (
            <section className="mb-4">
              <div className="mb-1.5 flex items-center justify-between px-1">
                <h3 className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                  <Clock className="h-3 w-3" /> Recent
                </h3>
                <button type="button" onClick={clearRecent} className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground active:text-foreground">
                  Clear
                </button>
              </div>
              <Group title="" hits={recent} onPick={pick} />
            </section>
          ) : (
            <p className="mt-10 text-center text-sm text-muted-foreground">Teams and players from every sport in Scores, college included.</p>
          )
        ) : hits.length === 0 && !res.isFetching ? (
          <p className="mt-10 text-center text-sm text-muted-foreground">No teams or players match "{term}".</p>
        ) : (
          <>
            <Group title="Teams" hits={teams} onPick={pick} />
            <Group title="Players" hits={players} onPick={pick} />
          </>
        )}
      </div>
    </div>
  );
}

function Group({ title, hits, onPick }: { title: string; hits: SearchHit[]; onPick: (h: SearchHit) => void }) {
  if (!hits.length) return null;
  return (
    <section className="mb-4">
      {title ? <h3 className="mb-1.5 px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">{title}</h3> : null}
      <div className="overflow-hidden rounded-xl border border-border bg-surface-1">
        {hits.map((h) => {
          const body = (
            <>
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden bg-surface-2 ${h.kind === "player" ? "rounded-full" : "rounded-lg"}`}>
                {h.image ? <img decoding="async" src={h.image} alt="" loading="lazy" className="h-full w-full object-contain" /> : <User className="h-5 w-5 text-muted-foreground" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{h.name}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{h.subtitle}</span>
              </span>
              <span className="rounded-md bg-primary/12 px-1.5 py-0.5 text-[9px] font-bold uppercase text-primary">{label(h.sport)}</span>
            </>
          );
          const cls = "flex items-center gap-3 border-b border-border/60 px-3 py-2.5 last:border-b-0 active:bg-surface-2";
          if (h.kind === "team") {
            return <Link key={`t${h.sport}${h.id}`} to="/live/team/$sport/$teamId" params={{ sport: h.sport, teamId: h.id }} search={{ date: undefined }} onClick={() => onPick(h)} className={cls}>{body}</Link>;
          }
          if (h.sport === "ufc") {
            return <Link key={`p${h.id}`} to="/live/ufc/fighter/$id" params={{ id: h.id }} onClick={() => onPick(h)} className={cls}>{body}</Link>;
          }
          return <Link key={`p${h.sport}${h.id}`} to="/live/player/$sport/$playerId" params={{ sport: h.sport, playerId: h.id }} search={{ date: undefined }} onClick={() => onPick(h)} className={cls}>{body}</Link>;
        })}
      </div>
    </section>
  );
}
