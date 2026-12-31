import { useState } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { useGameday } from "@/components/gameday/app";
import { FriendsTab } from "@/components/gameday/friends";
import { Page } from "@/components/rebuild/app/frame";
import { APP_NAME } from "@/lib/app-config";
import { useRebuildAccess } from "@/lib/rebuild-flag";

/**
 * Where a friend's Gameday invite lands. No access wall on purpose: while Rebuild is hidden, someone
 * invited still has to be able to open this and join with the code. What they can do is decided on the
 * server (lib/gameday/gameday.functions.ts): join that one game, nothing else.
 */
export const Route = createFileRoute("/rebuild/online")({
  validateSearch: (s: Record<string, unknown>): { code?: string; sport?: "nba" } => {
    const code = typeof s["code"] === "string" ? s["code"].toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) : "";
    return { ...(code ? { code } : {}), ...(s["sport"] === "nba" ? { sport: "nba" as const } : {}) };
  },
  head: () => ({ meta: [{ title: `Gameday | ${APP_NAME}` }, { name: "robots", content: "noindex" }] }),
  component: OnlinePage,
});

function OnlinePage() {
  const { code, sport } = Route.useSearch();
  const { allowed } = useRebuildAccess();
  const navigate = useNavigate();
  const [k, setK] = useState<string | undefined>(sport);
  const g = useGameday({ sport: k, onSport: setK, onTab: () => undefined });
  // Someone here on an invite, before Rebuild is open to them, goes back to BB Sports.
  const back = () => void (allowed ? navigate({ to: "/rebuild", search: { at: "gameday" } }) : navigate({ to: "/" }));
  return (
    <div className="rebuild gmd min-h-[100dvh]">
      {g.here && (
        <Page title="Play a friend" onBack={back}>
          {/* (New look: somebody who reloaded in the middle of the game is shown the way back to it.) */}
          {arcadeOn() && !g.error && g.notices}
          <FriendsTab key={code ?? ""} sport={g.sport} setSport={g.setSport} signedIn={g.signedIn} canMake={!!g.home?.canMake} code={code} busy={g.busy} error={g.error} onSignIn={g.signIn} onJoin={g.join} onMake={g.make} />
        </Page>
      )}
      {g.overlays}
    </div>
  );
}
