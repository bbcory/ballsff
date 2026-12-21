import { lazy, Suspense, useState, type ReactNode } from "react";
import { rememberHere } from "@/lib/growth";
import { BackButton } from "@/components/spot-link";
import { BallerTopButton } from "@/components/baller/ask-button";
import { useBallerOn } from "@/components/baller/use-baller-on";
import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowLeft, Bot, ChevronRight, Hammer, House, Layers, MessageCircle, Radio, Settings2, Shield, User as UserIcon, Users } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { canWatchHq } from "@/lib/agent-hq.functions";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

import { rebuildPublicQuery } from "@/lib/rebuild-flag";
import { useAuth } from "@/lib/auth";
import { UserAvatar } from "@/components/league/identity";
import { WorldToggle } from "@/components/live/world-toggle";
import { ChatTabBadge } from "@/components/chat/chat-tab-badge";
import { OnlinePill } from "@/components/league/online-pill";
import { FollowPopups, useNewFollowers } from "@/lib/new-followers";
import { InboxButton } from "@/components/inbox/inbox-button";
import { LeagueInvitePopup } from "@/lib/league-invites";
import { CreatorEntry, useCreatorAllowed } from "@/components/creator/creator-entry";
import { PointsPill } from "@/components/points-pill";
import { useInboxCount } from "@/components/inbox/inbox-button";
import { useRailShown } from "@/components/desktop-rail";

const HqSharingSheet = lazy(() => import("@/components/admin/hq-sharing-sheet"));
const AdminQuickMenu = lazy(() => import("@/components/admin/admin-shell").then((m) => ({ default: m.AdminQuickMenu })));

/**
 * The one header shared by every section: top row = back, optional picker
 * (or brand), chat, settings, you; second row = even section tabs.
 * title/subtitle are accepted for callers but intentionally not shown.
 */
