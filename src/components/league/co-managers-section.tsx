import { askConfirm } from "@/components/confirm-host";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { UserMinus, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { addCoManager, getTeamManagers, removeCoManager } from "@/lib/co-managers.functions";

/** Team editor section: share a team with co-managers who can do everything the owner can. */
export function CoManagersSection({ leagueId, teamId }: { leagueId: string; teamId: string }) {
  const qc = useQueryClient();
  const load = useServerFn(getTeamManagers);
  const add = useServerFn(addCoManager);
  const remove = useServerFn(removeCoManager);
  const key = ["team-managers", leagueId, teamId];
  const q = useQuery({ queryKey: key, queryFn: () => load({ data: { leagueId, teamId } }) });
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, done: string) {
    setBusy(true);
    try {
      await fn();
      toast.success(done);
      setPick("");
      await qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  const d = q.data;
  if (!d || (!d.canEdit && !d.isCoManager && d.managers.length === 0)) return null;
  return (
    <section className="space-y-2 border-t border-border pt-4">
      <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground"><Users className="h-4 w-4" />Co-managers</h3>
      <p className="text-[11px] text-muted-foreground">Co-managers can set lineups, make adds and drops, trade and draft for this team. They must be in the league and can't have their own team.</p>
      {d.managers.length === 0 && <p className="text-xs">No co-managers yet.</p>}
      {d.managers.map((m) => (
        <div key={m.userId} className="flex items-center justify-between gap-2">
          <span className="truncate text-sm">{m.name}{m.isMe ? " (you)" : ""}</span>
          {(d.canEdit || m.isMe) && (
            <Button size="sm" variant="outline" disabled={busy} onClick={async () => {
              if (m.isMe && !(await askConfirm({ title: "Stop co-managing this team?", description: "You'll lose access to its lineup, moves and trades.", confirmLabel: "Leave", destructive: true }))) return;
              void run(() => remove({ data: { leagueId, teamId, userId: m.userId } }), m.isMe ? "You left this team" : "Co-manager removed");
            }}>
              <UserMinus className="mr-1 h-4 w-4" />{m.isMe ? "Leave" : "Remove"}
            </Button>
          )}
        </div>
      ))}
      {d.canEdit && (
        d.candidates.length ? (
          <div className="flex gap-2">
            <select aria-label="Choose a league member" value={pick} onChange={(e) => setPick(e.target.value)} className="h-10 min-w-0 flex-1 rounded-md border border-border bg-surface-2 px-2 text-sm">
              <option value="">Choose a league member…</option>
              {d.candidates.map((c) => <option key={c.userId} value={c.userId}>{c.name}</option>)}
            </select>
            <Button disabled={busy || !pick} onClick={() => void run(() => add({ data: { leagueId, teamId, userId: pick } }), "Co-manager added")}>Add</Button>
          </div>
        ) : (
          <p className="text-[11px] text-muted-foreground">To add someone, invite them to the league first. Anyone who already has a team can't co-manage.</p>
        )
      )}
    </section>
  );
}
