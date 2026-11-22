import { NewLeagueInvitePrompt } from "@/components/league/invite-sheet";
import { useSpotJump } from "@/components/spot-link";
import { BrandSplash } from "@/components/brand-splash";
import { PreDraftTeam } from "@/components/league/my-team/pre-draft-team";
import { useRef, useEffect, useState, type ReactNode } from "react";
import {
  createFileRoute,
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import {
  Sigma,
  LayoutDashboard,
  Users,
  TrendingUp,
  ArrowLeftRight,
  Bell,
  Crown,
  Sprout,
  Ticket,
  Calculator,
  BookOpen,
  ListOrdered,
  ScrollText,
  Shield,
  Medal,
  Trophy,

  Star,
  Swords,
  Radio,
  Menu,
  Search,
  CalendarDays,
  Plus,
  ShieldCheck,
  Settings2,
  UserSquare2,
  Repeat,
  LogOut,
  ChevronDown,
} from "lucide-react";

import { leagueDataQuery } from "@/lib/league-queries";
import { useAuth } from "@/lib/auth";

import { useCommish } from "@/lib/commish";
import { useFormulasPublished } from "@/lib/site-settings";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { AppTopBar } from "@/components/app-top-bar";
import { PlayerSheetProvider } from "@/lib/player-sheet";
import { useActiveLeague } from "@/lib/active-league";
import { SportTabs } from "@/components/league/sport-tabs";
import { AppError } from "@/components/app-error";
import { launchNeedsChooser, markLaunchAsked } from "@/lib/entry-preference";
import { OPEN_MENU_EVENT } from "@/components/league/walkthrough";
import { UsernameGate } from "@/components/league/username-gate";
import { BadgeReveal } from "@/components/badges/badge-bits";
import { DynastyGuideAuto } from "@/components/league/dynasty-guide";
import { KnockoutGuideAuto } from "@/components/league/knockout-guide";
import { Axe, Skull, Telescope, Tv } from "lucide-react";
import { DraftRevealAuto } from "@/components/draft/order-reveal";
import { DraftTimePopup } from "@/components/draft/draft-time-popup";
import { PublicWelcome } from "@/components/public-welcome";
import { safeReturnPath } from "@/lib/growth";
import { PageTransition } from "@/components/page-transition";
import { PullToRefresh } from "@/components/pull-to-refresh";

export const Route = createFileRoute("/_league")({
  // Never block paint on league data: warm it in the background instead.
  loader: ({ context }) => {
    const id = typeof window === "undefined" ? null : window.localStorage.getItem("bb-active-league");
    if (id) void context.queryClient.prefetchQuery(leagueDataQuery(id));
  },
  component: LeagueLayout,
  errorComponent: ({ error, reset }) => (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <AppError error={error} reset={reset} boundary="league_layout" />
    </div>
  ),
});

type NavLink = { to: string; label: string; icon: typeof Users; hint?: string; search?: Record<string, string> };
type NavSection = { label: string; items: NavLink[]; collapsed?: boolean };

const SECTIONS: NavSection[] = [
  {
    label: "Teams & ranks",
    items: [
      { to: "/rosters", label: "League Rosters", icon: Users, hint: "Every team's players" },
      { to: "/rankings", label: "Power Ranks", icon: TrendingUp, hint: "Weekly power rankings" },
      { to: "/position-ranks", label: "Pos Ranks", icon: ListOrdered, hint: "Best group by position" },
    ],
  },
  {
    label: "Trades",
    items: [
      { to: "/trades", label: "Trades", icon: ArrowLeftRight, hint: "Propose and review" },
      { to: "/trade-calc", label: "Trade Calc", icon: Calculator, hint: "Is it fair?" },
      { to: "/watchlist", label: "Watchlist", icon: Star, hint: "Tracked players and the trade block" },
    ],
  },
  {
    label: "Draft",
    items: [
      { to: "/draft", label: "League Draft", icon: Radio, hint: "Your league's live draft room" },
      { to: "/draft-recap", label: "Draft Recap", icon: Medal, hint: "Your class, plus grades for every team" },

      { to: "/draft-order", label: "Draft Setup", icon: ListOrdered, hint: "Order and snake board" },
      { to: "/dynasty", label: "Dynasty HQ", icon: Crown, hint: "Rookie picks, team windows, offseason" },
      { to: "/dynasty-rankings", label: "Dynasty Ranks", icon: TrendingUp, hint: "Long-term value, football and basketball" },
      { to: "/mock-draft", label: "Solo Mock", icon: Swords, hint: "Draft against the AI" },
      { to: "/dynasty-mock", label: "Dynasty Mock", icon: Crown, hint: "Startup mock off the live dynasty rankings" },
      { to: "/live-draft", label: "Live Mock", icon: Radio, hint: "Mock with the group" },
    ],
  },
  {
    label: "Season",
    items: [
      { to: "/standings", label: "Standings", icon: ListOrdered, hint: "Records, streaks and the playoff line" },
      { to: "/schedule", label: "Schedule", icon: CalendarDays, hint: "Every week, every opponent" },
      { to: "/playoffs", label: "Playoffs", icon: Trophy, hint: "Seeds and the bracket" },
      { to: "/superlatives", label: "Superlatives", icon: Medal, hint: "Season awards: best draft, luckiest team and more" },
      { to: "/war-room", label: "War Room", icon: Radio, hint: "Live plays from your matchup's starters" },
      { to: "/rivalries", label: "Rivalries", icon: Swords, hint: "Head-to-head records and streaks" },
      { to: "/punishment", label: "Last Place", icon: Skull, hint: "The punishment, who's in danger and the Hall of Shame" },
    ],
  },

  {
    label: "League",
    items: [
      { to: "/waivers", label: "Waivers", icon: Repeat, hint: "Claims and players on waivers" },
      { to: "/history", label: "History", icon: BookOpen, hint: "Past champions" },
      { to: "/rules", label: "Rules", icon: ScrollText, hint: "The rulebook" },
      { to: "/leagues", label: "Leagues", icon: Plus, hint: "Create or join a league" },
      { to: "/league-settings", label: "Settings", icon: Settings2, hint: "Roster, scoring, draft, waivers, trades" },
      { to: "/settings/notifications", label: "Notifications", icon: Bell, hint: "Which alerts and pushes you get, quiet hours" },
      { to: "/safety", label: "Safety & Privacy", icon: ShieldCheck, hint: "Blocking, reports and visibility" },
    ],
  },
];

const TABS = [
  { to: "/", label: "Home", icon: LayoutDashboard, exact: true },
  { to: "/scores", label: "Scores", icon: Swords, exact: false },
  { to: "/roster", label: "My Team", icon: UserSquare2, exact: false },
  { to: "/trades", label: "Trades", icon: ArrowLeftRight, exact: false },
  { to: "/players", label: "Players", icon: Search, exact: false },
];

function Splash() {
  return <BrandSplash />;
}

/**
 * Sends brand-new users (no league memberships yet) to the create/join hub and,
 * until they get there, keeps league-only screens from mounting at all — those
 * screens fetch league data that throws "Join or create a league first."
 */
function LeagueGate({ children }: { children: ReactNode }) {
  const { leagues, loading } = useActiveLeague();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const needsLeague = !loading && leagues.length === 0;
  // Screens that work without a league: a mock draft, chat with friends, your day, badges and settings.
  const allowed =
    pathname === "/leagues" || pathname === "/join" || pathname === "/profile" || pathname.startsWith("/live") ||
    pathname === "/mock-draft" || pathname === "/dynasty-mock" || pathname === "/mock-room" || pathname === "/chat" || (pathname.startsWith("/chat/") && !pathname.startsWith("/chat/league/")) ||
    pathname === "/friends" || pathname === "/today" || pathname === "/badges" || pathname.startsWith("/settings") || pathname.startsWith("/people/");

  useEffect(() => {
    if (needsLeague && !allowed) void navigate({ to: "/leagues", replace: true });
  }, [needsLeague, allowed, navigate]);

  if (needsLeague && !allowed) return <Splash />;
  return <>{children}</>;
}


/**
 * Before the draft there are no lineups or scores yet: Scores and My Team
 * point at the draft instead of showing empty screens.
 */
function PreDraftGate({ children }: { children: ReactNode }) {
  const { activeLeague } = useActiveLeague();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const preDraft = activeLeague?.status === "setup" || activeLeague?.status === "drafting";
  if (!preDraft || (pathname !== "/scores" && pathname !== "/roster")) return <>{children}</>;
  // My Team gets its own pre-draft screen: team card with name/logo editing, your picks and your queue.
  if (pathname === "/roster") return <PreDraftTeam />;
  return (
    <div className="mx-auto max-w-sm px-2 py-10 text-center">
      <p className="font-display text-2xl uppercase">{activeLeague?.status === "drafting" ? "The draft is on" : "Draft first"}</p>
      <p className="mt-1 text-sm text-muted-foreground">
        Matchups and scores start once your league has drafted.
      </p>
      <div className="mt-4 grid gap-2">
        <Link to="/draft" className="flex h-11 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">{activeLeague?.status === "drafting" ? "Go to the draft room" : "Draft room & queue"}</Link>
        <Link to="/draft-order" className="flex h-11 items-center justify-center rounded-xl border border-border text-sm font-semibold">Draft order</Link>
        <Link to="/players" className="text-xs font-semibold text-primary">Browse players</Link>
      </div>
    </div>
  );
}

/** Shows which league and team you're in, right at the top of the menu. */
function MenuContext() {
  const { activeLeague } = useActiveLeague();
  if (!activeLeague) return null;
  return (
    <div className="mt-3 rounded-xl border border-border bg-surface-2 px-3 py-2.5">
      <p className="truncate text-sm font-semibold">{activeLeague.name}</p>
      <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
        {activeLeague.myTeamName ?? "No team yet"} · {activeLeague.role === "member" ? "Member" : "Commissioner"}
      </p>
    </div>
  );
}

/**
 * The League menu. Reads the root ActiveLeagueProvider so it sees the real
 * active league (Knockout's Chopping Block, commissioner links, folded Draft).
 */
function LeagueMenuSheet({ open, onOpenChange, onSignOut }: { open: boolean; onOpenChange: (open: boolean) => void; onSignOut: () => void }) {
  const formulasPublished = useFormulasPublished();
  const commissioner = useCommish();
  let sections: NavSection[] = formulasPublished
    ? SECTIONS.map((sec) =>
        sec.label === "League"
          ? {
              ...sec,
              items: [
                ...sec.items,
                { to: "/formulas", label: "How numbers work", icon: Sigma, hint: "Scoring, projections, value" },
              ],
            }
          : sec,
      )
    : SECTIONS;
  const { activeLeague: koLeague } = useActiveLeague();
  // Dynasty leagues: everything dynasty gets its own section at the top instead of hiding under Draft.
  if (koLeague?.isDynasty) {
    const moved = new Set(["/dynasty", "/dynasty-rankings"]);
    sections = [
      {
        label: "Dynasty",
        items: [
          { to: "/dynasty", label: "Dynasty HQ", icon: Crown, hint: "Now vs future ranks, team windows, your weekly report", search: { tab: "rankings" } },
          { to: "/dynasty", label: "5-Year Outlook", icon: TrendingUp, hint: "Where your team ranks each season through the next five, and what to do", search: { tab: "outlook" } },
          { to: "/dynasty", label: "Rookie Picks", icon: Ticket, hint: "Every pick, who owns it and what it's worth", search: { tab: "picks" } },
          { to: "/dynasty", label: "Rookie Class", icon: Sprout, hint: "Projected draft order and the next class", search: { tab: "rookies" } },
          { to: "/dynasty", label: "My Squad", icon: Users, hint: "Taxi squad and contracts", search: { tab: "squad" } },
          { to: "/dynasty-rankings", label: "Dynasty Ranks", icon: TrendingUp, hint: "Long-term player values" },
          { to: "/scouting", label: "Rookie Mock", icon: Telescope, hint: "Your league's rookie draft, projected pick by pick", search: { league: koLeague.id, tab: "rookie-mock" } },
          { to: "/scouting", label: "Scouting", icon: Telescope, hint: "Monthly mock draft, class rating, what it means for your team", search: { league: koLeague.id } },
          { to: "/draft-desk", label: "Draft Desk", icon: Tv, hint: "The real draft through your league", search: { league: koLeague.id } },
        ],
      },
      ...sections.map((sec) => (sec.label === "Draft" ? { ...sec, items: sec.items.filter((i) => !moved.has(i.to)) } : sec)),
    ];
  }
  // Once the league has drafted, the seven draft links fold up so the menu stays short.
  const drafted = Boolean(koLeague && koLeague.status !== "setup" && koLeague.status !== "drafting");
  if (drafted) sections = sections.map((sec) => (sec.label === "Draft" ? { ...sec, collapsed: true } : sec));
  if (koLeague?.isKnockout) {
    sections = sections.map((sec) =>
      sec.label === "Season"
        ? { ...sec, items: [{ to: "/knockout", label: "Chopping Block", icon: Axe, hint: "Who's on the block, the Graveyard and the Loot Drop" }, ...sec.items.filter((i) => i.to !== "/playoffs" && i.to !== "/rivalries" && i.to !== "/schedule")] }
        : sec,
    );
  }
  // Commissioner entry point in the menu — only for commissioners of the
  // active league (the role check lives in useCommish; the lock applies too).
  if (commissioner) {
    sections = sections.map((sec) =>
      sec.label === "League"
        ? {
            ...sec,
            items: [
              { to: "/commish", label: "Commissioner", icon: ShieldCheck, hint: "Set lineups, dues, trades, rules, news, awards" },
              ...sec.items,
            ],
          }
        : sec,
    );
  }

  return (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent
            side="right"
            className="w-[85vw] max-w-sm overflow-y-auto bg-background pt-[max(1rem,var(--safe-top))] pb-[max(1.5rem,var(--safe-bottom))]"
          >
            <SheetHeader>
              <SheetTitle className="uppercase tracking-tight">League</SheetTitle>
            </SheetHeader>
            <MenuContext />
            <div className="mt-4 space-y-5">
              {sections.map((section) => {
                const links = section.items.map((item) => (
                      <Link
                        key={`${item.to}-${item.label}`}
                        to={item.to}
                        {...(item.search ? { search: item.search as never, activeOptions: { includeSearch: true } } : {})}
                        className="flex min-h-12 items-center gap-3 rounded-xl px-2.5 py-2 transition-colors active:bg-surface-2"
                        activeProps={{ className: "bg-surface-2 ring-1 ring-primary/30" }}
                      >
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-surface-2"><item.icon className="h-4 w-4 text-primary" /></span>
                        <span className="min-w-0">
                          <span className="block text-sm font-medium text-foreground">
                            {item.label}
                          </span>
                          {item.hint && (
                            <span className="block text-[11px] text-muted-foreground">
                              {item.hint}
                            </span>
                          )}
                        </span>
                      </Link>
                    ));
                return section.collapsed ? (
                  <details key={section.label} className="group">
                    <summary className="mb-1.5 flex cursor-pointer list-none items-center justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground [&::-webkit-details-marker]:hidden">
                      {section.label}
                      <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                    </summary>
                    <div className="space-y-0.5">{links}</div>
                  </details>
                ) : (
                  <div key={section.label}>
                    <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      {section.label}
                    </p>
                    <div className="space-y-0.5">{links}</div>
                  </div>
                );
              })}
              <button
                type="button"
                onClick={onSignOut}
                className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          </SheetContent>
        </Sheet>
  );
}

function LeagueLayout() {
  // Bottom tabs re-open on the screen you last had there; tapping the one you are on scrolls to the top.
  const jump = useSpotJump();
  const { ready, user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  // Every hook must run before the early splash/welcome returns below.
  const mainRef = useRef<HTMLElement>(null);

  

  useEffect(() => {
    if (ready && !user && pathname !== "/") {
      const back = safeReturnPath(window.location.pathname + window.location.search);
      if (back) sessionStorage.setItem("bb-after-login", back);
      void navigate({ to: "/login", replace: true });
    }
  }, [ready, user, navigate]);

  // First open of the app in this session: ask where to start, unless the user
  // pinned a default. Deep links into other screens are never hijacked. The
  // chooser check happens before paint so "/" never flashes behind the redirect.
  // The draft room is a full-screen surface: no app header, no bottom nav.
  const isDraftRoom = pathname === "/draft" || pathname === "/mock-room";
  // The draft rooms can't scroll the shell, so a scroll position left over from the
  // screen before (e.g. scrolled down to Start) would hold them off-screen: reset it.
  useEffect(() => {
    if (isDraftRoom && mainRef.current) mainRef.current.scrollTop = 0;
  }, [isDraftRoom, pathname]);
  // Opening a conversation hides the app's bars so the chat gets the whole screen.
  const isChatRoom = pathname.startsWith("/chat/");
  // Chats and People aren't tied to one league or sport, so no sport chips or league picker there.
  const hideSportTabs = isChatRoom || pathname === "/chat" || pathname === "/friends";

  // Latch the redirect: marking the launch as asked flips launchNeedsChooser()
  // to false, so without this the screen behind would paint for a frame.
  const [redirecting, setRedirecting] = useState(false);
  const pendingChooser =
    redirecting || (!!ready && !!user && pathname === "/" && launchNeedsChooser());

  useEffect(() => {
    if (!pendingChooser || redirecting) return;
    setRedirecting(true);
    markLaunchAsked();
    void navigate({ to: "/start", replace: true });
  }, [pendingChooser, redirecting, navigate]);

  useEffect(() => {
    setSheetOpen(false);
  }, [pathname]);

  // When the phone keyboard is up, shrink the whole app to the visible area
  // and hide the bottom tabs so the typing box sits right on the keyboard.
  const [keyboard, setKeyboard] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const active = document.activeElement;
      const typing = active instanceof HTMLElement && (active.tagName === "TEXTAREA" || active.tagName === "INPUT" || active.isContentEditable);
      const open = typing && window.innerHeight - vv.height > 120;
      setKeyboard(open ? { top: Math.round(vv.offsetTop), height: Math.round(vv.height) } : null);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    window.addEventListener("focusout", update);
    const onFocusIn = () => { update(); setTimeout(update, 300); };
    window.addEventListener("focusin", onFocusIn);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      window.removeEventListener("focusout", update);
      window.removeEventListener("focusin", onFocusIn);
    };
  }, []);

  // The walkthrough drives the League menu open/closed while touring.
  useEffect(() => {
    const openMenu = () => setSheetOpen(true);
    const closeMenu = () => setSheetOpen(false);
    window.addEventListener(OPEN_MENU_EVENT, openMenu);
    window.addEventListener("bb:close-league-menu", closeMenu);
    return () => {
      window.removeEventListener(OPEN_MENU_EVENT, openMenu);
      window.removeEventListener("bb:close-league-menu", closeMenu);
    };
  }, []);

  // Only show the guest welcome once the saved login has been checked —
  // otherwise signed-in people see it flash while their session restores.
  if (pathname === "/" && ready && !user) return <PublicWelcome />;
  if (!ready || !user || pendingChooser) return <Splash />;

  const kbOpen = keyboard !== null;

  return (
    <>
    <PlayerSheetProvider>

    <div
      data-accent={profile?.profile_accent ?? "blue"}
      data-density={profile?.display_density ?? "compact"}
      style={kbOpen ? { position: "fixed", left: 0, right: 0, top: keyboard.top, height: keyboard.height } : undefined}
      className="flex h-[100dvh] flex-col overflow-hidden bg-background [--league-header-height:calc(var(--safe-top)+6.25rem)] [--league-nav-height:calc(var(--safe-bottom)+3.5rem)]"
    >
      {!isDraftRoom && !isChatRoom && (
        <AppTopBar
          title="Fantasy"
          settingsTo="/settings"
        />
      )}

      {!isDraftRoom && !hideSportTabs && <SportTabs />}
      {isChatRoom ? (
        // A conversation is a full-screen surface locked to the phone's height:
        // the messages scroll inside it and the typing box stays pinned. It skips
        // pull-to-refresh and the page slide, whose wrappers have no height and
        // let the chat grow past the screen (composer cut off, opened on the oldest message).
        <main ref={mainRef} data-scroll-restoration-id="league-main" className="min-h-0 flex-1 overflow-hidden desk:order-2">
          <div className="mx-auto h-full min-h-0 max-w-2xl">
            <LeagueGate>
              <PreDraftGate>
                <Outlet />
              </PreDraftGate>
            </LeagueGate>
          </div>
        </main>
      ) : (
      <main ref={mainRef} data-scroll-restoration-id="league-main" className={`min-h-0 flex-1 desk:order-2 ${isDraftRoom ? "overflow-hidden" : "overflow-y-auto overscroll-contain"}`}>
        <PullToRefresh scrollRef={mainRef} className={isDraftRoom ? "h-full min-h-0" : ""}>
        <div className={`mx-auto max-w-6xl ${isDraftRoom ? "h-full min-h-0" : "px-3 [html[data-design=premium]_&]:px-4 pt-2.5 pb-6"}`}>
          <LeagueGate>
            <PreDraftGate>
              <PageTransition><Outlet /></PageTransition>
              <LayoutInvitePrompt />
            </PreDraftGate>
          </LeagueGate>

        </div>
        </PullToRefresh>
      </main>
      )}

      <UsernameGate />
      <BadgeReveal />
      <DynastyGuideAuto />
      <KnockoutGuideAuto />
      <DraftRevealAuto />
      <DraftTimePopup />


      <LeagueMenuSheet open={sheetOpen} onOpenChange={setSheetOpen} onSignOut={() => void signOut()} />

      {!isDraftRoom && !isChatRoom && !keyboard && (
      // Phone: bottom tab bar. Computer (desk:): the same tabs as a strip under the top bar.
      <nav data-app-nav className="shrink-0 border-t border-border bg-background pb-[var(--safe-bottom)] desk:order-1 desk:border-b desk:border-t-0 desk:pb-0">
        <ul className="mx-auto flex max-w-md items-stretch desk:max-w-6xl desk:gap-1 desk:px-3 desk:py-1.5">
          {TABS.map((tab) => (
            <li key={tab.to} className="flex-1 desk:flex-none">
              <Link
                to={tab.to}
                onClick={(e) => { if (!tab.exact) jump(e, (path) => path === tab.to || path.startsWith(`${tab.to}/`), tab.to); else jump(e, () => true, tab.to); }}
                activeOptions={{ exact: tab.exact }}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[9px] font-semibold uppercase text-muted-foreground desk-hover desk:min-h-9 desk:flex-row desk:gap-2 desk:rounded-lg desk:px-3 desk:py-1.5 desk:text-[12px] desk:normal-case"
                activeProps={{ className: "text-primary desk:bg-primary/10" }}
              >
                <span className="relative">
                  <tab.icon className="h-5 w-5 desk:h-4 desk:w-4" />
                </span>
                {tab.label}
              </Link>
            </li>
          ))}
          <li className="flex-1 desk:ml-auto desk:flex-none">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[9px] font-semibold uppercase text-muted-foreground desk-hover desk:min-h-9 desk:flex-row desk:gap-2 desk:rounded-lg desk:px-3 desk:py-1.5 desk:text-[12px] desk:normal-case"
            >
              <Menu className="h-5 w-5 desk:h-4 desk:w-4" />
              League
            </button>
          </li>
        </ul>
      </nav>
      )}
    </div>
    </PlayerSheetProvider>
    </>
  );
}

/** After creating a league, the invite sheet opens once (see NewLeagueInvitePrompt). */
function LayoutInvitePrompt() {
  const { activeLeague, activeLeagueId } = useActiveLeague();
  return <NewLeagueInvitePrompt leagueId={activeLeagueId} leagueName={activeLeague?.name ?? "your league"} inviteCode={activeLeague?.inviteCode} />;
}
