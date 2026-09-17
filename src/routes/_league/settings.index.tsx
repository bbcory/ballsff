import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  ChevronRight,
  Compass,
  FileText,
  LifeBuoy,
  LogOut,
  ShieldCheck,
  Trophy,
  User,
  Users,
} from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { replayWalkthrough } from "@/components/league/walkthrough";

export const Route = createFileRoute("/_league/settings/")({
  head: () => ({
    meta: [
      { title: "Settings — BB Sports" },
      {
        name: "description",
        content: "Account, team, notifications and league preferences for BB Sports.",
      },
      { property: "og:title", content: "Settings — BB Sports" },
      { property: "og:description", content: "Manage your BB Sports account and alerts." },
    ],
  }),
  component: SettingsPage,
});

function Row({
  to,
  icon,
  title,
  hint,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  hint: string;
}) {
  return (
    <Link
      to={to}
      className="flex min-h-[60px] items-center gap-3 border-b border-border/60 px-4 py-3 last:border-0"
    >
      <span className="text-primary">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-[11px] text-muted-foreground">{hint}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

export function SettingsPage({ scoresMode = false }: { scoresMode?: boolean } = {}) {
  const { profile, isCommish, signOut } = useAuth();
  const { activeLeague } = useActiveLeague();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function handleSignOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await signOut();
    void navigate({ to: "/login", replace: true });
  }

  return (
    <div className="pb-6">
      {!scoresMode && (
        <PageHeader
          eyebrow="You"
          title="Settings"
          description={profile ? `Signed in as ${profile.username}` : "Your account"}
        />
      )}

      <section className="panel overflow-hidden p-0">
        <Row
          to="/profile"
          icon={<User className="h-5 w-5" />}
          title="Account and profile"
          hint="Display name, password, delete account"
        />
        <Row
          to={scoresMode ? "/live/settings/notifications" : "/settings/notifications"}
          icon={<Bell className="h-5 w-5" />}
          title="Notifications"
          hint="Trades, waivers, chat, draft and quiet hours"
        />
        <Row
          to="/leagues"
          icon={<Users className="h-5 w-5" />}
          title="Leagues and teams"
          hint={activeLeague?.name ? `Active: ${activeLeague.name}` : "Join or create a league"}
        />
        <Row
          to="/watchlist"
          icon={<Trophy className="h-5 w-5" />}
          title="Watchlist"
          hint="Players you're keeping an eye on"
        />
      </section>

      {isCommish && (
        <section className="panel mt-4 overflow-hidden p-0">
          <Row
            to="/commish"
            icon={<ShieldCheck className="h-5 w-5" />}
            title="Commissioner settings"
            hint="Scoring, roster, waivers and league rules"
          />
        </section>
      )}

      <section className="panel mt-4 overflow-hidden p-0">
        <button
          type="button"
          onClick={replayWalkthrough}
          className="flex min-h-[60px] w-full items-center gap-3 border-b border-border/60 px-4 py-3 text-left"
        >
          <span className="text-primary">
            <Compass className="h-5 w-5" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">How this works</span>
            <span className="block text-[11px] text-muted-foreground">Replay the quick tour</span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
        </button>
        <Row
          to="/support"
          icon={<LifeBuoy className="h-5 w-5" />}
          title="Support"
          hint="Get help or report a problem"
        />
        <Row
          to="/privacy"
          icon={<FileText className="h-5 w-5" />}
          title="Privacy policy"
          hint="What we collect and how to delete it"
        />
        <Row
          to="/terms"
          icon={<FileText className="h-5 w-5" />}
          title="Terms of use"
          hint="The ground rules"
        />
      </section>

      <Button variant="outline" className="mt-4 h-11 w-full" onClick={() => void handleSignOut()}>
        <LogOut className="mr-2 h-4 w-4" /> Sign out
      </Button>
    </div>
  );
}
