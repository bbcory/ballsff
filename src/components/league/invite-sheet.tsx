import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Search, Share2, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { searchPeople, useFriends, type Person } from "@/lib/friends";
import { getLeagueInviteState, sendLeagueInvite } from "@/lib/invites.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { UserAvatar } from "@/components/league/identity";
import { inviteLink } from "@/lib/app-links";

/** "Invite" button + sheet: invite friends or anyone by name, or share the join link. */
export function InviteMembersButton({
  leagueId, leagueName, inviteCode, className = "", label = "Invite",
}: { leagueId: string; leagueName: string; inviteCode?: string | undefined; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" className={className} onClick={() => setOpen(true)}>
        <UserPlus />{label}
      </Button>
      {open && <InviteSheet open={open} onOpenChange={setOpen} leagueId={leagueId} leagueName={leagueName} inviteCode={inviteCode} />}
    </>
  );
}

export function InviteSheet({ open, onOpenChange, leagueId, leagueName, inviteCode }: {
  open: boolean; onOpenChange: (o: boolean) => void; leagueId: string; leagueName: string; inviteCode?: string | undefined;
}) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const send = useServerFn(sendLeagueInvite);
  const loadState = useServerFn(getLeagueInviteState);
  const friends = useFriends(user?.id ?? null);
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const stateKey = ["league-invite-state", leagueId];
  const state = useQuery({ queryKey: stateKey, queryFn: () => loadState({ data: { leagueId } }) });
  const search = useQuery({
    queryKey: ["people-search", "invite", term],
    queryFn: () => searchPeople(term, user?.id ?? ""),
    enabled: term.trim().length >= 2 && Boolean(user),
  });
  // Always the public bbsports.app address (never the preview/wrapper address), so it opens the app when installed.
  const link = inviteCode ? inviteLink(inviteCode) : "";
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    if (!link) return;
    let alive = true;
    void import("qrcode").then((Q) => Q.toDataURL(link, { margin: 1, width: 360 })).then((url) => { if (alive) setQr(url); }).catch(() => null);
    return () => { alive = false; };
  }, [link]);
  const people: Person[] = term.trim().length >= 2 ? (search.data ?? []) : (friends.data?.friends ?? []);
  const members = new Set(state.data?.memberIds ?? []);
  const invited = new Set(state.data?.invitedIds ?? []);

  async function invite(p: Person) {
    setBusy(p.userId);
    try {
      await send({ data: { leagueId, userId: p.userId } });
      await qc.invalidateQueries({ queryKey: stateKey });
      toast.success(`Invite sent to ${p.name}.`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send that invite.");
    } finally {
      setBusy(null);
    }
  }
  async function share() {
    const text = `Join my league "${leagueName}" on BB Sports`;
    if (navigator.share) {
      try { await navigator.share({ title: leagueName, text, url: link }); return; } catch { /* cancelled */ }
    }
    void navigator.clipboard?.writeText(link);
    toast.success("Join link copied.");
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[88dvh] overflow-y-auto pb-10">
        <SheetHeader className="text-left">
          <SheetTitle>Invite to {leagueName}</SheetTitle>
          <SheetDescription>They'll get a pop-up to join the next time they open the app.</SheetDescription>
        </SheetHeader>
        {inviteCode && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-border bg-surface-2 p-2.5">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase text-muted-foreground">Invite code</p>
              <p className="num font-semibold tracking-widest">{inviteCode}</p>
            </div>
            <Button size="sm" variant="outline" onClick={() => { void navigator.clipboard?.writeText(link); toast.success("Join link copied."); }}><Copy />Link</Button>
            <Button size="sm" onClick={() => void share()}><Share2 />Share</Button>
          </div>
        )}
        {qr && (
          <div className="mt-3 flex items-center gap-3 rounded-lg border border-border bg-surface-2 p-2.5">
            {/* QR codes need black on white to scan, whatever the theme. */}
            <img decoding="async" src={qr} alt="QR code for the join link" className="h-24 w-24 rounded bg-white p-1" />
            <p className="text-[12px] text-muted-foreground">Together in person? They can scan this with their phone camera to join.</p>
          </div>
        )}
        <div className="relative mt-4">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by name or @username" className="pl-9" />
        </div>
        <p className="mt-3 text-[10px] font-bold uppercase text-muted-foreground">{term.trim().length >= 2 ? "Results" : "Your friends"}</p>
        <div className="divide-y divide-border">
          {people.map((p) => {
            const inLeague = members.has(p.userId);
            const pending = invited.has(p.userId);
            return (
              <div key={p.userId} className="flex items-center gap-3 py-2.5">
                <UserAvatar name={p.name} path={p.avatarPath} size={34} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{p.name}</p>
                  {p.username && <p className="truncate text-xs text-muted-foreground">@{p.username}</p>}
                </div>
                {inLeague ? (
                  <span className="text-xs text-muted-foreground">In league</span>
                ) : pending ? (
                  <span className="flex items-center gap-1 text-xs text-success"><Check className="h-3.5 w-3.5" />Invited</span>
                ) : (
                  <Button size="sm" disabled={busy !== null} onClick={() => void invite(p)}>Invite</Button>
                )}
              </div>
            );
          })}
          {people.length === 0 && (
            <p className="py-6 text-center text-sm text-muted-foreground">
              {term.trim().length >= 2 ? (search.isLoading ? "Searching…" : "Nobody found.") : "No friends yet — search anyone by name, or share the link."}
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Right after creating a league, open the invite sheet once (the Leagues page
 * leaves a note in sessionStorage). Mounted in the league layout.
 */
export function NewLeagueInvitePrompt({ leagueId, leagueName, inviteCode }: { leagueId: string | null; leagueName: string; inviteCode?: string | undefined }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!leagueId) return;
    try {
      if (sessionStorage.getItem("bb-invite-prompt") === leagueId) {
        sessionStorage.removeItem("bb-invite-prompt");
        const t = setTimeout(() => setOpen(true), 600);
        return () => clearTimeout(t);
      }
    } catch { /* private mode */ }
    return undefined;
  }, [leagueId]);
  if (!open || !leagueId) return null;
  return <InviteSheet open={open} onOpenChange={setOpen} leagueId={leagueId} leagueName={leagueName} inviteCode={inviteCode} />;
}
