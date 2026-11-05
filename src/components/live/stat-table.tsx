import { EspnImg } from "@/components/espn-img";
import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp } from "lucide-react";

import type { SportKey } from "@/lib/sports-config";

export interface StatCategory {
  name: string;
  label: string;
  columns: string[];
  columnNames: string[];
}

export interface StatRow {
  id: string;
  name: string;
  detail: string;
  logo: string;
  teamCode: string;
  values: Record<string, string[]>;
}

function numberOf(value: string | undefined) {
  if (!value || value === "-" || value === "--") return Number.NEGATIVE_INFINITY;
  const cleaned = value.replace(/,/g, "").replace(/[^0-9.\-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : Number.NEGATIVE_INFINITY;
}

function hasMeaningfulValues(values: string[] | undefined) {
  return (values ?? []).some((value) => {
    const normalized = value.trim().toLowerCase();
    if (!normalized || normalized === "-" || normalized === "--" || normalized === "n/a") return false;
    const numeric = Number(normalized.replace(/,/g, "").replace(/%$/, ""));
    return Number.isFinite(numeric) ? numeric !== 0 : true;
  });
}

/**
 * A sortable statistics table. Sorting and filtering run on data already in
 * the browser, so tapping a column reorders instantly.
 */
export function StatTable({
  sport,
  categories,
  rows,
  linkTeams = false,
  perGameOf,
  highlightId,
  emptyText = "No statistics yet.",
}: {
  sport: SportKey;
  categories: StatCategory[];
  rows: StatRow[];
  linkTeams?: boolean;
  perGameOf?: string;
  /** Row to highlight and scroll to — e.g. arriving from a player profile. */
  highlightId?: string | undefined;
  emptyText?: string;
}) {
  const usable = useMemo(
    () => categories.filter((c) => c.columns.length > 0 && rows.some((r) => hasMeaningfulValues(r.values[c.name]))),
    [categories, rows],
  );
  // "General" is mostly games-played filler, so lead with a real category.
  const initial = usable.find((c) => c.name !== "general") ?? usable[0];
  const [category, setCategory] = useState(initial?.name ?? "");
  const active = usable.find((c) => c.name === category) ?? usable[0];
  const [sortIndex, setSortIndex] = useState(() => primaryColumn(initial?.columnNames ?? []));
  const [desc, setDesc] = useState(true);
  const [perGame, setPerGame] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const next = usable.find((c) => c.name !== "general") ?? usable[0];
    setCategory(next?.name ?? "");
    setSortIndex(primaryColumn(next?.columnNames ?? []));
    setDesc(true);
    setPerGame(false);
    setQuery("");
  }, [sport, linkTeams]);

  const gamesIndex = useMemo(() => {
    if (!perGameOf) return -1;
    const general = categories.find((c) => c.name === perGameOf);
    return general ? general.columnNames.findIndex((n) => n.toLowerCase().includes("gamesplayed")) : -1;
  }, [categories, perGameOf]);

  const shown = useMemo(() => {
    if (!active) return [];
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (!hasMeaningfulValues(r.values[active.name])) return false;
      if (!q) return true;
      return r.name.toLowerCase().includes(q) || r.teamCode.toLowerCase().includes(q);
    });
    const games = (r: StatRow) => {
      if (!perGame || !perGameOf || gamesIndex < 0) return 1;
      const g = numberOf((r.values[perGameOf] ?? [])[gamesIndex]);
      return g > 0 ? g : 1;
    };
    const valueAt = (r: StatRow, i: number) => numberOf((r.values[active.name] ?? [])[i]) / games(r);
    return [...list].sort((a, b) => {
      const diff = valueAt(b, sortIndex) - valueAt(a, sortIndex);
      return desc ? diff : -diff;
    });
  }, [active, rows, query, sortIndex, desc, perGame, perGameOf, gamesIndex]);

  if (usable.length === 0 || rows.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">{emptyText}</p>
    );
  }

  const display = (r: StatRow, i: number) => {
    const raw = (r.values[active!.name] ?? [])[i] ?? "-";
    if (!perGame || !perGameOf || gamesIndex < 0) return raw;
    const g = numberOf((r.values[perGameOf] ?? [])[gamesIndex]);
    const v = numberOf(raw);
    if (g <= 0 || v === Number.NEGATIVE_INFINITY) return raw;
    return (v / g).toFixed(1);
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-1 overflow-x-auto border-y border-border/60 p-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {usable.map((c) => (
          <button
            key={c.name}
            type="button"
            onClick={() => {
              setCategory(c.name);
              setSortIndex(primaryColumn(c.columnNames));
              setDesc(true);
            }}
            className={`h-7 shrink-0 whitespace-nowrap rounded-md px-2.5 text-[10px] font-semibold uppercase ${
              active?.name === c.name ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search"
          className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface-2 px-3 text-[13px] outline-none placeholder:text-muted-foreground"
        />
        {perGameOf && gamesIndex >= 0 && (
          <button
            type="button"
            onClick={() => setPerGame((v) => !v)}
            className={`h-9 shrink-0 rounded-lg border px-3 text-[11px] font-semibold uppercase tracking-wide ${
              perGame ? "border-primary/50 bg-primary/10 text-primary" : "border-border bg-surface-2 text-muted-foreground"
            }`}
          >
            {perGame ? "Per game" : "Totals"}
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-md border border-border bg-surface-2">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max text-[12px] tabular-nums">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-muted-foreground">
                <th className="sticky left-0 z-10 bg-surface-2 px-3 py-2 text-left font-semibold">Name</th>
                {active?.columns.map((c, i) => (
                  <th key={`${c}-${i}`} className="px-2 py-2 text-right font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        if (sortIndex === i) setDesc((v) => !v);
                        else {
                          setSortIndex(i);
                          setDesc(true);
                        }
                      }}
                      className={`inline-flex items-center gap-0.5 ${sortIndex === i ? "text-primary" : ""}`}
                    >
                      {c}
                      {sortIndex === i &&
                        (desc ? <ArrowDown className="h-2.5 w-2.5" /> : <ArrowUp className="h-2.5 w-2.5" />)}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
               {shown.map((r, rowIndex) => (
                <tr
                  key={`${r.id}-${rowIndex}`}
                  ref={highlightId && r.id === highlightId ? (el) => el?.scrollIntoView({ block: "center" }) : undefined}
                  className={`group border-t border-border/60 even:bg-background/20 ${
                    highlightId && r.id === highlightId ? "bg-primary/15 even:bg-primary/15" : ""
                  }`}
                >
                  <td className="sticky left-0 z-10 bg-surface-2 px-3 py-2 group-even:bg-background">
                    <span className="flex items-center gap-2">
                      <span className="w-4 shrink-0 text-[10px] text-muted-foreground">{rowIndex + 1}</span>
                       {r.logo && <EspnImg src={r.logo} px={24} alt="" className="h-6 w-6 shrink-0 object-contain" />}
                      {linkTeams && r.teamCode ? (
                        <Link
                          to="/live/team/$sport/$teamId"
                          params={{ sport, teamId: r.teamCode }}
                          search={{ date: undefined }}
                          className="whitespace-nowrap text-primary"
                        >
                          {r.name}
                        </Link>
                      ) : /^\d+$/.test(r.id) ? (
                        <Link
                          to="/live/player/$sport/$playerId"
                          params={{ sport, playerId: r.id }}
                          search={{ date: undefined }}
                          className="whitespace-nowrap text-primary"
                        >
                          {r.name}
                        </Link>
                      ) : (
                        <span className="whitespace-nowrap">{r.name}</span>
                      )}
                      {(r.detail || r.teamCode) && !linkTeams && (
                        <span className="text-[10px] uppercase text-muted-foreground">
                          {[r.teamCode, r.detail].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </span>
                  </td>
                  {active?.columns.map((_, i) => (
                    <td key={i} className="px-2 py-2 text-right">
                      {display(r, i)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

/**
 * The column a category should open sorted by: yards for football offense,
 * tackles/sacks for defense, points for basketball/hockey, and so on —
 * never attempts or games played.
 */
const PRIMARY = [
  /^(passing|rushing|receiving|kickReturn|puntReturn|return)?yards$/i,
  /^(avgpoints|points)$/i,
  /^totaltackles$/i,
  /^sacks$/i,
  /^interceptions$/i,
  /^homeruns$/i,
  /^avg$/i,
  /^strikeouts$/i,
  /^savepct$/i,
  /^goals$/i,
  /^fieldgoalsmade$/i,
  /^totalpoints$/i,
  /^(punt|gross)?avgpuntyards$|^puntyards$/i,
  /^avg(rebounds|assists|steals|blocks)$/i,
  /^(rebounds|assists|steals|blocks)$/i,
];

export function primaryColumn(raw: string[]): number {
  const names = raw.map((n) => n.split(".").pop() ?? n);
  for (const re of PRIMARY) {
    const i = names.findIndex((n) => re.test(n));
    if (i >= 0) return i;
  }
  const skip = /attempt|gamesplayed|^gp$|games|started/i;
  const i = names.findIndex((n) => !skip.test(n));
  return i >= 0 ? i : 0;
}
