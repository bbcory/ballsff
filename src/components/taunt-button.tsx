import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Megaphone } from "lucide-react";
import { toast } from "sonner";

import { sendTaunt, tauntState } from "@/lib/points.functions";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

export const tauntStateQuery = (leagueId: string | null) => ({
  queryKey: ["points", "taunts", leagueId],
  queryFn: () => tauntState({ data: { leagueId: leagueId! } }),
  enabled: Boolean(leagueId),
  staleTime: 30_000,
});

/** Pick one of your taunts and fire it at your opponent, or into league chat. */
export function TauntButton({
  leagueId,
  targetUserId,
  targetTeamId,
  context,
  week,
  compact = true,
}: {
  leagueId: string | null;
  targetUserId?: string | null;
  targetTeamId?: string | null;
  context: "matchup" | "chat";
  week?: number | null;
  compact?: boolean;
}) {
  const qc = useQueryClient();
  const send = useServerFn(sendTaunt);
  const state = useQuery(tauntStateQuery(leagueId));
  const [open, setOpen] = useState(false);
  const fire = useMutation({
    mutationFn: (itemId: string) =>
      send({ data: { leagueId: leagueId!, itemId, targetUserId: targetUserId ?? null, targetTeamId: targetTeamId ?? null, context, ...(week ? { week } : {}) } }),
    onSuccess: (r) => {
      toast.success(`Taunt sent. ${r.left} left this week.`);
      setOpen(false);
      void qc.invalidateQueries({ queryKey: ["points", "taunts", leagueId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!leagueId) return null;
  const owned = state.data?.owned ?? [];

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Send a taunt"
          onClick={(e) => { e.stopPropagation(); e.preventDefault(); setOpen((v) => !v); }}
          className={compact
            ? "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
            : "flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface-2 px-2.5 text-[11px] font-semibold uppercase"}
        >
          <Megaphone className="h-4 w-4" />
          {!compact && "Taunt"}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-2" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1.5 flex items-center justify-between px-1">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Taunts</p>
          <p className="text-[10px] text-muted-foreground">{state.data?.left ?? 0} left this week</p>
        </div>
        {owned.length === 0 ? (
          <p className="px-1 py-2 text-[12px] text-muted-foreground">
            You don't own any taunts yet.{" "}
            <Link to="/shop" className="font-semibold text-primary">Visit the shop</Link>
          </p>
        ) : (
          <ul className="max-h-64 space-y-1 overflow-y-auto">
            {owned.map((t) => (
              <li key={t.id}>
                <button
                  type="button"
                  disabled={fire.isPending || (state.data?.left ?? 0) === 0}
                  onClick={() => fire.mutate(t.id)}
                  className="flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-left text-[12px] hover:bg-surface-2 disabled:opacity-50"
                >
                  <span className="text-xl">{t.emoji}</span>
                  <span className="min-w-0 flex-1 truncate">{t.line}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}

/** Taunts your opponent sent you this week, shown on the matchup card. */
export function ReceivedTaunts({ leagueId }: { leagueId: string | null }) {
  const state = useQuery(tauntStateQuery(leagueId));
  const list = state.data?.received ?? [];
  if (!list.length) return null;
  const t = list[0]!;
  return (
    <div className="mt-2 flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-2.5 py-1.5 text-[12px]">
      <span className="animate-bounce text-lg">{t.emoji}</span>
      <span className="min-w-0 flex-1 truncate"><span className="font-semibold">{t.from}:</span> {t.line}</span>
      {list.length > 1 && <span className="text-[10px] text-muted-foreground">+{list.length - 1}</span>}
    </div>
  );
}
