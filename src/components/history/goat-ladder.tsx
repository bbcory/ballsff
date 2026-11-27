import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronDown, Crown, Maximize2, Medal, Minimize2, Skull, Star } from "lucide-react";

import { useLore, LoreState } from "./lore";
import { GoatPreview } from "./goat-preview";
import { useAuth } from "@/lib/auth";
import { GOAT_WEIGHTS } from "@/lib/goat-ladder";
import type { Lore } from "@/lib/league-lore.functions";

type Row = Lore["goat"][number];
const SORTS = [
  { key: "score", label: "GOAT", v: (r: Row) => r.score },
  { key: "rings", label: "Rings", v: (r: Row) => r.titles * 100 + r.finals * 10 + r.score / 100 },
  { key: "win", label: "Win %", v: (r: Row) => r.winPct },
  { key: "draft", label: "Draft", v: (r: Row) => r.draft ?? 0 },
  { key: "ppg", label: "Scoring", v: (r: Row) => r.ppg },
] as const;

const tierStyle: Record<string, string> = {
  Pantheon: "border-primary bg-gradient-to-r from-primary/40 to-accent/30 text-primary font-black shadow-sm",
  Immortal: "border-primary bg-primary/20 text-primary",
  Dynasty: "border-primary/50 bg-primary/10 text-primary",
  "Playoff Threat": "border-accent/50 bg-accent/10 text-accent-foreground",
  "The Treadmill": "border-border bg-muted text-muted-foreground",
  "Cellar Dweller": "border-destructive/40 bg-destructive/10 text-destructive",
};

