import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";

import { GamedayApp, type GamedayTab } from "@/components/gameday/app";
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
  const go = (g: GamedayTab) => void navigate({ to: "/rebuild", search: { at: "gameday", ...(g === "play" ? {} : { g }) } });
  return <GamedayApp tab="friends" sport={k} code={code} guest={!allowed} onTab={(g) => (g === "friends" ? undefined : go(g))} onSport={setK} />;
}
