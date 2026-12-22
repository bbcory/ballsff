import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { getTeamAlerts, saveTeamAlerts } from "@/lib/game-alerts.functions";
import { DEFAULT_TEAM_ALERTS, TEAM_ALERT_CHOICES } from "@/lib/team-alerts";

type State = Awaited<ReturnType<typeof getTeamAlerts>>;

/** One switch: alerts for every game your favorite teams play (team-alerts.ts). */
export function TeamAlertsCard({ teamsLink = "/profile-sports" }: { teamsLink?: "/profile-sports" }) {
  const load = useServerFn(getTeamAlerts);
  const save = useServerFn(saveTeamAlerts);
  const [state, setState] = useState<State | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    void load().then((s) => { if (alive) setState(s); }).catch(() => {});
    return () => { alive = false; };
  }, [load]);

  async function apply(on: boolean, events: string[]) {
    if (!state) return;
    const before = state;
    const next = on ? (events.length ? events : [...DEFAULT_TEAM_ALERTS]) : [];
    setState({ ...state, on: next.length > 0, events: next.length ? next : state.events });
    setBusy(true);
    try {
      await save({ data: { events: next as Array<"start" | "score" | "close" | "final"> } });
    } catch {
      setState(before);
      toast.error("Couldn't save your alerts.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel mt-4 space-y-2 p-4">
      <div className="flex min-h-[52px] items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold">Alerts for my favorite teams</h2>
          <p className="text-[11px] text-muted-foreground">Every game your teams play, in every sport. No need to turn alerts on game by game.</p>
        </div>
        <Switch checked={state?.on ?? false} disabled={!state || busy} onCheckedChange={(v) => void apply(v, state?.events ?? [])} />
      </div>
      {state?.on ? (
        <div className="flex flex-wrap gap-1.5">
          {TEAM_ALERT_CHOICES.map((c) => {
            const picked = state.events.includes(c.id);
            return (
              <button
                key={c.id}
                type="button"
                disabled={busy}
                onClick={() => {
                  const events = picked ? state.events.filter((e) => e !== c.id) : [...state.events, c.id];
                  void apply(events.length > 0, events);
                }}
                className={`h-8 rounded-full border px-3 text-xs font-semibold ${picked ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      ) : null}
      {state?.on && state.teamCount === 0 ? (
        <p className="text-[11px] text-muted-foreground">
          You haven't picked any favorite teams yet. <Link to={teamsLink} className="font-semibold text-primary">Pick your teams</Link>
        </p>
      ) : null}
      {state?.on && !state.ready ? (
        <p className="rounded-md border border-warning/35 bg-warning/10 px-2 py-1.5 text-[11px] leading-snug text-warning">
          {state.hasDevice ? "Game alerts are off in Notification settings." : "Enable notifications on this phone so these alerts can arrive."}
        </p>
      ) : null}
    </section>
  );
}
