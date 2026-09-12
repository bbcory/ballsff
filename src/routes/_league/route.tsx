import { useEffect, useRef, useState } from "react";
import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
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
  ChevronUp,
  ChevronDown,
} from "lucide-react";

import { leagueQuery } from "@/lib/league-queries";
import { CheckInGate } from "@/components/league/check-in-gate";

export const Route = createFileRoute("/_league")({
  loader: ({ context }) => context.queryClient.ensureQueryData(leagueQuery),
  component: LeagueLayout,
});

type NavLink = { to: string; label: string; icon: typeof Users; hint?: string };
type NavGroup = { label: string; icon: typeof Users; items: NavLink[] };
type NavEntry = NavLink | NavGroup;

const NAV: NavEntry[] = [
  { to: "/", label: "Home", icon: LayoutDashboard },
  { to: "/matchups", label: "Matchups", icon: Swords },
  { to: "/rosters", label: "Rosters", icon: Users },
  { to: "/players", label: "Player Ranks", icon: Star },
  { to: "/rankings", label: "Power Ranks", icon: TrendingUp },
  { to: "/position-ranks", label: "Pos Ranks", icon: ListOrdered },
  { to: "/trades", label: "Trades", icon: ArrowLeftRight },
  { to: "/trade-calc", label: "Trade Calc", icon: Calculator },
  {
    label: "Draft",
    icon: Layers,
    items: [
      { to: "/picks", label: "Draft Picks", icon: Layers, hint: "Who owns which pick" },
      { to: "/draft-order", label: "Draft Order", icon: ListOrdered, hint: "16-round snake board" },
      { to: "/mock-draft", label: "Solo Mock", icon: Swords, hint: "Draft against the AI" },
      { to: "/live-draft", label: "Live Mock", icon: Radio, hint: "Mock with the group" },
    ],
  },
  {
    label: "League",
    icon: BookOpen,
    items: [
      { to: "/espn", label: "ESPN League", icon: Trophy, hint: "Standings straight from ESPN" },
      { to: "/trophy-room", label: "Trophy Room", icon: Medal, hint: "Badges and weekly awards" },
      { to: "/history", label: "History", icon: BookOpen, hint: "Past champions" },
      { to: "/rules", label: "Rules", icon: ScrollText, hint: "The rulebook" },
    ],
  },
  { to: "/commish", label: "Commish", icon: Wallet },
];

function isGroup(entry: NavEntry): entry is NavGroup {
  return "items" in entry;
}

function LeagueLayout() {
  const [navOpen, setNavOpen] = useState(true);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const navRef = useRef<HTMLElement | null>(null);
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (window.localStorage.getItem("balls-nav-open") === "0") setNavOpen(false);
  }, []);

  useEffect(() => {
    setOpenGroup(null);
  }, [pathname]);

  useEffect(() => {
    if (!openGroup) return;
    const onDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) setOpenGroup(null);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [openGroup]);

  const toggleNav = () => {
    setNavOpen((v) => {
      const next = !v;
      window.localStorage.setItem("balls-nav-open", next ? "1" : "0");
      return next;
    });
  };

  const linkClass =
    "flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-2">
              <Shield className="h-4.5 w-4.5 text-primary" />
            </span>
            <span className="text-base font-extrabold uppercase tracking-tight">Balls League</span>
          </Link>
          <button
            type="button"
            onClick={toggleNav}
            aria-label={navOpen ? "Hide menu" : "Show menu"}
            aria-expanded={navOpen}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
          >
            Menu
            {navOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>
        <div
          className={`grid transition-all duration-300 ease-in-out ${
            navOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] overflow-hidden opacity-0"
          }`}

        >
          <nav ref={navRef} className="mx-auto w-full max-w-6xl min-h-0 px-4">
            <ul className="flex flex-wrap items-center gap-x-1 gap-y-1 pb-2">
              {NAV.map((entry) =>
                isGroup(entry) ? (
                  <li key={entry.label} className="relative">
                    <button
                      type="button"
                      aria-expanded={openGroup === entry.label}
                      onClick={() => setOpenGroup((g) => (g === entry.label ? null : entry.label))}
                      className={`${linkClass} ${
                        entry.items.some((i) => pathname.startsWith(i.to)) || openGroup === entry.label
                          ? "bg-surface-2 text-foreground"
                          : ""
                      }`}
                    >
                      <entry.icon className="h-3.5 w-3.5 shrink-0" />
                      {entry.label}
                      <ChevronDown
                        className={`h-3 w-3 transition-transform ${openGroup === entry.label ? "rotate-180" : ""}`}
                      />
                    </button>
                    {openGroup === entry.label && (
                      <div className="absolute left-0 top-full z-50 mt-1 w-60 overflow-hidden rounded-xl border border-border bg-surface-1 p-1 shadow-2xl">
                        {entry.items.map((item) => (
                          <Link
                            key={item.to}
                            to={item.to}
                            className="flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-surface-2"
                            activeProps={{ className: "bg-surface-2" }}
                          >
                            <item.icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                            <span className="min-w-0">
                              <span className="block text-[13px] font-medium text-foreground">{item.label}</span>
                              {item.hint && (
                                <span className="block text-[11px] text-muted-foreground">{item.hint}</span>
                              )}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </li>
                ) : (
                  <li key={entry.to}>
                    <Link
                      to={entry.to}
                      activeOptions={{ exact: entry.to === "/" }}
                      className={linkClass}
                      activeProps={{ className: "bg-surface-2 text-foreground" }}
                    >
                      <entry.icon className="h-3.5 w-3.5 shrink-0" />
                      {entry.label}
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6">
        <Outlet />
      </main>

      <CheckInGate />
    </div>
  );
}

