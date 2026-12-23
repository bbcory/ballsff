/**
 * GOAT Ladder new-formula preview (site admin only, Nov 26, 2026). Same league, both
 * formulas: who moved and why in plain words, then the new breakdown. Nothing changes for
 * the league until the new formula is switched on.
 */
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ChevronDown, Crown, Medal, Minus, Skull, Star } from "lucide-react";

import type { Lore } from "@/lib/league-lore.functions";

type Preview = NonNullable<Lore["goatPreview"]>;

const WHATS_NEW: [string, string][] = [
  ["The season in progress doesn't count yet", "No Sacko, playoff trip or season played until its title game is in."],
  ["Champions found through the bracket", "A 3rd-place or toilet-bowl game can't hide the champion or count as a playoff win."],
  ["Every title counts in full", "A ring is always 15 and a finals loss 6. Only playoff trips count less when most of the league gets in."],
  ["Scoring vs that season", "Points are compared to each season's own average, so a rule change can't inflate one era."],
  ["Schedule luck taken out (half)", "Each team's record vs the whole league every week shows who got lucky."],
  ["Missing grades are average", "No trades, drafts or box scores to grade? You get this league's average, so it can't hurt or help you."],
  ["Longevity rewards good seasons", "1 point per finished season, +1.5 for each winning or playoff season."],
  ["Tiers by place in this league", "Top 10% is Pantheon. Pantheon, Immortal and Dynasty also need a title."],
];

export function GoatPreview({ preview, name, oldNote }: { preview: Preview; name: (id: string) => string; oldNote?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const cmp = useMemo(() => new Map(preview.compare.map((c) => [c.team, c])), [preview]);
  const movers = preview.compare.filter((c) => c.oldRank !== c.newRank).length;

  return (
    <div className="space-y-3">
      <section className="panel border-primary/40 bg-primary/5 p-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Preview · only you can see this</p>
        <p className="mt-1 text-sm">
          The new formula on this league's real history. <span className="font-semibold">{movers} of {preview.compare.length}</span> managers change places.
          Tap anyone to see why they moved.
        </p>
        {oldNote ? <p className="mt-1 text-[11px] text-muted-foreground">{oldNote}</p> : null}
        <button type="button" onClick={() => setShowNew((v) => !v)} className="mt-2 text-xs font-semibold text-primary">
          {showNew ? "Hide what's different" : "What's different in the new formula?"}
        </button>
        {showNew ? (
          <ul className="mt-2 space-y-1.5">
            {WHATS_NEW.map(([t, d]) => (
              <li key={t} className="text-xs"><span className="font-semibold">{t}.</span> <span className="text-muted-foreground">{d}</span></li>
            ))}
          </ul>
        ) : null}
      </section>

      <ol className="space-y-2">
        {preview.rows.map((r) => {
          const c = cmp.get(r.team);
          const moved = c ? c.oldRank - c.newRank : 0;
          const isOpen = open === r.team;
          return (
            <li key={r.team} className={`panel overflow-hidden p-0 ${r.rank === 1 ? "border-primary/60" : ""}`}>
              <button type="button" onClick={() => setOpen(isOpen ? null : r.team)} className="flex w-full items-center gap-3 p-3 text-left">
                <span className="flex w-9 shrink-0 flex-col items-center">
                  <span className={`font-display text-xl font-black leading-none ${r.rank <= 3 ? "text-primary" : "text-muted-foreground"}`}>{r.rank}</span>
                  <span className={`mt-0.5 flex items-center text-[10px] font-bold ${moved > 0 ? "text-success" : moved < 0 ? "text-destructive" : "text-muted-foreground"}`}>
                    {moved > 0 ? <ArrowUp className="h-3 w-3" /> : moved < 0 ? <ArrowDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                    {moved !== 0 ? Math.abs(moved) : null}
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{name(r.team)}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
                    <span className="rounded border border-border px-1.5 py-px text-[10px] font-bold uppercase">{r.tier}</span>
                    {r.titles > 0 && <span className="flex items-center gap-0.5 font-semibold text-primary"><Crown className="h-3 w-3" />{r.titles}</span>}
                    {r.finals > 0 && <span className="flex items-center gap-0.5"><Medal className="h-3 w-3" />{r.finals}</span>}
                    {r.crowns > 0 && <span className="flex items-center gap-0.5"><Star className="h-3 w-3" />{r.crowns}</span>}
                    {r.sackos > 0 && <span className="flex items-center gap-0.5 text-destructive"><Skull className="h-3 w-3" />{r.sackos}</span>}
                    <span>{r.finished} finished season{r.finished === 1 ? "" : "s"} · {r.winPct}%</span>
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-2xl font-black leading-none tabular-nums">{r.score.toFixed(1)}</span>
                  <span className="block text-[10px] tabular-nums text-muted-foreground">was {c?.oldScore.toFixed(1) ?? "—"} (#{c?.oldRank ?? "—"})</span>
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
              </button>

              {isOpen ? (
                <div className="space-y-3 border-t border-border bg-muted/30 p-3">
                  <div>
                    <p className="mb-1 text-xs font-bold uppercase tracking-wider">Why it changed</p>
                    {c && c.notes.length ? (
                      <ul className="space-y-1">
                        {c.notes.slice(0, 5).map((n) => <li key={n} className="text-xs leading-snug">• {n}</li>)}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted-foreground">About the same under both formulas.</p>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-center">
                    <div className="rounded-lg border border-border bg-card px-2 py-1.5">
                      <p className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">Record vs whole league</p>
                      <p className="text-sm font-semibold tabular-nums">{r.allPlayPct}% <span className="text-[11px] font-normal text-muted-foreground">(real {r.winPct}%)</span></p>
                    </div>
                    <div className="rounded-lg border border-border bg-card px-2 py-1.5">
                      <p className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">Best 3 seasons</p>
                      <p className="text-sm font-semibold tabular-nums">{r.prime ? `${r.prime.from}–${r.prime.to}` : "Needs 3 seasons"}</p>
                    </div>
                  </div>
                  {r.categories.map((cat) => (
                    <div key={cat.key}>
                      <div className="mb-1 flex items-center justify-between text-xs font-bold uppercase tracking-wider">
                        <span>{cat.label}</span><span className="tabular-nums">{cat.pts}</span>
                      </div>
                      {cat.lines.map((l) => (
                        <div key={l.label} className="flex justify-between gap-2 text-xs">
                          <span className="text-muted-foreground">{l.label} <span className="opacity-70">· {l.detail}</span></span>
                          {l.pts != null ? <span className="shrink-0 font-semibold tabular-nums">{l.pts > 0 ? "+" : ""}{l.pts}</span> : null}
                        </div>
                      ))}
                    </div>
                  ))}
                  {r.penalty > 0 ? <div className="flex justify-between text-xs font-semibold text-destructive"><span>Sacko penalty · {r.sackos} × 3</span><span>−{r.penalty}</span></div> : null}
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
