import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Check, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { livePropsQuery, myLivePicksQuery } from "@/lib/predictions-queries";
import { submitLivePick } from "@/lib/predictions.functions";
import type { SportKey } from "@/lib/sports-config";

/** Seconds left on the open window, ticking down on the phone. */
function useCountdown(closesAt: string | undefined) {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!closesAt) return;
    const tick = () => setLeft(Math.max(0, Math.round((new Date(closesAt).getTime() - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [closesAt]);
  return left;
}

function clockText(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * Quick questions that open during a stoppage — timeouts, quarter ends and
 * (with more on offer) halftime. They close on their own timer.
 */
export function LiveProps({ sport, gameId }: { sport: SportKey; gameId: string }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const live = useQuery(livePropsQuery(sport, gameId, true));
  const picks = useQuery(myLivePicksQuery(sport, gameId, Boolean(user)));
  const [busy, setBusy] = useState<string | null>(null);

  const window = live.data?.window ?? null;
  const left = useCountdown(window?.closesAt);

  if (!window || left <= 0) return null;

  const mine = new Map((picks.data?.picks ?? []).map((p) => [p.key, p]));

  const choose = async (propKey: string, selection: string) => {
    if (!user) return;
    setBusy(`${propKey}|${selection}`);
    try {
      await submitLivePick({ data: { sport, gameId, phaseKey: window.phaseKey, propKey, selection } });
      await queryClient.invalidateQueries({ queryKey: ["my-live-picks", sport, gameId] });
      await queryClient.invalidateQueries({ queryKey: ["my-accuracy"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save that one");
      await live.refetch();
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="mt-3 rounded-xl border border-primary/40 bg-primary/5 p-2.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="truncate text-[11px] font-semibold uppercase tracking-wide text-primary">
          {window.label} · live picks
        </h2>
        <span className="flex shrink-0 items-center gap-1 text-[11px] font-semibold tabular-nums text-muted-foreground">
          <Timer className="h-3.5 w-3.5" />
          {clockText(left)}
        </span>
      </div>

      {!user && (
        <p className="mb-2 text-[12px] text-muted-foreground">
          <Link to="/login" className="font-semibold text-primary">
            Sign in
          </Link>{" "}
          to call these while the game is stopped.
        </p>
      )}

      <div className="space-y-2">
        {window.props.map((p) => {
          const pick = mine.get(`${window.phaseKey}:${p.propKey}`);
          return (
            <div key={p.propKey}>
              <div className="flex items-baseline justify-between gap-2">
                <p className="truncate text-[13px] font-medium">{p.title}</p>
                <span className="shrink-0 text-[10px] uppercase tracking-wide text-muted-foreground">
                  {pick && pick.result !== "pending" ? pick.result : p.subtitle}
                </span>
              </div>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {p.options.map((o) => {
                  const selected = pick?.selection === o.value;
                  return (
                    <button
                      key={o.value}
                      type="button"
                      disabled={!user || Boolean(pick) || busy !== null}
                      onClick={() => void choose(p.propKey, o.value)}
                      className={`flex h-9 items-center justify-center gap-1.5 rounded-md border px-2 text-[12px] font-semibold disabled:opacity-60 ${
                        selected
                          ? "border-primary/60 bg-primary/15 text-primary"
                          : "border-border bg-background text-foreground"
                      }`}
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

      <p className="mt-2 text-[10px] text-muted-foreground">
        Locked in as soon as you tap — these close when play restarts.
      </p>
    </section>
  );
}
