import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Check, Trophy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { myPicksQuery, predictionMarketsQuery } from "@/lib/predictions-queries";
import { removePrediction, submitPrediction } from "@/lib/predictions.functions";
import { startEventLabel, type SportKey } from "@/lib/sports-config";

/**
 * Pregame picks for one game: winner, spread, total, team totals and player
 * props. Locked once the game kicks off; results show up after grading.
 */
export function PredictionPanel({ sport, gameId }: { sport: SportKey; gameId: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const markets = useQuery(predictionMarketsQuery(sport, gameId));
  const picks = useQuery(myPicksQuery(sport, gameId, Boolean(user)));
  const [busy, setBusy] = useState<string | null>(null);

  const rows = markets.data?.markets ?? [];
  const locked = markets.data?.locked ?? false;
  if (rows.length === 0) return null;

  const mine = new Map((picks.data?.picks ?? []).map((p) => [`${p.kind}|${p.propKey}`, p]));

  const choose = async (
    market: (typeof rows)[number],
    option: { value: string; label: string },
  ) => {
    if (!user) return;
    const key = `${market.kind}|${market.propKey}`;
    const current = mine.get(key);
    setBusy(`${key}|${option.value}`);
    try {
      if (current?.selection === option.value) {
        await removePrediction({ data: { sport, gameId, kind: market.kind, propKey: market.propKey } });
      } else {
        await submitPrediction({
          data: {
            sport,
            gameId,
            kind: market.kind,
            propKey: market.propKey,
            selection: option.value,
            line: market.line,
            label: `${market.title} — ${option.label}`,
          },
        });
      }
      await queryClient.invalidateQueries({ queryKey: ["my-picks", sport, gameId] });
      await queryClient.invalidateQueries({ queryKey: ["my-accuracy"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save that pick");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mt-3 border-t border-border/70 pt-2">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          <Trophy className="h-3.5 w-3.5" />
          Your picks
        </h2>
        <Link to="/live/leaderboard" className="text-[11px] font-semibold text-primary">
          Leaderboard
        </Link>
      </div>

      {!user && (
        <p className="mb-2 rounded-xl border border-border bg-background p-2.5 text-[12px] text-muted-foreground">
          <Link to="/login" className="font-semibold text-primary">
            Sign in
          </Link>{" "}
          to make picks and track your accuracy.
        </p>
      )}
      {user && locked && (
        <p className="mb-2 text-[11px] text-muted-foreground">
          Picks locked at {startEventLabel(sport).toLowerCase()}.
        </p>
      )}

      <div className="divide-y divide-border/60 border-y border-border/60">
        {rows.map((m) => {
          const key = `${m.kind}|${m.propKey}`;
          const pick = mine.get(key);
          return (
            <div key={key} className="py-2">
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-[13px] font-medium">{m.title}</p>
                <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">
                  {pick && pick.result !== "pending" ? pick.result : m.subtitle}
                </span>
              </div>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {m.options.map((o) => {
                  const selected = pick?.selection === o.value;
                  const graded = selected && pick && pick.result !== "pending";
                  const tone = graded
                    ? pick!.result === "correct"
                      ? "border-emerald-500/60 bg-emerald-500/10 text-emerald-400"
                      : pick!.result === "incorrect"
                        ? "border-destructive/50 bg-destructive/10 text-destructive"
                        : "border-border bg-surface-2 text-muted-foreground"
                    : selected
                      ? "border-primary/60 bg-primary/10 text-primary"
                      : "border-border bg-background text-foreground";
                  return (
                    <button
                      key={o.value}
                      type="button"
                      disabled={!user || locked || busy !== null}
                      onClick={() => void choose(m, o)}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-md border px-2 text-[12px] font-semibold disabled:opacity-60 ${tone}`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                      <span className="truncate">{o.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
