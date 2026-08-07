import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  Layers,
  TrendingUp,
  ArrowLeftRight,
  BookOpen,
  ListOrdered,
  ScrollText,
  Wallet,
  Shield,
  Trophy,
  Star,
  Swords,
  Archive,
} from "lucide-react";

import { leagueQuery } from "@/lib/league-queries";
import { CheckInGate } from "@/components/league/check-in-gate";

export const Route = createFileRoute("/_league")({
  loader: ({ context }) => context.queryClient.ensureQueryData(leagueQuery),
  component: LeagueLayout,
});

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/players", label: "Player Rankings", icon: Star },
  { to: "/espn", label: "ESPN", icon: Trophy },
  { to: "/rosters", label: "Rosters", icon: Users },
  { to: "/picks", label: "Draft Picks", icon: Layers },
  { to: "/draft-order", label: "Draft Order", icon: ListOrdered },
  { to: "/mock-draft", label: "Mock Draft", icon: Swords },
  { to: "/rankings", label: "Power Rankings", icon: TrendingUp },
  { to: "/trades", label: "Trades", icon: ArrowLeftRight },
  { to: "/archive", label: "Archive", icon: Archive },
  { to: "/history", label: "History", icon: BookOpen },
  { to: "/rules", label: "Rules", icon: ScrollText },
  { to: "/commish", label: "Commish", icon: Wallet },
] as const;

function LeagueLayout() {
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
        </div>
        <nav className="mx-auto max-w-6xl overflow-x-auto px-4 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <ul className="flex items-center gap-1">
            {NAV.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  activeOptions={{ exact: item.to === "/" }}
                  className="flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                  activeProps={{ className: "bg-surface-2 text-foreground" }}
                >
                  <item.icon className="h-4 w-4" />
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-24 pt-6">
        <Outlet />
      </main>

      <CheckInGate />
    </div>
  );
}