export function AppTopBar({
  middle,
  title,
  subtitle,
  onBack,
  backTo,
  settingsTo,
  sections = true,
}: {
  middle?: ReactNode;
  title?: string;
  subtitle?: string | undefined;
  onBack?: (() => void) | undefined;
  backTo?: string | undefined;
  settingsTo: string;
  /** false = no section row under the bar (a game in play: the whole screen belongs to it). */
  sections?: boolean;
}) {
  void title; void subtitle;
  const { user, profile } = useAuth();
  const [creatorWelcomeOpen, setCreatorWelcomeOpen] = useState(false);
  const path = useRouterState({ select: (r) => r.location.pathname });
  const home = sectionHome(path);
  // On a computer the left rail carries the sections, so the tab row and brand step aside.
  const rail = useRailShown();
  const newFollowers = useNewFollowers();
  const unseen = path === "/profile" ? 0 : (newFollowers.data?.length ?? 0);
  // The Big Baller orb is one more button in the bar. On a phone that pushed your picture off
  // the right edge, so when he's showing, the row tightens: slightly smaller buttons and gaps,
  // no streak in the points chip, and the online count steps aside on the narrowest phones.
  const tight = useBallerOn();
  const icon =
    `flex ${tight ? "h-8 w-8 sm:h-9 sm:w-9" : "h-9 w-9"} shrink-0 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground`;

  return (
    <header data-app-bar className="shrink-0 border-b border-border bg-background/95 pt-[var(--safe-top)] backdrop-blur-md">
      <div className={`mx-auto flex h-12 max-w-6xl items-center ${tight ? "gap-1.5 sm:gap-2" : "gap-2"} px-3`}>
        {(onBack || backTo) &&
          (onBack ? (
            <button type="button" onClick={onBack} aria-label="Back" className={icon}>
              <ArrowLeft className="h-4 w-4" />
            </button>
          ) : (
            <BackButton fallback={backTo ?? "/start"} className={icon} />
          ))}
        {home && home !== path.replace(/\/$/, "") && (
          <Link to={home} aria-label="Section home" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground/80 active:bg-surface-2">
            <House className="h-3.5 w-3.5" />
          </Link>
        )}
        {/* Never squeezed to nothing: the right-hand buttons give way first. */}
        <div className="min-w-[4.5rem] flex-1 overflow-hidden">
          {middle ?? <Link to="/start" aria-label="Home" className={`block truncate ${rail ? "desk:invisible" : ""} font-display ${tight ? "text-base sm:text-lg" : "text-lg"} uppercase leading-none tracking-tight`}>BB <span className="text-primary">Sports</span></Link>}
        </div>
        {user ? (
          <div className={`flex shrink-0 items-center ${tight ? "gap-1 sm:gap-1.5" : "gap-1.5"}`}>
            {/* Who has the app open right now (green dot + count). */}
            {tight ? <span className="flex shrink-0 max-[389px]:hidden"><OnlinePill /></span> : <OnlinePill />}
            {/* BB Points live in the bar wherever there's room (no picker in the middle). */}
            {!middle && <PointsPill compact={tight} />}
            <BallerTopButton className="h-8 w-8 sm:h-9 sm:w-9" />
            <InboxButton className={icon} />
            <Link to="/chat" aria-label="People and messages" className={`relative ${icon}`} activeProps={{ className: "border-primary/50 text-primary" }}>
              <MessageCircle className="h-4 w-4" />
              <ChatTabBadge />
            </Link>
            {/* On phones Settings moves into the profile menu to make room for the activity count. */}
            <Link to={settingsTo} aria-label="Settings" className={`${icon} max-sm:hidden`} activeProps={{ className: "border-primary/50 text-primary" }}>
              <Settings2 className="h-4 w-4" />
            </Link>
            <CreatorEntry key={user.id} className={icon} onWelcomeChange={setCreatorWelcomeOpen} showButton={false} />
            <ProfileMenu
              unseen={unseen}
              settingsTo={settingsTo}
              avatar={
                <span className={`${icon} overflow-hidden`}>
                  {profile ? <UserAvatar name={profile.display_name || profile.username || "You"} path={profile.avatar_path} size={30} /> : <UserIcon className="h-4 w-4" />}
                </span>
              }
            />
            {!creatorWelcomeOpen && <FollowPopups />}
            {!creatorWelcomeOpen && <LeagueInvitePopup />}
          </div>
        ) : (
          <Link to="/login" onClick={rememberHere} className="flex h-9 shrink-0 items-center rounded-full bg-primary px-4 text-xs font-semibold text-primary-foreground">Sign in</Link>
        )}
      </div>
      {sections && (
        <div className={`mx-auto max-w-6xl px-2 pb-1.5 ${rail ? "desk:hidden" : ""}`}>
          <WorldToggle />
        </div>
      )}
    </header>
  );
}

const ROOTS = ["/lab", "/live", "/status", "/stubs", "/predict", "/cards", "/games"];
/** Start screen of the section the user is in; fantasy pages fall back to "/". */
export function sectionHome(path: string): string | null {
  const root = ROOTS.find((r) => path === r || path.startsWith(r + "/"));
  if (root) return root;
  if (path === "/rebuild" || path.startsWith("/rebuild/")) return "/games";
  if (["/start", "/login", "/unlock", "/privacy", "/terms", "/support", "/shop"].some((r) => path.startsWith(r))) return null;
  return "/";
}

/**
 * Your picture opens one menu: profile, Locker, and (for those who have them)
 * Creator Center and Site admin. Keeps the top bar short enough on a phone that
 * nothing on the left gets covered, while those tools stay one tap away.
 */
