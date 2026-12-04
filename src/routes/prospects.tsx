/**
 * Prospects: the Rookie Research Center (plan: Claude doc "BB Sports — Rookie Research
 * Center Plan"). Phase 2: Home, Board and the prospect page. Site admin only until the
 * `prospects_live` switch is on; the screen is components/prospects/prospects-screen.tsx.
 */
import { createFileRoute } from "@tanstack/react-router";

import { ProspectsScreen, type ProspectsSearch } from "@/components/prospects/prospects-screen";
import { APP_NAME } from "@/lib/app-config";
import { PROSPECT_SPORTS, type ProspectSport } from "@/lib/prospects";

export const Route = createFileRoute("/prospects")({
  validateSearch: (s: Record<string, unknown>): ProspectsSearch => ({
    ...((PROSPECT_SPORTS as readonly string[]).includes(String(s["sport"])) && s["sport"] !== "nfl" ? { sport: s["sport"] as ProspectSport } : {}),
    ...(s["tab"] === "board" || s["tab"] === "mock" || s["tab"] === "past" || s["tab"] === "stock" || s["tab"] === "mine" ? { tab: s["tab"] } : {}),
    ...(typeof s["p"] === "string" && /^[0-9a-f-]{36}$/i.test(s["p"]) ? { p: s["p"] } : {}),
    ...(typeof s["vs"] === "string" && /^[0-9a-f-]{36}$/i.test(s["vs"]) ? { vs: s["vs"] } : {}),
    ...(Number(s["year"]) >= 2015 && Number(s["year"]) <= 2100 ? { year: Math.round(Number(s["year"])) } : {}),
    ...(typeof s["pos"] === "string" && /^[A-Za-z]{1,6}$/.test(s["pos"]) ? { pos: s["pos"].toUpperCase() } : {}),
  }),
  head: () => ({
    meta: [
      { title: `Prospects | ${APP_NAME}` },
      { name: "description", content: "Research every draft prospect: college stats, game logs, board rank, mock draft slot and news." },
      { property: "og:title", content: `Prospects | ${APP_NAME}` },
      { property: "og:description", content: "Research every draft prospect: college stats, game logs, board rank, mock draft slot and news." },
    ],
  }),
  component: ProspectsScreen,
});
