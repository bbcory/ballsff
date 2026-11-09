import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Trophy, Users } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { joinLeague } from "@/lib/engine.functions";
import { PickTeamSheet } from "@/components/league/pick-team-sheet";
import { previewLeagueCode } from "@/lib/invites.functions";
import { Button } from "@/components/ui/button";
import { DynastyCrown } from "@/components/league/dynasty-badge";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/join")({
  validateSearch: (s: Record<string, unknown>) => ({ code: typeof s["code"] === "string" ? s["code"] : "" }),
  head: () => ({
    meta: [
      { title: "Join a league — BB Sports" },
      { name: "description", content: "You've been invited to a fantasy league on BB Sports." },
      { property: "og:title", content: "Join a league — BB Sports" },
      { property: "og:description", content: "You've been invited to a fantasy league on BB Sports." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: JoinPage,
});

function JoinPage() {
  const { code } = Route.useSearch();
  const { user } = useAuth();
  const preview = useServerFn(previewLeagueCode);
  const join = useServerFn(joinLeague);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { switchLeague } = useActiveLeague();
  const [busy, setBusy] = useState(false);
  const [picking, setPicking] = useState<{ leagueId: string; name: string } | null>(null);
  const q = useQuery({ queryKey: ["join-preview", code], queryFn: () => preview({ data: { code } }), enabled: Boolean(user && code.length >= 4) });

  if (!user) {
    return (
      <div className="panel mx-auto max-w-sm p-6 text-center">
        <p className="text-sm">Sign in to join this league.</p>
        <Button asChild className="mt-3"><Link to="/login">Sign in</Link></Button>
      </div>
    );
  }
  const d = q.data;
  async function go() {
    if (!d) return;
    setBusy(true);
    try {
      const res = await join({ data: { inviteCode: code } });
      await qc.refetchQueries({ queryKey: ["engine", "leagues"] });
      switchLeague(res.leagueId);
      toast.success(`You joined ${d.name}.`);
      setBusy(false);
      setPicking({ leagueId: res.leagueId, name: d.name });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't join that league.");
      setBusy(false);
    }
  }
  return (
    <div className="panel mx-auto mt-6 max-w-sm space-y-3 p-6 text-center">
      <PickTeamSheet
        open={Boolean(picking)}
        leagueId={picking?.leagueId ?? null}
        leagueName={picking?.name ?? "the league"}
        onDone={() => { setPicking(null); void navigate({ to: "/" }); }}
      />
      {q.isLoading ? (
        <LoadingLine className="text-sm text-muted-foreground">Loading invite…</LoadingLine>
      ) : !d ? (
        <p className="text-sm text-muted-foreground">That invite link isn't valid anymore. Ask for a new one.</p>
      ) : (
        <>
          <span className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${d.isDynasty ? "bg-dynasty/15 text-dynasty" : "bg-primary/15 text-primary"}`}><Trophy className="h-7 w-7" /></span>
          <h1 className="font-display text-2xl uppercase">{d.name}</h1>
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            {d.isDynasty && <DynastyCrown />}
            <span className="flex items-center gap-1"><Users className="h-3 w-3" />{d.openTeams} of {d.teamCount} teams open</span>
          </div>
          {d.alreadyMember ? (
            <Button className="h-11 w-full" onClick={() => { switchLeague(d.leagueId); void navigate({ to: "/" }); }}>You're in — open league</Button>
          ) : (
            <Button className="h-11 w-full" disabled={busy} onClick={() => void go()}>{busy ? "Joining…" : "Join league"}</Button>
          )}
        </>
      )}
    </div>
  );
}
