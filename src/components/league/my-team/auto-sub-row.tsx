/** My Team: the auto-sub switch for your own team (auto-sub.ts). Shown only when the league allows it. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { autoSubQuery, saveAutoSub } from "@/lib/auto-sub.functions";

export function AutoSubRow({ leagueId, teamId, allowed }: { leagueId: string | null; teamId: string | null; allowed: boolean }) {
  const qc = useQueryClient();
  const opts = autoSubQuery(leagueId, teamId, allowed);
  const q = useQuery(opts);
  const save = useMutation({
    mutationFn: (on: boolean) => saveAutoSub({ data: { leagueId: leagueId!, teamId: teamId!, on } }),
    onSuccess: (r) => { qc.setQueryData(opts.queryKey, { allowed: true, on: r.on }); toast.success(r.on ? "Auto-sub is on" : "Auto-sub is off"); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (!allowed || !q.data?.allowed) return null;
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-card px-3 py-2.5">
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold">Auto-sub</span>
        <span className="block text-[11px] leading-snug text-muted-foreground">If a starter is ruled out before his game, your best healthy bench player who fits takes the spot. You get a notification and can change it until kickoff.</span>
      </span>
      <Switch aria-label="Auto-sub" checked={Boolean(q.data.on)} disabled={save.isPending} onCheckedChange={(on) => save.mutate(on)} />
    </div>
  );
}
