import { useEffect, useState, type ReactNode } from "react";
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
  Calculator,
  BookOpen,
  ListOrdered,
  ScrollText,
  Wallet,
  Shield,
  Medal,
  Trophy,

  Star,
  Swords,
  Radio,
  MessageCircle,
  User as UserIcon,
  Menu,
  Search,
  CalendarDays,
  Plus,
  ShieldCheck,
  Settings2,
  UserSquare2,
  Repeat,
  LogOut,
  Newspaper,
  Bell,
} from "lucide-react";

import { leagueQuery } from "@/lib/league-queries";
import { useAuth } from "@/lib/auth";
import { useFormulasPublished } from "@/lib/site-settings";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { OnlinePill } from "@/components/league/online-pill";
import { WorldToggle } from "@/components/live/world-toggle";
import { ChatTabBadge } from "@/components/chat/chat-tab-badge";
import { PlayerSheetProvider } from "@/lib/player-sheet";
import { ActiveLeagueProvider, useActiveLeague } from "@/lib/active-league";
import { LeagueSwitcher } from "@/components/league/league-switcher";
import { AppError } from "@/components/app-error";
import { launchNeedsChooser, markLaunchAsked } from "@/lib/entry-preference";
import { Walkthrough, OPEN_MENU_EVENT } from "@/components/league/walkthrough";
import { UsernameGate } from "@/components/league/username-gate";
import { UserAvatar } from "@/components/league/identity";

export const Route = createFileRoute("/_league")({
  // Never block paint on league data: warm it in the background instead.
  loader: ({ context }) => {
    void context.queryClient.prefetchQuery(leagueQuery);
  },
  component: LeagueLayout,
  errorComponent: ({ error, reset }) => (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <AppError error={error} reset={reset} boundary="league_layout" />
    </div>
  ),
});

type NavLink = { to: string; label: string; icon: typeof Users; hint?: string };
type NavSection = { label: string; items: NavLink[] };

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
      { to: "/safety", label: "Safety & Privacy", icon: ShieldCheck, hint: "Blocking, reports and visibility" },
    ],
  },
  {
    label: "Draft",
    items: [
      { to: "/draft", label: "League Draft", icon: Radio, hint: "Your league's live draft room" },
      { to: "/draft-recap", label: "Draft Recap", icon: Medal, hint: "Your class, plus grades for every team" },

      { to: "/draft-order", label: "Draft Setup", icon: ListOrdered, hint: "Order and snake board" },
      { to: "/mock-draft", label: "Solo Mock", icon: Swords, hint: "Draft against the AI" },
      { to: "/live-draft", label: "Live Mock", icon: Radio, hint: "Mock with the group" },
    ],
  },
  {
    label: "Season",
    items: [
      { to: "/schedule", label: "Schedule", icon: CalendarDays, hint: "Every week, every opponent" },
      { to: "/playoffs", label: "Playoffs", icon: Trophy, hint: "Seeds and the bracket" },
    ],
  },

  {
    label: "League",
    items: [
      { to: "/live", label: "Live Scores", icon: Radio, hint: "Every NFL game, play by play" },
      { to: "/recap", label: "Weekly Recap", icon: Newspaper, hint: "Posted every Tuesday at midnight" },
      { to: "/waivers", label: "Waivers", icon: Repeat, hint: "Claims and players on waivers" },
      { to: "/trophy-room", label: "Trophy Room", icon: Medal, hint: "Badges and weekly awards" },
      { to: "/history", label: "History", icon: BookOpen, hint: "Past champions" },
      { to: "/rules", label: "Rules", icon: ScrollText, hint: "The rulebook" },
      { to: "/leagues", label: "Leagues", icon: Plus, hint: "Create or join a league" },
      { to: "/league-settings", label: "Settings", icon: Settings2, hint: "Roster, scoring, draft, waivers, trades" },
    ],
  },
  {
    label: "Commissioner only",
    items: [
      { to: "/commish", label: "Commissioner Settings", icon: Wallet, hint: "Rankings, dues, news, recaps" },
    ],
  },
];

const TABS = [
  { to: "/", label: "Home", icon: LayoutDashboard, exact: true },
  { to: "/scores", label: "Scores", icon: Swords, exact: false },
  { to: "/roster", label: "My Team", icon: UserSquare2, exact: false },
  { to: "/chat", label: "Chat", icon: MessageCircle, exact: false },
  { to: "/players", label: "Players", icon: Search, exact: false },
];

function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-2">
        <Shield className="h-7 w-7 text-primary" />
      </span>
      <span className="font-display text-xl uppercase">BB Sports</span>
    </div>
  );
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
  const allowed = pathname === "/leagues" || pathname === "/profile" || pathname.startsWith("/live");

  useEffect(() => {
    if (needsLeague && !allowed) void navigate({ to: "/leagues", replace: true });
  }, [needsLeague, allowed, navigate]);

  if (needsLeague && !allowed) return <Splash />;
  return <>{children}</>;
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

