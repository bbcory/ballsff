/**
 * Scouting: the incoming class, months before the draft.
 *
 * - Mock: the BB mock draft, one edition a month per sport, with the fantasy
 *   read on every landing spot and who moved since last month.
 * - Board: every prospect, his mock slot, projected rookie pick and college numbers.
 * - Class: how this class compares with recent ones.
 * - My team (dynasty leagues): what the class means for your roster. Your picks,
 *   who's there, where you're thin, and whether losing helps.
 *
 * Same scouting-desk look as the Draft Desk. The first three tabs work signed out.
 */
import { createFileRoute } from "@tanstack/react-router";

import { ScoutingScreen } from "@/components/draft-night/scouting-screen";
import { APP_NAME } from "@/lib/app-config";
import { isScoutSport, type ScoutSport } from "@/lib/scouting";

// Path cast: the generated route list picks this file up on the next build.
export const Route = createFileRoute("/scouting")({
  validateSearch: (s: Record<string, unknown>): { sport?: ScoutSport; league?: string; tab?: "rookie-mock" } => ({
    ...(s["tab"] === "rookie-mock" ? { tab: "rookie-mock" as const } : {}),
    ...(isScoutSport(s["sport"]) ? { sport: s["sport"] } : {}),
    ...(typeof s["league"] === "string" && /^[0-9a-f-]{36}$/i.test(s["league"]) ? { league: s["league"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: `Scouting | ${APP_NAME}` },
      { name: "description", content: "A new mock draft every month, the incoming rookie class rated against recent ones, and what it means for your dynasty team." },
    ],
  }),
  component: ScoutingPage,
});

function ScoutingPage() {
  return <ScoutingScreen mode="dynasty" />;
}
