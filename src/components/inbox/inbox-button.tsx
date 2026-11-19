import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeftRight, Inbox, Settings2, Trophy } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { getSocialInbox } from "@/lib/social.functions";
import { myTradeActions } from "@/lib/engine.functions";
import { useActiveLeague } from "@/lib/active-league";
import { LeagueInviteItem, useMyLeagueInvites } from "@/lib/league-invites";
import { SocialInbox } from "@/components/account/social-inbox";
import { ActivitySection, useActivity } from "@/components/inbox/activity-section";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LoadingLine } from "@/components/loading";
import { setAppBadge } from "@/lib/app-badge";
import { supabase } from "@/integrations/supabase/client";

/** League invites, shown at the top of every inbox. */
export function LeagueInvitesSection() {
  const invites = useMyLeagueInvites();
  const list = invites.data ?? [];
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-surface">
      <h2 className="flex items-center gap-2 px-4 py-3 text-xs font-bold uppercase tracking-wider">
        <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-primary"><Trophy className="size-3.5" /></span>
        League invites
        {list.length > 0 && <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">{list.length}</span>}
      </h2>
      {invites.isLoading ? (
        <LoadingLine className="px-4 pb-4 text-sm text-muted-foreground">Loading…</LoadingLine>
      ) : list.length === 0 ? (
        <p className="px-4 pb-4 text-sm text-muted-foreground">No invites right now.</p>
      ) : (
        <div className="border-t border-border px-4">{list.map((i) => <LeagueInviteItem key={i.id} invite={i} />)}</div>
      )}
    </section>
  );
}

function useTradeActions() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["trade-actions", user?.id],
    queryFn: () => myTradeActions(),
    enabled: Boolean(user),
    refetchInterval: 180_000,
  });
}

/** Trade offers waiting on my answer, from any league. */
export function TradeActionsSection() {
  const q = useTradeActions();
  const { switchLeague, activeLeagueId } = useActiveLeague();
  const list = q.data?.items ?? [];
  if (!q.isLoading && list.length === 0) return null;
  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-surface">
      <h2 className="flex items-center gap-2 px-4 py-3 text-xs font-bold uppercase tracking-wider">
        <span className="grid size-7 place-items-center rounded-full bg-primary/15 text-primary"><ArrowLeftRight className="size-3.5" /></span>
        Trade offers
        {list.length > 0 && <span className="ml-auto rounded-full bg-primary px-2 py-0.5 text-[10px] text-primary-foreground">{list.length}</span>}
      </h2>
      <ul className="divide-y divide-border border-t border-border">
        {list.map((t) => (
          <li key={t.tradeId}>
            <Link
              to="/trades"
              search={{ tab: "deals" }}
              onClick={() => { if (t.leagueId !== activeLeagueId) switchLeague(t.leagueId); }}
              className="flex items-center gap-3 px-4 py-3"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{t.teamCount > 2 ? `${t.teamCount}-team deal` : "Offer"} from {t.fromName}</p>
                <p className="truncate text-xs text-muted-foreground">{t.leagueName} · needs your answer</p>
              </div>
              <span className="text-xs font-bold text-primary">Review ›</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function useInboxCount() {
  const trades = useTradeActions();
  const activity = useActivity();
  const { user } = useAuth();
  const invites = useMyLeagueInvites();
  const social = useQuery({
    queryKey: ["social-inbox", user?.id],
    queryFn: () => getSocialInbox(),
    enabled: Boolean(user),
    refetchInterval: 180_000,
  });
  return (
    (trades.data?.items.length ?? 0) +
    (activity.data?.filter((r) => !r.read_at).length ?? 0) +
    (invites.data?.length ?? 0) +
    (social.data?.requests.length ?? 0) +
    (social.data?.events.filter((e) => e.kind === "follow" && !e.read_at).length ?? 0)
  );
}

/** Header tray: invites, message requests and new connections from any screen. */
export function InboxButton({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const count = useInboxCount();
  useEffect(() => { setAppBadge(count); }, [count]);
  useInboxRealtime();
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
        <SheetContent side="right" className="w-full overflow-y-auto pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:max-w-md [&>button]:top-[max(1rem,env(safe-area-inset-top))]">
          <SheetHeader className="text-left">
            <SheetTitle className="flex items-center gap-2 text-2xl">
              <Inbox className="size-5 text-primary" /> Inbox
            </SheetTitle>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">{count ? `${count} new` : "You're all caught up"}</p>
              <Link to="/settings/notifications" onClick={() => setOpen(false)} className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 text-[12px] font-semibold">
                <Settings2 className="h-3.5 w-3.5" /> Notification settings
              </Link>
            </div>
          </SheetHeader>
          <div className="mt-5 space-y-3" onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false); }}>
            <TradeActionsSection />
            <LeagueInvitesSection />
            <SocialInbox />
            <ActivitySection />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

/**
 * One realtime listener for the badges: any new Activity row (trade offer,
 * DM, mention, league notice) refreshes the counts right away, so the slow
 * 3-minute polls are only a safety net.
 */
function useInboxRealtime() {
  const { user } = useAuth();
  const qc = useQueryClient();
  useEffect(() => {
    if (!user) return;
    const channel = supabase
      .channel(`inbox-${user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "user_notifications", filter: `user_id=eq.${user.id}` }, () => {
        void qc.invalidateQueries({ queryKey: ["user-activity", user.id] });
        void qc.invalidateQueries({ queryKey: ["trade-actions", user.id] });
        void qc.invalidateQueries({ queryKey: ["social-inbox", user.id] });
      })
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [user, qc]);
}