function LeagueLayout() {
  const { ready, user, profile, isSiteAdmin, signOut } = useAuth();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  
  const formulasPublished = useFormulasPublished();
  const sections: NavSection[] = isSiteAdmin
    ? [
        ...SECTIONS,
        {
          label: "Site admin",
          items: [
            { to: "/admin", label: "Admin", icon: ShieldCheck, hint: "All leagues, board, formulas" },
          ],
        },
      ]
    : formulasPublished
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

  useEffect(() => {
    if (ready && !user) void navigate({ to: "/login", replace: true });
  }, [ready, user, navigate]);

  // First open of the app in this session: ask where to start, unless the user
  // pinned a default. Deep links into other screens are never hijacked. The
  // chooser check happens before paint so "/" never flashes behind the redirect.
  const pendingChooser = !!ready && !!user && pathname === "/" && launchNeedsChooser();

  useEffect(() => {
    if (!pendingChooser) return;
    markLaunchAsked();
    void navigate({ to: "/start", replace: true });
  }, [pendingChooser, navigate]);

  useEffect(() => {
    setSheetOpen(false);
  }, [pathname]);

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

  if (!ready || !user || pendingChooser) return <Splash />;

  return (
    <ActiveLeagueProvider>
    <PlayerSheetProvider>

    <div data-accent={profile?.profile_accent ?? "blue"} data-density={profile?.display_density ?? "compact"} className="flex h-[100dvh] flex-col overflow-hidden bg-background [--league-header-height:calc(var(--safe-top)+6.75rem)] [--league-nav-height:calc(var(--safe-bottom)+3.5rem)]">
      <header className="shrink-0 border-b border-border bg-background pt-[var(--safe-top)]">
        <div className="mx-auto flex max-w-6xl items-center justify-center px-4 pt-2">
          <WorldToggle />
        </div>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">

          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface-2">
              <Shield className="h-4 w-4 text-primary" />
            </span>
            <span className="font-display text-xl uppercase">Fantasy</span>
          </Link>
          <div className="flex items-center gap-2">
            <LeagueSwitcher />
            <OnlinePill />
            <Link
              to="/settings/notifications"
              aria-label="Notification settings"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
              activeProps={{ className: "border-primary/50 text-primary" }}
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              to="/profile"
              aria-label="Open profile"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
              activeProps={{ className: "border-primary/50 text-primary" }}
            >
              {profile ? <UserAvatar name={profile.display_name || profile.username} path={profile.avatar_path} size={28} /> : <UserIcon className="h-4 w-4" />}
            </Link>
            <Link
              to="/settings"
              aria-label="Settings"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
              activeProps={{ className: "border-primary/50 text-primary" }}
            >
              <Settings2 className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className={`min-h-0 flex-1 ${pathname.startsWith("/chat/") ? "overflow-hidden" : "overflow-y-auto overscroll-contain"}`}>
        <div className={`mx-auto max-w-6xl px-4 pt-4 pb-8 ${pathname.startsWith("/chat/") ? "h-full min-h-0" : ""}`}>
          <LeagueGate>
            <Outlet />
          </LeagueGate>

        </div>
      </main>

      <Walkthrough />
      <UsernameGate />


      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="right"
          className="w-[85vw] max-w-sm overflow-y-auto bg-background pt-[max(1rem,var(--safe-top))] pb-[max(1.5rem,var(--safe-bottom))]"
        >
          <SheetHeader>
            <SheetTitle className="uppercase tracking-tight">League</SheetTitle>
          </SheetHeader>
          <MenuContext />
          <div className="mt-4 space-y-5">
            {sections.map((section) => (
              <div key={section.label}>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                  {section.label}
                </p>
                <div className="space-y-0.5">
                  {section.items.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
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
                  ))}
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </SheetContent>
      </Sheet>

      <nav className="shrink-0 border-t border-border bg-background pb-[var(--safe-bottom)]">
        <ul className="mx-auto flex max-w-md items-stretch">
          {TABS.map((tab) => (
            <li key={tab.to} className="flex-1">
              <Link
                to={tab.to}
                activeOptions={{ exact: tab.exact }}
                className="flex min-h-14 flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[9px] font-semibold uppercase text-muted-foreground"
                activeProps={{ className: "text-primary" }}
              >
                <span className="relative">
                  <tab.icon className="h-5 w-5" />
                  {tab.to === "/chat" && <ChatTabBadge />}
                </span>
                {tab.label}
              </Link>
            </li>
          ))}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-[9px] font-semibold uppercase text-muted-foreground"
            >
              <Menu className="h-5 w-5" />
              League
            </button>
          </li>
        </ul>
      </nav>
    </div>
    </PlayerSheetProvider>
    </ActiveLeagueProvider>
  );
}
