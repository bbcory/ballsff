import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Bell, BellRing, Check } from "lucide-react";
import { toast } from "sonner";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { sportsFollowsQuery } from "@/lib/sports-players-queries";
import {
  DEFAULT_ALERTS,
  removeSportsFollow,
  saveSportsFollow,
  type AlertKey,
  type FollowAlerts,
} from "@/lib/sports-follows.functions";

const LABELS: Array<{ key: AlertKey; label: string }> = [
  { key: "games", label: "Game starting" },
  { key: "scoring", label: "Scoring plays" },
  { key: "final", label: "Final score" },
  { key: "news", label: "News & injuries" },
];

/** Follow a player or team and choose which alerts they get. */
export function FollowButton({
  kind,
  sport,
  refId,
  name,
  teamCode,
  logo,
}: {
  kind: "player" | "team";
  sport: string;
  refId: string;
  name: string;
  teamCode?: string;
  logo?: string;
}) {
  const { user } = useAuth();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);

  const follows = useQuery(sportsFollowsQuery(Boolean(user)));
  const current = follows.data?.follows.find(
    (f) => f.kind === kind && f.sport === sport && f.refId === refId,
  );
  const alerts: FollowAlerts = current?.alerts ?? DEFAULT_ALERTS;

  const refresh = () => client.invalidateQueries({ queryKey: ["sports-follows"] });

  const save = useMutation({
    mutationFn: (next: Partial<FollowAlerts>) =>
      saveSportsFollow({
        data: {
          kind,
          sport,
          refId,
          name,
          teamCode: teamCode ?? "",
          logo: logo ?? "",
          alerts: { ...alerts, ...next },
        },
      }),
    onSuccess: () => void refresh(),
    onError: (e: Error) => toast.error(e.message),
  });

  const unfollow = useMutation({
    mutationFn: () => removeSportsFollow({ data: { kind, sport, refId } }),
    onSuccess: () => {
      setOpen(false);
      void refresh();
      toast.success(`No longer following ${name}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!user) return null;

  const following = Boolean(current);

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          if (!following) {
            save.mutate({}, { onSuccess: () => toast.success(`Following ${name}`) });
            setOpen(true);
            return;
          }
          setOpen((v) => !v);
        }}
        aria-label={following ? "Alert settings" : "Follow"}
        className={`flex h-9 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold uppercase tracking-wide ${
          following
            ? "border-primary/50 bg-primary/15 text-primary"
            : "border-border bg-surface-2 text-muted-foreground"
        }`}
      >
        {following ? <BellRing className="h-3.5 w-3.5" /> : <Bell className="h-3.5 w-3.5" />}
        {following ? "Following" : "Follow"}
      </button>

      {open && following && (
        <>
          <button
            type="button"
            aria-label="Close"
            className="fixed inset-0 z-30 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 z-40 mt-1 w-56 overflow-hidden rounded-xl border border-border bg-surface-1 shadow-xl">
            <p className="border-b border-border/60 px-3 py-2 text-[10px] uppercase tracking-wide text-muted-foreground">
              Alerts
            </p>
            {LABELS.map((row) => (
              <button
                key={row.key}
                type="button"
                onClick={() => save.mutate({ [row.key]: !alerts[row.key] } as Partial<FollowAlerts>)}
                className="flex w-full items-center justify-between gap-2 border-b border-border/50 px-3 py-2 text-left text-[13px]"
              >
                {row.label}
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                    alerts[row.key] ? "border-primary bg-primary/20 text-primary" : "border-border"
                  }`}
                >
                  {alerts[row.key] && <Check className="h-3 w-3" />}
                </span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => unfollow.mutate()}
              className="w-full px-3 py-2 text-left text-[12px] font-semibold uppercase tracking-wide text-destructive"
            >
              Unfollow
            </button>
          </div>
        </>
      )}
    </div>
  );
}