function ProfileMenu({ avatar, unseen, settingsTo }: { avatar: ReactNode; unseen: number; settingsTo: string }) {
  const { isSiteAdmin, isBeta } = useAuth();
  // Once Rebuild is open to everyone it is the headline game in Games, not a hidden menu row.
  // Only the beta testers' menu depends on it, so nobody else asks.
  const rebuildPublic = useQuery({ ...rebuildPublicQuery, enabled: isBeta }).data ?? false;
  const inbox = useInboxCount();
  const creator = useCreatorAllowed();
  const [open, setOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminSeen, setAdminSeen] = useState(false);
  if (adminOpen && !adminSeen) setAdminSeen(true);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareSeen, setShareSeen] = useState(false);
  if (shareOpen && !shareSeen) setShareSeen(true);
  // Shared Agent HQ (Dec 15, 2026): asked only once the menu opens, never at start-up.
  const hq = useQuery({ queryKey: ["hq", "can-watch"], queryFn: () => canWatchHq(), enabled: open && !isSiteAdmin, staleTime: 10 * 60_000, retry: false });
  const hqWatch = Boolean(hq.data?.watch);
  const extra = creator || isSiteAdmin || isBeta;
  const row = "flex h-12 w-full items-center gap-3 rounded-xl border border-border bg-surface-2 px-3 text-left text-sm font-semibold active:bg-surface-1";
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={unseen ? `Your profile and tools, ${unseen} new followers` : "Your profile and tools"}
        className="relative"
      >
        {avatar}
        {unseen > 0 ? (
          <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-background bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground">
            {unseen > 9 ? "9+" : unseen}
          </span>
        ) : inbox > 0 ? (
          <span aria-hidden className="bb-avatar-dot absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-primary" />
        ) : extra ? (
          <span aria-hidden className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-lab" />
        ) : null}
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(var(--safe-bottom,0px)+1rem)]">
          <SheetHeader><SheetTitle>You</SheetTitle></SheetHeader>
          <div className="mt-3 space-y-2">
            {creator && (
              <Link to="/admin/creator" onClick={() => setOpen(false)} className={`${row} border-lab/40 text-lab`}>
                <Radio className="h-4 w-4" /><span className="flex-1">Creator Center</span><ChevronRight className="h-4 w-4 opacity-60" />
              </Link>
            )}
            {isBeta && !rebuildPublic && (
              <Link to="/rebuild" onClick={() => setOpen(false)} className={row}>
                <Hammer className="h-4 w-4 text-primary" /><span className="flex-1">Rebuild <span className="text-xs font-normal text-muted-foreground">· {isSiteAdmin ? "testing" : "beta"}</span></span><ChevronRight className="h-4 w-4 opacity-60" />
              </Link>
            )}
            {isSiteAdmin && (
              <button type="button" onClick={() => { setOpen(false); setAdminOpen(true); }} className={row}>
                <Shield className="h-4 w-4 text-primary" /><span className="flex-1">Site admin</span><ChevronRight className="h-4 w-4 opacity-60" />
              </button>
            )}
            {(isSiteAdmin || hqWatch) && (
              <div className="flex gap-2">
                <Link to="/admin/hq" onClick={() => setOpen(false)} className={`${row} flex-1`}>
                  <Bot className="h-4 w-4 text-primary" /><span className="flex-1">Agent HQ{isSiteAdmin ? "" : " · watching"}</span><ChevronRight className="h-4 w-4 opacity-60" />
                </Link>
                {isSiteAdmin && (
                  <button type="button" aria-label="Who can watch Agent HQ" onClick={() => { setOpen(false); setShareOpen(true); }}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-2 active:bg-surface-1">
                    <Users className="h-4 w-4 text-primary" />
                  </button>
                )}
              </div>
            )}
            <Link to="/profile" onClick={() => setOpen(false)} className={row}>
              <UserIcon className="h-4 w-4 text-primary" /><span className="flex-1">Your profile{unseen > 0 ? ` · ${unseen} new follower${unseen === 1 ? "" : "s"}` : ""}</span><ChevronRight className="h-4 w-4 opacity-60" />
            </Link>
            <Link to="/cards" search={{ view: "locker", u: undefined }} onClick={() => setOpen(false)} className={row}>
              <Layers className="h-4 w-4 text-primary" /><span className="flex-1">My cards</span><ChevronRight className="h-4 w-4 opacity-60" />
            </Link>
            <Link to={settingsTo} onClick={() => setOpen(false)} className={row}>
              <Settings2 className="h-4 w-4 text-primary" /><span className="flex-1">Settings</span><ChevronRight className="h-4 w-4 opacity-60" />
            </Link>
          </div>
        </SheetContent>
      </Sheet>
      {shareSeen && (
        <Suspense fallback={null}>
          <HqSharingSheet open={shareOpen} onOpenChange={setShareOpen} />
        </Suspense>
      )}
      {/* Site-admin menu: its code (and the admin search list) loads the first time it is opened. */}
      {adminSeen && (
        <Suspense fallback={null}>
          <AdminQuickMenu className="" open={adminOpen} onOpenChange={setAdminOpen} hideTrigger />
        </Suspense>
      )}
    </>
  );
}
