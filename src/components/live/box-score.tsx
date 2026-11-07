import { isHoops } from "@/lib/sports-config";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Image, Share2, Trophy } from "lucide-react";

import { Button } from "@/components/ui/button";
import { bbTone, hasBBScore } from "@/lib/bb-score";
import { gameGradesQuery } from "@/lib/bb-score-queries";
import { orderBoxScoreRows } from "@/lib/box-score-order";
import { boxScoreQuery } from "@/lib/sports-scores-queries";
import type { SportKey } from "@/lib/sports-config";
import { TeamBoxTable } from "@/components/live/team-box-table";
import { BoxScoreShare, type ShareGame } from "@/components/live/box-score-share";
import { TeamTile } from "@/components/live/premium-live";

/** Football box score categories, grouped the way the premium team view tabs them. */
const FOOTBALL_GROUPS = [
  { id: "offense", label: "Offense", test: /pass|rush|receiv|fumble/i },
  { id: "defense", label: "Defense", test: /defen|tackl|sack|intercept/i },
  { id: "kicking", label: "Kicking", test: /kicking|punting|field goal/i },
  { id: "returns", label: "Returns", test: /return/i },
] as const;
type FootballGroup = (typeof FOOTBALL_GROUPS)[number]["id"];
function footballGroup(title: string): FootballGroup {
  // Returns first: "Kick Returns" must not land under Kicking.
  if (/return/i.test(title)) return "returns";
  return FOOTBALL_GROUPS.find((g) => g.test.test(title))?.id ?? "offense";
}

/** The full statistical view of a game, refreshed while it is being played. */
/** "31-70" / "44.3" style values -> the leading number, main text and a percentage when present. */
function splitStat(value: string) {
  const v = value.trim();
  const made = v.match(/^(\d+)\s*[-/]\s*(\d+)$/);
  if (made) {
    const m = Number(made[1]), a = Number(made[2]);
    return { main: `${m}/${a}`, pct: a > 0 ? `${((m / a) * 100).toFixed(1).replace(/\.0$/, "")}%` : "", n: a > 0 ? m / a : 0 };
  }
  const n = Number.parseFloat(v.replace(/[^0-9.\-]/g, ""));
  return { main: v, pct: "", n: Number.isFinite(n) ? Math.max(0, n) : 0 };
}

/** Stats where the smaller number wins (the bar and the bold go to the team with fewer). */
const LOWER_IS_BETTER = /turnover|foul|penalt|sacked|giveaway|lost|interceptions? thrown|times sacked/i;

/** A team's color from the scoreboard feed, or a token when the feed has none. */
function sideColor(team: { color?: string | undefined }, fallback: string) {
  const c = team.color?.trim();
  if (!c) return fallback;
  return c.startsWith("#") ? c : `#${c}`;
}

type ColoredSide = ShareGame["home"] & { color?: string | undefined };