export function GoatLadder() {
  const q = useLore();
  const [sort, setSort] = useState<(typeof SORTS)[number]["key"]>("score");
  const [open, setOpen] = useState<string | null>(null);
  const [how, setHow] = useState(false);
  const [full, setFull] = useState(false);
  // Site admin: compare the current formula with the new one on this league.
  const { isSiteAdmin } = useAuth();
  const [formula, setFormula] = useState<"current" | "new">("current");
  const preview = isSiteAdmin ? q.data?.goatPreview ?? null : null;
  const list = useMemo(() => {
    const s = SORTS.find((x) => x.key === sort)!;
    return [...(q.data?.goat ?? [])].sort((a, b) => s.v(b) - s.v(a));
  }, [q.data, sort]);
  const W = GOAT_WEIGHTS;

  if (full && q.data) return (
    <div className="fixed inset-0 z-[90] overflow-y-auto bg-background px-3 pb-6 pt-[max(env(safe-area-inset-top),12px)]">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-primary">Hall of Fame</p>
          <h2 className="font-display text-lg font-black leading-none">The GOAT Ladder</h2>
        </div>
        <button onClick={() => setFull(false)} aria-label="Exit full screen" className="flex h-8 w-8 items-center justify-center rounded-full border border-border"><Minimize2 className="h-4 w-4" /></button>
      </div>
      <ol className="divide-y divide-border rounded-xl border border-border bg-surface">
        {list.map((r, i) => (
          <li key={r.team} className="flex items-center gap-2 px-2 py-1.5">
            <span className={`w-5 text-center font-display text-sm font-black ${i < 3 ? "text-primary" : "text-muted-foreground"}`}>{i + 1}</span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-bold leading-tight">{q.name(r.team)}</p>
              <p className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                <span className={`rounded border px-1 text-[9px] font-bold uppercase ${tierStyle[r.tier]}`}>{r.tier}</span>
                {r.titles > 0 && <span className="flex items-center gap-0.5 text-primary"><Crown className="h-2.5 w-2.5" />{r.titles}</span>}
                {r.sackos > 0 && <span className="flex items-center gap-0.5 text-destructive"><Skull className="h-2.5 w-2.5" />{r.sackos}</span>}
                <span>{r.seasons}yr · {r.winPct}%</span>
              </p>
            </div>
            <span className="font-display text-lg font-black">{r.score.toFixed(1)}</span>
          </li>
        ))}
      </ol>
    </div>
  );

  return (
    <LoreState q={q}>
      <section className="panel mb-4 overflow-hidden p-0">
        <div className="bg-gradient-to-br from-primary/25 via-surface to-surface p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-primary">Hall of Fame</p>
          <h2 className="font-display text-2xl font-black">The GOAT Ladder</h2>
          <p className="text-xs text-muted-foreground">Every manager who's ever played, ranked with no ceiling on rings, winning, scoring and front-office smarts.</p>
          <button onClick={() => setFull(true)} className="mr-4 mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary"><Maximize2 className="h-3 w-3" />Full screen</button>
          <button onClick={() => setHow(!how)} className="mt-2 text-xs font-semibold text-primary underline-offset-2 hover:underline">{how ? "Hide the formula" : "How is this scored?"}</button>
        </div>
        {how && (
          <div className="grid grid-cols-1 gap-2 border-t border-border p-4 text-xs sm:grid-cols-2">
            <Formula title={"Hardware · no cap"} lines={[`Every ring +${W.title}`, `Finals loss +${W.runnerUp}`, `Regular-season #1 +${W.regCrown}`, `Playoff trip +${W.playoff}`]} />
            <Formula title={`Winning · ${W.winningMax}`} lines={["Win rate: 30% = 0 → 70% = 15", "Playoff wins +1.5 each (no cap)", "Avg margin: +20/game = 4"]} />
            <Formula title={`Scoring · ${W.scoringMax}`} lines={["PPG vs league avg: 7.5, ±1 per 3 pts (max 11)", `${W.boomWeek}+ point weeks +0.25 each (no cap)`]} />
            <Formula title={`Manager IQ · ${W.iqMax}`} lines={["Drafting: value vs draft slot (10)", "Lineup IQ: % of best possible lineup (8)", "Trading: net starter points (7)", "No data yet = neutral half credit"]} />
            <Formula title={"Longevity · no cap"} lines={[`+${W.perSeason} per season played`, "Winning, Scoring and IQ are pulled toward a below-average 35% anchor for short careers: 1 season counts 50% of the gap, 2 = 67%, 3 = 75%"]} />
            <p className="sm:col-span-2 rounded-md border border-destructive/40 bg-destructive/10 p-2 text-destructive">Sacko penalty: −{W.sacko} per dead-last finish. Shown in red on every résumé.</p>
          </div>
        )}
      </section>

      {preview ? (
        <div role="tablist" aria-label="Formula" className="mb-3 grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-2/50 p-1">
          {([["current", "Current formula"], ["new", "New formula · preview"]] as const).map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={formula === k} onClick={() => setFormula(k)}
              className={`h-9 rounded-lg text-[12px] font-semibold ${formula === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{label}</button>
          ))}
        </div>
      ) : null}
      {preview && formula === "new" ? <GoatPreview preview={preview} name={(id) => q.name(id)} /> : (<>
      <div className="-mx-1 no-scrollbar mb-3 flex gap-2 overflow-x-auto px-1">
        {SORTS.map((s) => (
          <button key={s.key} onClick={() => setSort(s.key)} className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold ${sort === s.key ? "border-primary/60 bg-primary/15 text-primary" : "border-border bg-surface text-muted-foreground"}`}>{s.label}</button>
        ))}
      </div>

      <ol className="space-y-2">
        {list.map((r, i) => {
          const isOpen = open === r.team;
          const former = !q.data!.teams.find((t) => t.id === r.team)?.current;
          return (
            <li key={r.team} className={`panel overflow-hidden p-0 ${i === 0 ? "border-primary/60" : ""}`}>
              <button onClick={() => setOpen(isOpen ? null : r.team)} className="flex w-full items-center gap-3 p-3 text-left">
                <span className={`w-7 text-center font-display text-xl font-black ${i < 3 ? "text-primary" : "text-muted-foreground"}`}>{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold">{q.name(r.team)}{former && <span className="ml-1 text-xs font-normal text-muted-foreground">(former)</span>}</p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span className={`rounded border px-1.5 py-px text-[10px] font-bold uppercase ${tierStyle[r.tier]}`}>{r.tier}</span>
                    {r.titles > 0 && <span className="flex items-center gap-0.5 font-semibold text-primary"><Crown className="h-3 w-3" />{r.titles}</span>}
                    {r.finals > 0 && <span className="flex items-center gap-0.5"><Medal className="h-3 w-3" />{r.finals}</span>}
                    {r.crowns > 0 && <span className="flex items-center gap-0.5"><Star className="h-3 w-3" />{r.crowns}</span>}
                    {r.sackos > 0 && <span className="flex items-center gap-0.5 text-destructive"><Skull className="h-3 w-3" />{r.sackos}</span>}
                    <span>{r.seasons}yr · {r.winPct}% · {r.ppg} PPG</span>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-display text-2xl font-black leading-none">{r.score.toFixed(1)}</p>
                  <ChevronDown className={`ml-auto mt-1 h-4 w-4 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                </div>
              </button>
              {isOpen && (
                <div className="space-y-3 border-t border-border bg-muted/30 p-3">
                  {r.categories.map((c) => (
                    <div key={c.key}>
                      <div className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                        <span>{c.label}</span><span>{c.pts}</span>
                      </div>
                      <div className="mb-1 h-1.5 overflow-hidden rounded-full bg-border"><div className="h-full bg-primary" style={{ width: `${Math.min(100, (c.pts / c.max) * 100)}%` }} /></div>
                      {c.lines.map((l) => (
                        <div key={l.label} className="flex justify-between gap-2 text-xs">
                          <span className="text-muted-foreground">{l.label} <span className="opacity-70">· {l.detail}</span></span>
                          <span className="shrink-0 font-semibold">+{l.pts}</span>
                        </div>
                      ))}
                    </div>
                  ))}
                  {r.penalty > 0 && <div className="flex justify-between text-xs font-semibold text-destructive"><span>Sacko penalty · {r.sackos} × {W.sacko}</span><span>−{r.penalty}</span></div>}
                  <Link to="/history/manager/$franchise" params={{ franchise: r.team }} className="block text-xs font-semibold text-primary">Full career →</Link>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      </>)}
    </LoreState>
  );
}

const Formula = ({ title, lines }: { title: string; lines: string[] }) => (
  <div className="rounded-md border border-border p-2">
    <p className="mb-1 font-bold">{title}</p>
    {lines.map((l) => <p key={l} className="text-muted-foreground">{l}</p>)}
  </div>
);
