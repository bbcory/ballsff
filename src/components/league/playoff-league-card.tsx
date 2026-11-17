/**
 * Playoff League card (playoff-league.ts). On a regular NFL league's home once its
 * season is over: the commissioner starts the Playoff League, everyone else taps
 * "I'm in", and joined members jump into it. On the Playoff League itself (its
 * draft hub): who's in, who hasn't joined, and when the draft can start.
 * Hidden from members until the site switch is on; the site admin always sees it
 * and can flip the switch here.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Trophy, Users } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useActiveLeague } from "@/lib/active-league";
import { myLeaguesQuery } from "@/lib/engine-queries";
import { MAX_TEAMS, MIN_TEAMS } from "@/lib/playoff-league";
import { joinPlayoffLeagueFn, playoffLeagueStatusQuery, setPlayoffLeaguesOn, startPlayoffLeagueFn } from "@/lib/playoff-league.functions";

function kickoffLabel(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  return d.toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET";
}

export function PlayoffLeagueCard({ leagueId, inDraftHub = false }: { leagueId: string | null; inDraftHub?: boolean }) {
  const qc = useQueryClient();
  const { switchLeague } = useActiveLeague();
  const q = useQuery(playoffLeagueStatusQuery(leagueId));
  const s = q.data;
  const refresh = async (goTo?: string) => {
    await qc.invalidateQueries({ queryKey: ["playoff-league"] });
    await qc.invalidateQueries({ queryKey: myLeaguesQuery.queryKey });
    if (goTo) setTimeout(() => switchLeague(goTo), 300);
  };
  const start = useMutation({
    mutationFn: () => startPlayoffLeagueFn({ data: { leagueId: leagueId! } }),
    onSuccess: (r) => { toast.success(r.already ? "Your Playoff League is already started." : "Playoff League started. Your league just got an alert to join."); void refresh(r.leagueId); },
    onError: (e: Error) => toast.error(e.message),
  });
  const join = useMutation({
    mutationFn: () => joinPlayoffLeagueFn({ data: { leagueId: leagueId! } }),
    onSuccess: (r) => { toast.success(r.already ? "You're already in." : "You're in. See you at the draft."); void refresh(r.leagueId); },
    onError: (e: Error) => toast.error(e.message),
  });
  const toggle = useMutation({
    mutationFn: (enabled: boolean) => setPlayoffLeaguesOn({ data: { enabled } }),
    onSuccess: (r) => { toast.success(r.enabled ? "Playoff Leagues are on for everyone." : "Playoff Leagues are hidden from members again."); void refresh(); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (!s || !s.visible || s.kind === "none") return null;
  // A regular league only shows the card once there's something to do: the window is open, or a Playoff League exists.
  if (s.kind === "parent" && !s.child && !s.canStart) return null;
  if (s.kind === "child" && !inDraftHub && s.child?.status !== "setup") return null;

  const kick = kickoffLabel(s.firstKickoff);
  const child = s.child;
  const count = child?.members.length ?? 0;

  return (
    <section className="panel relative mb-3 overflow-hidden p-4">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-primary/15 to-transparent" />
      <div className="relative">
        <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-primary"><Trophy className="h-4 w-4" /> Playoff League</p>

        {s.kind === "parent" && !child && (
          <>
            <p className="mt-1 font-display text-2xl uppercase leading-none">Keep the season going</p>
            <p className="mt-1.5 text-[13px] text-muted-foreground">A new draft from the 14 NFL playoff teams, then a head-to-head bracket from Wild Card weekend to the Super Bowl. Same league, same scoring.</p>
            <Button type="button" className="mt-3 h-12 w-full rounded-full text-[15px] font-bold" disabled={start.isPending} onClick={() => start.mutate()}>
              {start.isPending ? "Starting…" : "Start your Playoff League"}
            </Button>
            <p className="mt-2 text-center text-[11px] text-muted-foreground">Everyone in the league gets an alert to join. {kick ? `The draft must finish before ${kick}.` : "The draft must finish before Wild Card weekend."}</p>
          </>
        )}

        {child && (
          <>
            <p className="mt-1 font-display text-2xl uppercase leading-none">{child.name}</p>
            <p className="mt-1.5 text-[13px] text-muted-foreground">
              {child.draft === "live" || child.draft === "paused" ? "The playoff draft is running." : child.draft === "complete" ? "Drafted. The bracket starts Wild Card weekend." : `${count} of ${MAX_TEAMS} in. Needs ${MIN_TEAMS} to draft.`}
              {child.draft == null && (s.field.teams === 14 ? (s.field.locked ? " The playoff field is set." : " The playoff field isn't final yet.") : " The draft opens once the 14 playoff teams are set.")}
            </p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {child.members.map((m) => (
                <span key={m.userId} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary"><Check className="h-3 w-3" />{m.name}</span>
              ))}
              {s.waitingOn.map((n) => (
                <span key={n} className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground"><Users className="h-3 w-3" />{n}</span>
              ))}
            </div>
            {s.kind === "parent" && !child.joined && child.draft == null && (
              <Button type="button" className="mt-3 h-12 w-full rounded-full text-[15px] font-bold" disabled={join.isPending} onClick={() => join.mutate()}>{join.isPending ? "Joining…" : "I'm in"}</Button>
            )}
            {s.kind === "parent" && child.joined && (
              <Button type="button" variant="secondary" className="mt-3 h-11 w-full rounded-full font-bold" onClick={() => switchLeague(child.id)}>Go to the Playoff League</Button>
            )}
            {s.kind === "child" && child.draft == null && kick && <p className="mt-3 text-[12px] text-muted-foreground">Set a draft time below. It must finish before the first Wild Card kickoff, {kick}.</p>}
          </>
        )}

        {s.isAdmin && (
          <label className="mt-4 flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-dashed border-border p-3">
            <span>
              <span className="block text-[12px] font-bold">Site admin · Playoff Leagues for everyone</span>
              <span className="block text-[11px] text-muted-foreground">{s.enabled ? "On: members see this card." : "Off: only you can see this card (testing)."}</span>
            </span>
            <Switch checked={s.enabled} disabled={toggle.isPending} onCheckedChange={(on) => toggle.mutate(on)} aria-label="Playoff Leagues for everyone" />
          </label>
        )}
      </div>
    </section>
  );
}
