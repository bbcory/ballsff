import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Flame, Lock, Target, X } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { gamePicksQuery, makeLivePick, type LivePickRow } from "@/lib/live-picks.functions";
import { isPickSport, KIND_LABEL, PICK_POINTS, type PickKind, type PickSide } from "@/lib/live-picks";
import { cn } from "@/lib/utils";

const KINDS: PickKind[] = ["winner", "next_score", "rest_of_way"];

/** Free Live Picks on one game: who wins, who scores next, who scores more the rest of the way. */
export function LivePicksPanel({ sport, gameId, competition, status }: { sport: string; gameId: string; competition: string; status: "pre" | "in" | "post" }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const enabled = Boolean(user) && isPickSport(sport) && status !== "post";
  const q = useQuery({ ...gamePicksQuery(sport, gameId, competition, status === "in"), enabled });
  const make = useServerFn(makeLivePick);
  const pick = useMutation({
    mutationFn: (v: { kind: PickKind; side: PickSide }) => make({ data: { sport, competition, gameId, ...v } }),
    onSuccess: (r) => {
      toast.success(`Locked in: ${r.pick.label}`);
      void qc.invalidateQueries({ queryKey: ["live-picks"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Couldn't save that call."),
  });

  if (!isPickSport(sport) || status === "post") return null;
  if (!user) {
    return (
      <section className="panel mt-3 flex items-center gap-3 p-3">
        <Target className="h-4 w-4 shrink-0 text-primary" />
        <p className="flex-1 text-[12px] text-muted-foreground">Make free calls on this game and earn BB Points.</p>
        <Link to="/login" className="text-[12px] font-semibold text-primary">Sign in</Link>
      </section>
    );
  }
  const d = q.data;
  if (!d || !d.ready || !d.window || !d.home || !d.away) return null;
  const openOf = (k: PickKind) => d.picks.find((p) => p.kind === k && p.status === "open") ?? null;
  const settled = d.picks.filter((p) => p.status !== "open").slice(0, 4);
  const outOfCalls = d.used >= d.limit;

  return (
    <section className="panel mt-3 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary"><Target className="h-3.5 w-3.5" />Live Picks</h3>
        <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
          {d.streak > 0 ? <span className="flex items-center gap-0.5 font-bold text-warning"><Flame className="h-3.5 w-3.5" />{d.streak}</span> : null}
          <span className="tabular-nums">{d.used}/{d.limit} today</span>
          <Link to="/picks" className="font-semibold text-primary">Record</Link>
        </div>
      </div>
      <div className="space-y-2">
        {KINDS.map((k) => {
          const w = d.window![k];
          const mine = openOf(k);
          return (
            <div key={k} className="rounded-lg bg-surface-2/50 p-2">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <p className="text-[12px] font-semibold">{KIND_LABEL[k]}</p>
                <span className="text-[10px] font-semibold text-muted-foreground">+{PICK_POINTS[k]} BB</span>
              </div>
              {mine ? (
                <p className="flex items-center gap-1.5 text-[12px]"><Lock className="h-3.5 w-3.5 text-primary" />Your call: <b>{mine.side === "home" ? d.home!.code : d.away!.code}</b></p>
              ) : !w.open ? (
                <p className="text-[11px] text-muted-foreground">{w.reason}</p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5">
                  {(["away", "home"] as const).map((side) => (
                    <button
                      key={side}
                      type="button"
                      disabled={pick.isPending || outOfCalls}
                      onClick={() => pick.mutate({ kind: k, side })}
                      className="h-9 rounded-md border border-border bg-background text-sm font-bold active:bg-primary/15 disabled:opacity-50"
                    >
                      {side === "home" ? d.home!.code : d.away!.code}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {settled.length ? (
        <div className="mt-2 space-y-1 border-t border-border/60 pt-2">
          {settled.map((p) => <PickResult key={p.id} p={p} />)}
        </div>
      ) : null}
      <p className="mt-2 text-[10px] text-muted-foreground">Free to play. Nothing to buy or lose — correct calls earn BB Points, which have no cash value.</p>
    </section>
  );
}

export function PickResult({ p }: { p: LivePickRow }) {
  return (
    <p className="flex items-center gap-1.5 text-[12px]">
      {p.status === "won" ? <Check className="h-3.5 w-3.5 text-success" /> : p.status === "lost" ? <X className="h-3.5 w-3.5 text-destructive" /> : <span className="h-3.5 w-3.5 text-center text-[10px] text-muted-foreground">–</span>}
      <span className={cn("min-w-0 flex-1 truncate", p.status === "void" && "text-muted-foreground")}>{p.label}</span>
      <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{p.status === "won" ? `+${p.points}` : p.status === "void" ? "No result" : p.status === "open" ? "Open" : "Missed"}</span>
    </p>
  );
}
