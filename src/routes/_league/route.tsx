import { useEffect, useState } from "react";
import {
  createFileRoute,
  Link,
  Outlet,
  useNavigate,
  useRouterState,
} from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  Layers,
  TrendingUp,
  ArrowLeftRight,
  Calculator,
  BookOpen,
  ListOrdered,
  ScrollText,
  Wallet,
  Shield,
  Trophy,
  Medal,
  Star,
  Swords,
  Radio,
  MessageCircle,
  User as UserIcon,
  Menu,
  Search,
  ClipboardList,
  CalendarDays,
  Plus,
  ShieldCheck,
  Settings2,
  UserSquare2,
} from "lucide-react";

import { leagueQuery } from "@/lib/league-queries";
import { useAuth } from "@/lib/auth";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { OnlinePill } from "@/components/league/online-pill";
import { formatUnread, useUnreadChat } from "@/lib/chat-unread";
import { PlayerSheetProvider } from "@/lib/player-sheet";
import { ActiveLeagueProvider, useActiveLeague } from "@/lib/active-league";
import { LeagueSwitcher } from "@/components/league/league-switcher";

export const Route = createFileRoute("/_league")({
  loader: ({ context }) => context.queryClient.ensureQueryData(leagueQuery),
  component: LeagueLayout,
});

type NavLink = { to: string; label: string; icon: typeof Users; hint?: string };
type NavSection = { label: string; items: NavLink[] };

const SECTIONS: NavSection[] = [
  {
    label: "Teams & ranks",
    items: [
      { to: "/rosters", label: "Rosters", icon: Users, hint: "Every team's roster" },
      { to: "/rankings", label: "Power Ranks", icon: TrendingUp, hint: "Weekly power rankings" },
      { to: "/position-ranks", label: "Pos Ranks", icon: ListOrdered, hint: "Best group by position" },
    ],
  },
  {
    label: "Trades",
    items: [
      { to: "/trades", label: "Trades", icon: ArrowLeftRight, hint: "Propose and review" },
      { to: "/trade-calc", label: "Trade Calc", icon: Calculator, hint: "Is it fair?" },
    ],
  },
  {
    label: "Draft",
    items: [
      { to: "/draft", label: "Draft Room", icon: Radio, hint: "Live snake draft in this app" },
      { to: "/picks", label: "Draft Picks", icon: Layers, hint: "Who owns which pick" },
      { to: "/draft-order", label: "Draft Order", icon: ListOrdered, hint: "16-round snake board" },
      { to: "/mock-draft", label: "Solo Mock", icon: Swords, hint: "Draft against the AI" },
      { to: "/live-draft", label: "Live Mock", icon: Radio, hint: "Mock with the group" },
    ],
  },
  {
    label: "My team",
    items: [
      { to: "/lineup", label: "Set Lineup", icon: ClipboardList, hint: "Starters, flex and bench" },
      { to: "/schedule", label: "Schedule", icon: CalendarDays, hint: "Every week, every opponent" },
    ],
  },
  {
    label: "League",
    items: [
      { to: "/espn", label: "ESPN League", icon: Trophy, hint: "Standings straight from ESPN" },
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
      { to: "/commish", label: "Commish tools", icon: Wallet, hint: "Rankings, dues, news, recaps" },
    ],
  },
];

const TABS = [
  { to: "/", label: "Home", icon: LayoutDashboard, exact: true },
  { to: "/scores", label: "Scores", icon: Swords, exact: false },
  { to: "/roster", label: "Roster", icon: UserSquare2, exact: false },
  { to: "/chat", label: "Chat", icon: MessageCircle, exact: false },
  { to: "/players", label: "Players", icon: Search, exact: false },
];

function Splash() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-background">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-border bg-surface-2">
        <Shield className="h-7 w-7 text-primary" />
      </span>
      <span className="font-display text-xl uppercase">BB Fantasy</span>
    </div>
  );
}

/** Sends brand-new users (no league memberships yet) to the create/join hub. */
function NoLeagueGate() {
  const { leagues, loading } = useActiveLeague();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  useEffect(() => {
    if (!loading && leagues.length === 0 && pathname !== "/leagues") {
      void navigate({ to: "/leagues", replace: true });
    }
  }, [loading, leagues.length, pathname, navigate]);
  return null;
}

function LeagueLayout() {
  const { ready, user, isSiteAdmin } = useAuth();
  const navigate = useNavigate();
  const [sheetOpen, setSheetOpen] = useState(false);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const unread = useUnreadChat(Boolean(user), pathname.startsWith("/chat"));
  const sections: NavSection[] = isSiteAdmin
    ? [...SECTIONS, { label: "Site admin", items: [{ to: "/admin", label: "Admin", icon: ShieldCheck, hint: "All leagues" }] }]
    : SECTIONS;

  useEffect(() => {
    if (ready && !user) void navigate({ to: "/login", replace: true });
  }, [ready, user, navigate]);

  useEffect(() => {
    setSheetOpen(false);
  }, [pathname]);

  if (!ready || !user) return <Splash />;

  return (
    <ActiveLeagueProvider>
    <NoLeagueGate />
    <PlayerSheetProvider>
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-border bg-surface-2">
              <Shield className="h-4 w-4 text-primary" />
            </span>
            <span className="font-display text-xl uppercase">BB Fantasy</span>
          </Link>
          <div className="flex items-center gap-2">
            <LeagueSwitcher />
            <OnlinePill />
            <Link
              to="/profile"
              aria-label="Open profile"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-surface-2 text-muted-foreground"
              activeProps={{ className: "border-primary/50 text-primary" }}
            >
              <UserIcon className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        <Outlet />
      </main>

      <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
        <SheetContent
          side="right"
          className="w-[85vw] max-w-sm overflow-y-auto bg-background pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          <SheetHeader>
            <SheetTitle className="uppercase tracking-tight">League</SheetTitle>
          </SheetHeader>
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
                      className="flex items-start gap-2.5 rounded-lg px-2.5 py-2 transition-colors hover:bg-surface-2"
                      activeProps={{ className: "bg-surface-2" }}
                    >
                      <item.icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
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
          </div>
        </SheetContent>
      </Sheet>

      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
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
                  {tab.to === "/chat" && unread > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold leading-none text-primary-foreground">
                      {formatUnread(unread)}
                    </span>
                  )}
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
