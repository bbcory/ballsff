import "../../src/styles.css";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRootRouteWithContext, createRoute, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { Toaster } from "sonner";
import { startPersisting } from "@/lib/persist-cache";
const L = "00000000-0000-0000-0000-00000000000a";
const q = new URLSearchParams(location.search);
const saveMs = Number(q.get("save") ?? 1500);
const slots = ["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "FLEX", "SUPERFLEX", "K", "DEF", ...Array(12).fill("BN"), "IR", "IR"] as string[];
const pos = ["QB", "RB", "RB", "WR", "WR", "TE", "RB", "WR", "QB", "K", "DEF", "WR", "RB", "WR", "RB", "TE", "WR", "RB", "QB", "WR", "RB", "WR", "TE", null, null];
const mk = (p: string | null, i: number) => p && ({
  id: `p${i}`, name: `Player Number${i}`, position: p, nflTeam: "CIN", injury: "", headshot: null, rank: i, points: 0, projected: 18 - i * 0.5, liveProjected: 18 - i * 0.5, gameStatus: "pre", period: 0, clock: "", opponent: "BAL",
  matchupGrade: null, matchupDetail: null, projectionSource: "app", projectionUpdatedAt: null, statLine: "", stats: {}, isRedZone: false, isStale: false, hasPossession: false, gameScore: "", kickoff: new Date(Date.now() + 4e6).toISOString(),
});
let seats = slots.map((slot, i) => ({ slotId: `s${i}`, slot, index: i, player: mk(pos[i] ?? null, i) }));
const team = () => ({ lineupId: "lu", season: 2026, week: 16, status: "open", team: { id: "t1", name: "Chasin Flowers", logo_url: null }, slots: seats, unassigned: [], actual: 0, projected: 130, liveProjected: 130, yetToPlay: 11, inPlay: 0, emptyStarters: 0, live: q.has("live"), liveStale: false, liveSyncedAt: new Date().toISOString(), refreshing: false, n: Math.random() });
const info = { week: 16, weeks: 17, first: 1, season: 2026 };
const w = globalThis as unknown as { __srv: (n: string, a: { data?: Record<string, unknown> }) => Promise<unknown>; __calls: { n: string; at: number }[] };
w.__calls = []; (globalThis as never as { __seats: () => string }).__seats = () => seats.map((s) => s.player?.id ?? "-").join(",");
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
w.__srv = async (n, a) => {
  w.__calls.push({ n, at: performance.now() });
  switch (n) {
    case "myTeamOpen": await wait(100); return { teamId: "t1", info, teamWeek: team() };
    case "teamWeek": await wait(300); return team();
    case "leagueBundle": return { role: "member", myTeamId: "t1", teams: [{ id: "t1", name: "Chasin Flowers" }, { id: "t2", name: "Other" }] };
    case "leagueWeekInfo": return info;
    case "leagueSettings": return { settings: { schedule: {}, waivers: { ir_rule: "out" } } };
    case "leagueWatchlist": return { tradeBlock: [] };
    case "saveTeamLineup": {
      await wait(saveMs);
      const nth = w.__calls.filter((c) => c.n === "saveTeamLineup").length;
      if (q.has("fail") || q.get("failnth") === String(nth)) throw new Error("Players cannot move after their NFL game starts.");
      const people = new Map(seats.flatMap((s) => (s.player ? [[s.player.id, s.player]] : [])));
      const as = new Map((a.data!["assignments"] as { slotId: string; playerId: string | null }[]).map((x) => [x.slotId, x.playerId]));
      seats = seats.map((s) => ({ ...s, player: people.get(as.get(s.slotId) ?? "") ?? null }));
      return { ok: true };
    }
    default: return new Promise(() => {});
  }
};
if (q.has("quick")) localStorage.setItem("bb-speed-switches", JSON.stringify({ modes: { quickSaves: "everyone" }, admin: false })); else localStorage.removeItem("bb-speed-switches");
const qc = new QueryClient(); (globalThis as never as { __qc: unknown }).__qc = qc;
void (async () => {
  const { Route } = await import("../../src/routes/_league/roster");
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: () => <><Outlet /><Toaster /></> });
  const lg = createRoute({ getParentRoute: () => root, id: "_league", component: () => <main className="mx-auto max-w-md px-3 pt-3"><Outlet /></main> });
  const mine = (Route as never as { update: (o: unknown) => never }).update({ id: "/roster", path: "/roster", getParentRoute: () => lg });
  const router = createRouter({ routeTree: root.addChildren([lg.addChildren([mine])]), history: createMemoryHistory({ initialEntries: ["/roster"] }), context: { queryClient: qc } });
  if (q.has("persist")) startPersisting(qc, "u1");
  createRoot(document.getElementById("root")!).render(<QueryClientProvider client={qc}><RouterProvider router={router as never} /></QueryClientProvider>);
})();
