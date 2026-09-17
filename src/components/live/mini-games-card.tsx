import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Activity, Check, Lock } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { miniGamesQuery } from "@/lib/mini-games-queries";
import { saveMiniGamePick } from "@/lib/mini-games.functions";
import type { SportKey } from "@/lib/sports-config";

/** One-tap daily questions, graded right or wrong once the slate is done. */
export function MiniGamesCard({ sport, date }: { sport: SportKey; date: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const games = useQuery(miniGamesQuery(sport, date, Boolean(user)));
  const [busy, setBusy] = useState<string | null>(null);

  const questions = games.data?.questions ?? [];
  if (questions.length === 0) return null;

  const choose = async (questionKey: string, optionId: string, label: string) => {
    if (!user) return;
    setBusy(`${questionKey}:${optionId}`);
    try {
      const res = await saveMiniGamePick({ data: { sport, date, questionKey, selection: optionId, label } });
      if (!res.ok) toast.error(res.message ?? "Couldn't save that pick.");
      await queryClient.invalidateQueries({ queryKey: ["mini-games", sport, date] });
    } catch {
      toast.error("Couldn't save that pick.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="panel p-4">
      <div className="mb-3 flex items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
          <Activity className="h-3.5 w-3.5" /> Mini games
        </p>
        <Link to="/live/leaderboard" className="text-[11px] font-semibold text-primary">
          Standings
        </Link>
      </div>

      <div className="grid gap-3">
        {questions.map((question) => (
          <div key={question.key}>
            <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold">
              {question.label}
              {question.locked && <Lock className="h-3 w-3 text-muted-foreground" />}
            </p>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {question.options.map((option) => {
                const mine = question.mySelection === option.id;
                const right = question.result && question.result === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    disabled={!user || question.locked || busy !== null}
                    onClick={() => choose(question.key, option.id, option.label)}
                    className={`min-h-[48px] shrink-0 rounded-lg border px-3 py-1.5 text-left disabled:opacity-60 ${
                      right
                        ? "border-success/60 bg-success/10"
                        : mine
                          ? "border-primary/60 bg-primary/10"
                          : "border-border bg-surface-2/70"
                    }`}
                  >
                    <span className="flex items-center gap-1 text-[13px] font-semibold">
                      {option.label}
                      {mine && <Check className="h-3 w-3 text-primary" />}
                    </span>
                    <span className="block max-w-[9rem] truncate text-[10px] text-muted-foreground">
                      {option.detail}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {!user && (
        <p className="mt-2 text-[11px] text-muted-foreground">
          <Link to="/login" className="font-semibold text-primary">
            Sign in
          </Link>{" "}
          to play along.
        </p>
      )}
    </section>
  );
}
