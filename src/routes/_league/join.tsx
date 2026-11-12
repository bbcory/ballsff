import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { Trophy, Users } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { joinLeague } from "@/lib/engine.functions";
import { PickTeamSheet } from "@/components/league/pick-team-sheet";
import { previewLeagueCode } from "@/lib/invites.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
  const cleanCode = code.trim().toUpperCase();
  const q = useQuery({ queryKey: ["join-preview", cleanCode], queryFn: () => preview({ data: { code: cleanCode } }), enabled: Boolean(user && cleanCode.length >= 4) });
  const [typed, setTyped] = useState("");

  // Already in this league (e.g. tapped the link again): go straight to it.
  const memberOf = q.data?.alreadyMember ? q.data.leagueId : null;
  useEffect(() => {
    if (!memberOf || picking || busy) return;
    switchLeague(memberOf);
    void navigate({ to: "/", replace: true });
  }, [memberOf]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!user) {
    return (
      <div className="panel mx-auto max-w-sm p-6 text-center">
        <p className="text-sm">Sign in to join this league.</p>
        <Button asChild className="mt-3"><Link to="/login" onClick={() => { try { sessionStorage.setItem("bb-after-login", `/join?code=${encodeURIComponent(cleanCode)}`); } catch { /* private mode */ } }}>Sign in</Link></Button>
      </div>
    );
  }
  const d = q.data;
  async function go() {
    if (!d) return;
    setBusy(true);
    try {
      const res = await join({ data: { inviteCode: cleanCode } });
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
      {cleanCode.length < 4 ? (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const c = typed.trim().toUpperCase();
            if (c.length >= 4) void navigate({ to: "/join", search: { code: c } });
          }}
        >
          <h1 className="font-display text-2xl uppercase">Join a league</h1>
          <p className="text-sm text-muted-foreground">Enter the invite code your commissioner sent you.</p>
          <Input
            value={typed}
            onChange={(e) => setTyped(e.target.value.replace(/[^a-z0-9-]/gi, "").slice(0, 16))}
            placeholder="Invite code"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            className="h-11 text-center font-mono text-lg uppercase tracking-widest"
            aria-label="Invite code"
          />
          <Button type="submit" className="h-11 w-full" disabled={typed.trim().length < 4}>Find league</Button>
        </form>
      ) : q.isLoading || memberOf ? (
        <LoadingLine className="text-sm text-muted-foreground">Loading invite…</LoadingLine>
      ) : !d ? (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">No league uses the code <span className="font-mono font-semibold text-foreground">{cleanCode}</span>. It may have been changed. Ask for a new link.</p>
          <Button variant="outline" className="w-full" onClick={() => void navigate({ to: "/join", search: { code: "" } })}>Enter a different code</Button>
        </div>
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
