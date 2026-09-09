import { useState } from "react";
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
  Radio,
} from "lucide-react";

import { leagueQuery } from "@/lib/league-queries";
import { CheckInGate } from "@/components/league/check-in-gate";

export const Route = createFileRoute("/_league")({
  loader: ({ context }) => context.queryClient.ensureQueryData(leagueQuery),
  component: LeagueLayout,
});

const NAV = [
  { to: "/", label: "Home", full: "Home", icon: LayoutDashboard },
  { to: "/players", label: "Players", full: "Player Ranks", icon: Star },
  { to: "/espn", label: "ESPN", full: "ESPN League", icon: Trophy },
  { to: "/matchups", label: "Games", full: "Matchups", icon: Swords },
  { to: "/rosters", label: "Rosters", full: "Rosters", icon: Users },
  { to: "/picks", label: "Picks", full: "Draft Picks", icon: Layers },
  { to: "/draft-order", label: "Order", full: "Draft Order", icon: ListOrdered },
  { to: "/mock-draft", label: "Mock", full: "Solo Mock", icon: Swords },
  { to: "/live-draft", label: "Live", full: "Live Mock", icon: Radio },
  { to: "/rankings", label: "Power", full: "Power Ranks", icon: TrendingUp },
  { to: "/trades", label: "Trades", full: "Trades", icon: ArrowLeftRight },
  { to: "/archive", label: "Archive", full: "Archive", icon: Archive },
  { to: "/history", label: "History", full: "History", icon: BookOpen },
  { to: "/rules", label: "Rules", full: "Rules", icon: ScrollText },
  { to: "/commish", label: "Commish", full: "Commish Tools", icon: Wallet },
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
        <nav className="mx-auto max-w-6xl px-4 pb-2">
          <ul className="flex flex-wrap items-center gap-x-0.5 gap-y-1 lg:flex-nowrap lg:justify-between">
            {NAV.map((item) => (
              <li key={item.to} className="min-w-0">
                <Link
                  to={item.to}
                  title={item.full}
                  activeOptions={{ exact: item.to === "/" }}
                  className="flex items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground lg:gap-1 lg:px-1.5 lg:text-xs"
                  activeProps={{ className: "bg-surface-2 text-foreground" }}
                >
                  <item.icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="lg:hidden">{item.full}</span>
                  <span className="hidden lg:inline">{item.label}</span>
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
