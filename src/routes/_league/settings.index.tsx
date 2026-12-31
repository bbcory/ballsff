import { ShowMeAgain } from "@/components/walkthrough/show-again";
import { ArcadeSwitch } from "@/components/admin/arcade-switch";
import { GameSound } from "@/components/account/game-sound";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  ChevronRight,
  Compass,
  FileText,
  LifeBuoy,
  LogOut,
  MessageSquareHeart,
  Radio,
  User,
} from "lucide-react";

import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { getCreatorAccess } from "@/lib/creator.functions";
import { AppearanceEditor } from "@/components/account/appearance-editor";

export const Route = createFileRoute("/_league/settings/")({
  head: () => ({
    meta: [
      { title: "Settings — BB Sports" },
      {
        name: "description",
        content: "Account, team, notifications and league preferences for BB Sports.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
  const { profile, signOut, isSiteAdmin, isCreator, user } = useAuth();
  const studioAccess = useQuery({ queryKey: ["creator-access", user?.id], queryFn: () => getCreatorAccess(), enabled: Boolean(user), staleTime: 0 });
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
        {(isSiteAdmin || isCreator || studioAccess.data) && <Row to="/admin/creator" icon={<Radio className="h-5 w-5" />} title="Creator Studio" hint="Your stream desk and social content" />}
        <Row to="/ask" icon={<MessageSquareHeart className="h-5 w-5" />} title="Ask BB Sports" hint="Send a Start/Sit, trade or lineup for stream review" />
        {!scoresMode && <Row
          to="/profile"
          icon={<User className="h-5 w-5" />}
          title="Account and profile"
          hint="Display name, password, delete account"
        />}
        <Row
          to={scoresMode ? "/live/settings/notifications" : "/settings/notifications"}
          icon={<Bell className="h-5 w-5" />}
          title="Notifications"
          hint="Trades, waivers, chat, draft and quiet hours"
        />
      </section>

      <ArcadeSwitch className="mt-4" />

      <ShowMeAgain />

      <GameSound className="mt-4" />

      <section className="panel mt-4 p-4">
        <div className="mb-3 flex items-center gap-2"><Compass className="h-5 w-5 text-primary" /><div><h2 className="text-sm font-semibold">Appearance</h2><p className="text-[11px] text-muted-foreground">Shared across Fantasy and Scores</p></div></div>
        <AppearanceEditor />
      </section>

      <section className="panel mt-4 overflow-hidden p-0">
        <Row
          to="/feedback?from=/settings"
          icon={<MessageSquareHeart className="h-5 w-5" />}
          title="Send feedback"
          hint="Report a bug, share an idea or rate the app"
        />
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
