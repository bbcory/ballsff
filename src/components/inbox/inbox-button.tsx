import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Inbox } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { getSocialInbox } from "@/lib/social.functions";
import { LeagueInviteItem, useMyLeagueInvites } from "@/lib/league-invites";
import { SocialInbox } from "@/components/account/social-inbox";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

/** League invites, shown at the top of every inbox. */
export function LeagueInvitesSection() {
  const invites = useMyLeagueInvites();
  const list = invites.data ?? [];
  return (
    <section>
      <h2 className="flex items-center gap-2 border-b border-border pb-3 text-sm font-bold">
        League invites <span className="text-muted-foreground">{list.length}</span>
      </h2>
      {invites.isLoading ? (
        <p className="py-6 text-sm text-muted-foreground">Loading invites…</p>
      ) : list.length === 0 ? (
        <p className="py-6 text-sm text-muted-foreground">No league invites.</p>
      ) : (
        list.map((i) => <LeagueInviteItem key={i.id} invite={i} />)
      )}
    </section>
  );
}

export function useInboxCount() {
  const { user } = useAuth();
  const invites = useMyLeagueInvites();
  const social = useQuery({
    queryKey: ["social-inbox", user?.id],
    queryFn: () => getSocialInbox(),
    enabled: Boolean(user),
    refetchInterval: 30000,
  });
  return (
    (invites.data?.length ?? 0) +
    (social.data?.requests.length ?? 0) +
    (social.data?.events.filter((e) => e.kind === "follow" && !e.read_at).length ?? 0)
  );
}

/** Header tray: invites, message requests and new connections from any screen. */
export function InboxButton({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const count = useInboxCount();
  return (
    <>
      <button type="button" aria-label={count ? `Inbox, ${count} new` : "Inbox"} onClick={() => setOpen(true)} className={`relative ${className}`}>
        <Inbox className="h-4 w-4" />
        {count > 0 && (
          <span className="absolute -right-1.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-background bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader className="text-left"><SheetTitle>Inbox</SheetTitle></SheetHeader>
          <div className="mt-4 space-y-5" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
            <LeagueInvitesSection />
            <SocialInbox />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