export function BoxScore({ sport, gameId, live, game, competition = "", view = "game", part }: { sport: SportKey; gameId: string; live: boolean; game: ShareGame; competition?: string; view?: "game" | "away" | "home"; part?: "linescore" | "stats" }) {
  const { data, isPending } = useQuery(boxScoreQuery(sport, gameId, live, competition));
  const grades = useQuery({ ...gameGradesQuery(sport, gameId, live), enabled: hasBBScore(sport) });
  const [selectedTeam] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [sharePlayerId, setSharePlayerId] = useState<string | null>(null);
  const [shareTop, setShareTop] = useState(false);
  const [category, setCategory] = useState<FootballGroup>("offense");

  const gradeRows = grades.data?.grades ?? [];
  const gradeByAthlete = useMemo(() => new Map(gradeRows.map(grade => [grade.athleteId, grade])), [gradeRows]);

  if (isPending && !data) {
    return (
      <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
        Loading the box score…
      </p>
    );
  }

  const linescore = data?.linescore ?? null;
  const teamStats = data?.teamStats ?? null;
  const tables = data?.tables ?? [];
  const teams = Array.from(new Set([
    ...(linescore?.rows.map((row) => row.team) ?? []),
    ...tables.map((table) => table.team),
  ].filter(Boolean)));
  const sideCode = view === "home" ? game.home.code : view === "away" ? game.away.code : "";
  const sideTeam = view === "game" ? "" : teams.find((t) => t.toUpperCase() === sideCode.toUpperCase())
    ?? teams.find((t) => sideCode.toUpperCase().startsWith(t.toUpperCase()) || t.toUpperCase().startsWith(sideCode.toUpperCase()))
    ?? teams[view === "home" ? 1 : 0] ?? "";
  const activeTeam = sideTeam || (teams.includes(selectedTeam) ? selectedTeam : (teams[0] ?? ""));
  const teamTables = activeTeam ? tables.filter((table) => table.team === activeTeam) : tables;
  // Premium football team view: Offense / Defense / Kicking / Returns tabs.
  const footballTabs = (sport === "nfl" || sport === "ncaaf") && view !== "game"
    ? FOOTBALL_GROUPS.filter((g) => teamTables.some((t) => footballGroup(t.title) === g.id))
    : [];
  const activeCategory = footballTabs.some((g) => g.id === category) ? category : (footballTabs[0]?.id ?? "offense");
  const activeTables = footballTabs.length > 1 ? teamTables.filter((t) => footballGroup(t.title) === activeCategory) : teamTables;


  if (!linescore && !teamStats && tables.length === 0) {
    if (part === "stats") return null;
    if (sport === "ufc") return (
      <div className="space-y-3" data-no-game-swipe data-no-swipe-back>
        <section className="border-y border-border/70 bg-surface-2/45 px-3 py-3">
          <div className="flex items-center justify-between gap-3">
            <span><span className="block font-display text-[17px] uppercase text-foreground">Fight graphics</span><span className="block text-[9px] font-semibold uppercase text-muted-foreground">Square · ready to share</span></span>
            <Button type="button" size="sm" variant="outline" onClick={() => { setSharePlayerId(null); setShareOpen(true); }}><Image />Fight graphic</Button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[{ id: "ufc-away", side: game.away }, { id: "ufc-home", side: game.home }].map(({ id, side }) => <Button key={id} type="button" variant="secondary" className="min-w-0 justify-start" onClick={() => { setSharePlayerId(id); setShareOpen(true); }}><Image /><span className="truncate">{side.name || side.code}</span></Button>)}
          </div>
        </section>
        <p className="px-3 text-sm text-muted-foreground">Detailed public round stats are not reliably published yet.</p>
        <BoxScoreShare sport={sport} competition={competition} game={game} linescore={null} tables={[]} playerId={sharePlayerId} open={shareOpen} onOpenChange={setShareOpen} />
      </div>
    );
    return (
      <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">
        No box score yet for this game.
      </p>
    );
  }

  return (
    <div className="space-y-4" data-no-game-swipe data-no-swipe-back>
      {view === "game" && part !== "stats" && linescore && (() => {
        const sides = [game.away as ColoredSide, game.home as ColoredSide];
        const totals = linescore.rows.map((r) => Number(r.total));
        const decided = game.status === "post" && totals.length === 2 && totals[0] !== totals[1];
        return (
          <section className="overflow-hidden rounded-[18px] border border-border bg-surface-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
            <div className="flex items-center justify-between px-3.5 pb-1 pt-3">
              <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-primary">
                {game.status === "in" ? <span className="size-1.5 animate-pulse rounded-full bg-destructive" /> : null}
                {game.status === "post" ? "Final" : game.status === "in" ? (game.statusDetail || "Live") : "Line score"}
              </h3>
              <div className="flex">
                <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-muted-foreground" onClick={() => { setSharePlayerId(null); setShareTop(false); setShareOpen(true); }}>
                  <Share2 />Share
                </Button>
                {tables.length > 0 ? <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px] text-muted-foreground" onClick={() => { setSharePlayerId(null); setShareTop(true); setShareOpen(true); }}>
                  <Trophy />Top performers
                </Button> : null}
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse tabular-nums">
                <thead>
                  <tr className="text-[11px] text-muted-foreground">
                    <th className="pb-2 pl-3.5 text-left font-semibold">Team</th>
                    {linescore.periods.map((p) => <th key={p} className="min-w-7 px-1 pb-2 text-center font-semibold">{p}</th>)}
                    <th className="pb-2 pr-3.5 text-right font-semibold">T</th>
                  </tr>
                </thead>
                <tbody>
                  {linescore.rows.map((row, ri) => {
                    const other = linescore.rows[1 - ri];
                    const side = sides[ri] ?? sides[0]!;
                    const won = decided && Number(row.total) > Number(other?.total ?? 0);
                    const ahead = other ? Number(row.total) > Number(other.total) : false;
                    return (
                      <tr key={row.team} className="border-t border-border/70">
                        <td className="py-2.5 pl-3.5 pr-2">
                          <div className="flex min-w-0 items-center gap-2.5">
                            <TeamTile team={{ logo: row.logo || side.logo, code: row.team, color: side.color }} size={32} />
                            <span className="min-w-0">
                              <span className="flex items-center gap-1.5 font-display text-[19px] uppercase leading-none tracking-wide">
                                <span className="truncate">{side.name || row.team}</span>
                                {won ? <span aria-label="Winner" className="size-0 border-y-[5px] border-l-[6px] border-y-transparent border-l-primary" /> : null}
                              </span>
                              <span className="mt-0.5 block text-[10px] font-semibold uppercase text-muted-foreground">{row.team}</span>
                            </span>
                          </div>
                        </td>
                        {row.values.map((v, i) => {
                          const better = other ? Number(v) > Number(other.values[i]) : false;
                          return <td key={i} className={`px-1 py-2.5 text-center text-[15px] ${better ? "font-bold text-foreground" : "text-muted-foreground"}`}>{v || "–"}</td>;
                        })}
                        <td className={`py-2.5 pr-3.5 text-right font-display text-[30px] leading-none ${ahead || (!decided && game.status !== "post") ? "text-foreground" : "text-muted-foreground"}`}>{row.total}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        );
      })()}
      {view === "game" && part !== "stats" && !linescore ? (
        <div className="flex justify-end px-1">
          <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => { setSharePlayerId(null); setShareTop(false); setShareOpen(true); }}>
            <Share2 />Share game
          </Button>
          {tables.length > 0 ? <Button type="button" size="sm" variant="ghost" className="h-7 px-2 text-[11px]" onClick={() => { setSharePlayerId(null); setShareTop(true); setShareOpen(true); }}>
            <Trophy />Top performers
          </Button> : null}
        </div>
      ) : null}

      {view !== "game" && activeTables.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface-2 p-4 text-sm text-muted-foreground">No player stats yet for this team.</p>
      ) : null}
      {view !== "game" && activeTables.length > 0 && (
        <section data-team-view>
          {(() => {
            const me = (view === "home" ? game.home : game.away) as ColoredSide;
            const them = (view === "home" ? game.away : game.home) as ColoredSide;
            const result = game.status === "post"
              ? `${me.score > them.score ? "Won" : me.score < them.score ? "Lost" : "Tied"} ${me.score}–${them.score} ${view === "home" ? "vs" : "at"} ${them.code}`
              : game.status === "in" ? `${me.score}–${them.score} · ${game.statusDetail || "Live"}` : `${view === "home" ? "vs" : "at"} ${them.code}`;
            return (
              <div className="mb-3 flex items-center gap-3">
                <TeamTile team={{ logo: me.logo, code: me.code, color: me.color }} size={46} />
                <div className="min-w-0">
                  <h3 className="truncate font-display text-[28px] uppercase leading-[0.95] text-foreground">{me.name || activeTeam}</h3>
                  <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{result}</p>
                </div>
              </div>
            );
          })()}
          {teamStats ? <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 tabular-nums [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Team statistics">
            {h2hRows(teamStats.rows).slice(0, 8).map(row => {
              const index = teamStats.columns.findIndex(code => code === activeTeam);
              const value = splitStat(row.values[index] ?? "");
              if (!value.main || value.main === "—") return null;
              const big = value.pct ? value.pct.replace("%", "") : value.main;
              return (
                <div key={row.label} className="min-w-[76px] shrink-0 rounded-xl border border-border bg-surface-2 px-2.5 py-2">
                  <span className="block font-display text-[22px] leading-none text-foreground">{big}{value.pct ? <span className="ml-0.5 text-[11px] text-muted-foreground">%</span> : null}</span>
                  <span className="mt-1 block truncate text-[9px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{row.label}{value.pct ? ` · ${value.main}` : ""}</span>
                </div>
              );
            })}
          </div> : null}
          {footballTabs.length > 1 ? (
            <div className="mb-3 flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Stat category">
              {footballTabs.map((g) => (
                <button key={g.id} type="button" role="tab" aria-selected={activeCategory === g.id} onClick={() => setCategory(g.id)}
                  className={`h-9 shrink-0 rounded-full border px-4 text-[13px] font-semibold ${activeCategory === g.id ? "border-transparent bg-primary text-primary-foreground" : "border-border bg-surface-2/60 text-muted-foreground"}`}>
                  {g.label}
                </button>
              ))}
            </div>
          ) : null}
          {activeTables.map((table, idx) => {
            const orderedRows = orderBoxScoreRows(table.rows, table.columns, table.title, sport, gradeRows);
            const hasStarters = orderedRows.some((r) => r.starter) && orderedRows.some((r) => !r.starter);
            const groups = hasStarters
              ? [{ label: isHoops(sport) ? "Starters" : "Starters", rows: orderedRows.filter((r) => r.starter) }, { label: "Bench", rows: orderedRows.filter((r) => !r.starter) }]
              : [{ label: "", rows: orderedRows }];
            
            return (
              <section key={`${table.team}-${table.title}-${idx}`} className="mb-4 last:mb-0">
                <TeamBoxTable title={table.title} sport={sport} table={table} groups={groups} grades={gradeByAthlete} teamColor={sideColor((view === "home" ? game.home : game.away) as ColoredSide, "var(--border)")} onShare={(id) => { setShareTop(false); setSharePlayerId(id); setShareOpen(true); }} />
              </section>
            );
          })}
        </section>
      )}

      {view === "game" && part !== "linescore" && teamStats && (() => {
        const ca = sideColor(game.away as ColoredSide, "var(--primary)");
        const cb = sideColor(game.home as ColoredSide, "var(--chart-5)");
        return (
          <section className="overflow-hidden rounded-[18px] border border-border bg-surface-2 shadow-[inset_0_1px_0_rgb(255_255_255/0.04)]">
            <div className="flex items-center justify-between px-3.5 pb-2 pt-3">
              <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">Team stats</h3>
              <div className="flex items-center gap-3 text-[10px] font-bold uppercase text-muted-foreground">
                <span className="flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: ca }} />{game.away.code}</span>
                <span className="flex items-center gap-1"><span className="size-2 rounded-full" style={{ background: cb }} />{game.home.code}</span>
              </div>
            </div>
            {h2hRows(teamStats.rows).map((row) => {
              const a = splitStat(row.values[0] ?? "");
              const b = splitStat(row.values[1] ?? "");
              const lower = LOWER_IS_BETTER.test(row.label);
              const aBetter = lower ? a.n < b.n : a.n > b.n;
              const bBetter = lower ? b.n < a.n : b.n > a.n;
              const wa = lower ? b.n : a.n, wb = lower ? a.n : b.n;
              const share = wa + wb > 0 ? (wa / (wa + wb)) * 100 : 50;
              return (
                <div key={row.label} className="border-t border-border/70 px-3.5 py-2.5">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 tabular-nums">
                    <span className="truncate text-left"><span className={`text-[16px] ${aBetter ? "font-bold text-foreground" : "font-semibold text-muted-foreground"}`}>{a.main || "–"}</span>{a.pct ? <span className="ml-1.5 text-[11px] text-muted-foreground">{a.pct}</span> : null}</span>
                    <span className="text-center text-[11px] font-semibold text-muted-foreground">{row.label}</span>
                    <span className="truncate text-right">{b.pct ? <span className="mr-1.5 text-[11px] text-muted-foreground">{b.pct}</span> : null}<span className={`text-[16px] ${bBetter ? "font-bold text-foreground" : "font-semibold text-muted-foreground"}`}>{b.main || "–"}</span></span>
                  </div>
                  <div className="mt-1.5 flex h-[5px] gap-[3px]">
                    <span className="rounded-full transition-[flex] duration-500" style={{ flex: share, background: ca, opacity: aBetter ? 1 : 0.38 }} />
                    <span className="rounded-full transition-[flex] duration-500" style={{ flex: 100 - share, background: cb, opacity: bBetter ? 1 : 0.38 }} />
                  </div>
                </div>
              );
            })}
          </section>
        );
      })()}
      {part !== "stats" ? <BoxScoreShare sport={sport} competition={competition} game={game} linescore={linescore} tables={tables} playerId={sharePlayerId} open={shareOpen} onOpenChange={setShareOpen} grades={gradeRows} initialTop={shareTop && !sharePlayerId} /> : null}
    </div>
  );
}


function StatLine({ columns, values, big = false }: { columns: string[]; values: string[]; big?: boolean }) {
  return (
    <div className={`mt-1 flex tabular-nums ${big ? "gap-4" : "gap-3"}`}>
      {columns.map((column, i) => {
        const v = values[i] || "–";
        const tone = column === "+/-" && /^\+?[1-9]/.test(v) ? "text-success" : column === "+/-" && v.startsWith("-") && v !== "-" ? "text-destructive" : "text-foreground";
        return (
          <span key={`${column}-${i}`} className="flex min-w-[2.4rem] flex-col">
            <span className={`font-display leading-none ${big ? "text-[24px]" : "text-[21px]"} ${tone}`}>{v}</span>
            <span className="mt-0.5 text-[9px] font-semibold uppercase text-muted-foreground">{column}</span>
          </span>
        );
      })}
    </div>
  );
}

/** Head-to-head rows without repeats: percentage rows when a made/att row covers them, and empty bookkeeping rows. */
function h2hRows<T extends { label: string; values: string[] }>(rows: T[]): T[] {
  const hasMadeAtt = rows.some((r) => /^\d+\s*[-/]\s*\d+$/.test((r.values[0] ?? "").trim()));
  return rows.filter((r) => {
    if (hasMadeAtt && /%|percent(?!.*led)/i.test(r.label)) return false;
    const zero = r.values.every((v) => !v || v.trim() === "0");
    if (zero && /technical|flagrant|team turnover/i.test(r.label)) return false;
    if (/^total technical/i.test(r.label)) return false;
    return true;
  });
}
