import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { RebuildBar } from "@/components/rebuild/app/bar";
import { JumpOnline } from "@/components/rebuild/gameday/online";
import { NbaOnline } from "@/components/rebuild/nba/gameday/online";
import { APP_NAME } from "@/lib/app-config";

/**
 * Jump In online (Rebuild, admin testing). This screen does not use
 * RebuildShell's admin wall on purpose: a friend the admin invites has to be
 * able to open it and join with the code. Everything an invited player can
 * do is decided on the server (lib/jump-online.functions.ts): join that one
 * room, nothing else.
 */
export const Route = createFileRoute("/rebuild/online")({
  validateSearch: (s: Record<string, unknown>): { code?: string; do?: "quick" | "invite"; sport?: "nba" } => {
    const code = typeof s["code"] === "string" ? s["code"].toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) : "";
    const act = s["do"] === "quick" || s["do"] === "invite" ? s["do"] : undefined;
    // Basketball's online games (Rebuild NBA Gameday) share this address: ?sport=nba.
    return { ...(code ? { code } : {}), ...(act ? { do: act } : {}), ...(s["sport"] === "nba" ? { sport: "nba" as const } : {}) };
  },
  head: () => ({ meta: [{ title: `Jump In online | ${APP_NAME}` }, { name: "robots", content: "noindex" }] }),
  component: OnlinePage,
});

function OnlinePage() {
  const { code, do: act, sport } = Route.useSearch();
  const navigate = useNavigate();
  return (
    <div className="rebuild flex min-h-[100dvh] flex-col">
      <div className="sticky top-0 z-40">
        <RebuildBar title={sport === "nba" ? "Basketball online" : "Jump In online"} subtitle="Head to head" onBack={() => void navigate({ to: "/rebuild", search: { at: "jump", sport: sport ?? "nfl" } })} />
      </div>
      <main className="mx-auto box-border w-full max-w-xl flex-1 px-3 pb-[calc(2rem+var(--safe-bottom,0px))] pt-3">
        {sport === "nba" ? <NbaOnline code={code} /> : <JumpOnline code={code} auto={act} onAutoDone={() => void navigate({ to: "/rebuild/online", search: code ? { code } : {}, replace: true })} />}
      </main>
    </div>
  );
}
