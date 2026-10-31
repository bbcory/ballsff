/**
 * Client side of league invites: the shared query, the accept/decline action,
 * the invite card used in the inbox, and the pop-up shown when the app opens.
 */
import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Trophy, Users, X } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { getMyLeagueInvites, respondLeagueInvite, type LeagueInviteCard } from "@/lib/invites.functions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UserAvatar } from "@/components/league/identity";
import { DynastyCrown } from "@/components/league/dynasty-badge";

export const leagueInvitesKey = (userId: string | null | undefined) => ["league-invites", userId ?? null] as const;

export function useMyLeagueInvites() {
  const { user } = useAuth();
  return useQuery({
    queryKey: leagueInvitesKey(user?.id),
    queryFn: () => getMyLeagueInvites(),
    enabled: Boolean(user),
    refetchInterval: 30_000,
    staleTime: 10_000,
  });
}

export function useAnswerInvite() {
  const respond = useServerFn(respondLeagueInvite);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { switchLeague } = useActiveLeague();
  const [busy, setBusy] = useState<string | null>(null);
  async function answer(invite: LeagueInviteCard, accept: boolean) {
    setBusy(invite.id);
    try {
      const res = await respond({ data: { id: invite.id, accept } });
      await qc.invalidateQueries({ queryKey: ["league-invites"] });
      if (accept && res.leagueId) {
        await qc.refetchQueries({ queryKey: ["engine", "leagues"] });
        switchLeague(res.leagueId);
        toast.success(`You joined ${invite.leagueName}. Pick an open team.`);
        void navigate({ to: "/leagues", search: { sport: invite.sport } as never });
      } else if (!accept) toast("Invite declined.");
      return true;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't answer that invite.");
      return false;
    } finally {
      setBusy(null);
    }
  }
  return { answer, busy };
}

const SPORT_LABEL: Record<string, string> = { nfl: "Football", nba: "Basketball", nhl: "Hockey", mlb: "Baseball", ncaaf: "College football" };

function LeagueFacts({ invite }: { invite: LeagueInviteCard }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
      <span className="rounded bg-surface-2 px-1.5 py-0.5 font-semibold uppercase">{SPORT_LABEL[invite.sport] ?? invite.sport.toUpperCase()}</span>
      {invite.isDynasty && <DynastyCrown />}
      <span className="flex items-center gap-1"><Users className="h-3 w-3" />{invite.openTeams > 0 ? `${invite.openTeams} of ${invite.teamCount} teams open` : "No open teams yet"}</span>
    </div>
  );
}

/** One invite row for the inbox. */
export function LeagueInviteItem({ invite }: { invite: LeagueInviteCard }) {
  const { answer, busy } = useAnswerInvite();
  return (
    <article className="space-y-2.5 border-b border-border py-3">
      <div className="flex items-center gap-3">
        <UserAvatar name={invite.inviterName} path={invite.inviterAvatar} size={36} />
        <div className="min-w-0 flex-1">
          <p className="text-sm"><span className="font-semibold">{invite.inviterName}</span> invited you to</p>
          <p className="truncate font-display text-base uppercase leading-tight">{invite.leagueName}</p>
        </div>
      </div>
      <LeagueFacts invite={invite} />
      <div className="flex gap-2">
        <Button size="sm" disabled={busy !== null} onClick={() => void answer(invite, true)}><Check />Join</Button>
        <Button size="sm" variant="outline" disabled={busy !== null} onClick={() => void answer(invite, false)}><X />Decline</Button>
      </div>
    </article>
  );
}

const SEEN_KEY = "bb-invite-popups";

/** Mounted once in the header: pops the newest unseen invite when the app opens. */
export function LeagueInvitePopup() {
  const { data } = useMyLeagueInvites();
  const { answer, busy } = useAnswerInvite();
  const [current, setCurrent] = useState<LeagueInviteCard | null>(null);
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!data?.length || current) return;
    if (!seen.current) {
      try { seen.current = new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[]); } catch { seen.current = new Set(); }
    }
    const next = data.find((i) => !seen.current!.has(i.id));
    if (next) setCurrent(next);
  }, [data, current]);
  function close() {
    if (current && seen.current) {
      seen.current.add(current.id);
      localStorage.setItem(SEEN_KEY, JSON.stringify(Array.from(seen.current).slice(-100)));
    }
    setCurrent(null);
  }
  if (!current) return null;
  return (
    <Dialog open onOpenChange={(o) => { if (!o) close(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader className="items-center text-center">
          <span className={`mb-1 flex h-14 w-14 items-center justify-center rounded-2xl ${current.isDynasty ? "bg-dynasty/15 text-dynasty" : "bg-primary/15 text-primary"}`}>
            <Trophy className="h-7 w-7" />
          </span>
          <DialogTitle className="font-display text-2xl uppercase leading-tight">{current.leagueName}</DialogTitle>
          <DialogDescription>{current.inviterName} invited you to join their league.</DialogDescription>
        </DialogHeader>
        <div className="flex justify-center"><LeagueFacts invite={current} /></div>
        <div className="mt-2 grid gap-2">
          <Button className="h-11" disabled={busy !== null} onClick={async () => { if (await answer(current, true)) close(); }}>Join league</Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={close}>Maybe later</Button>
            <Button variant="ghost" disabled={busy !== null} onClick={async () => { if (await answer(current, false)) close(); }}>Decline</Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
