import { createFileRoute, Link, Outlet, redirect, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  LayoutDashboard,
  Users,
  Layers,
  TrendingUp,
  ArrowLeftRight,
  BookOpen,
  ListOrdered,
  LogOut,
  Shield,
} from "lucide-react";

import { getAccess, lockLeague } from "@/lib/league.functions";
import { leagueQuery } from "@/lib/league-queries";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league")({
  beforeLoad: async () => {
    const { role } = await getAccess();
    if (!role) throw redirect({ to: "/unlock" });
    return { role };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(leagueQuery),
  component: LeagueLayout,
});

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/rosters", label: "Rosters", icon: Users },
  { to: "/picks", label: "Draft Picks", icon: Layers },
  { to: "/rankings", label: "Power Rankings", icon: TrendingUp },
  { to: "/trades", label: "Trades", icon: ArrowLeftRight },
  { to: "/history", label: "History", icon: BookOpen },
  { to: "/players", label: "Players", icon: ListOrdered },
] as const;

function LeagueLayout() {
  const { data } = useSuspenseQuery(leagueQuery);
  const router = useRouter();
  const queryClient = useQueryClient();
  const lock = useServerFn(lockLeague);

  async function onLock() {
    await lock();
    queryClient.clear();
    await router.navigate({ to: "/unlock", replace: true });
    router.invalidate();
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-border bg-surface-2">
              <Shield className="h-4.5 w-4.5 text-primary" />
            </span>
            <span className="text-base font-extrabold uppercase tracking-tight">League HQ</span>
          </Link>
          <div className="flex items-center gap-2">
            <Badge
              variant="outline"
              className="border-border bg-surface-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground"
            >
              {data.role === "commissioner" ? "Commissioner" : "Member"}
            </Badge>
            <Button size="icon" variant="ghost" onClick={onLock} aria-label="Lock league">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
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
    </div>
  );
}
