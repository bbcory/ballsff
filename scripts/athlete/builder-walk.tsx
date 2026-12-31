// The real builder screens, for walking through them: builder-walk.html?arcade=1&sport=nba|nfl[&later=1]
// Without later: making a player from the first screen. later=1: a 22-year-old with points, raises and badge points to spend, on his Player page.
// Driven by scripts/career-review/walk.ts.
import "@/styles.css";
import { useState } from "react";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ConfirmHost } from "@/components/confirm-host";
import { CareerApp } from "@/components/career/career-app";
import { CreatePlayer } from "@/components/career/create";
import { OpenCreate } from "@/components/career/open-create";
import type { CareerPlayer, CareerSport } from "@/lib/career/contract";
import { newCareer } from "@/lib/career/core";
import { loadKit } from "@/lib/career/kit";
import { blankBuild } from "@/lib/career/math";
import { pieOf } from "@/lib/career/pie";
import { cardOf, deleteCareer, writeCareer } from "@/lib/career/store";

// As the app has it unless a person picks otherwise (appearance.ts): without this the buttons are drawn blue here, gold for players.
document.documentElement.dataset.design = "premium";
const q = new URLSearchParams(location.search);
const sport = (q.get("sport") ?? "nba") as CareerSport;
localStorage.setItem("bb-career-toured", "1");
localStorage.setItem("bb-career-sport", sport);
const kit = (await loadKit(sport))!;
const none = () => undefined;
await deleteCareer(sport, 0);
if (q.get("later")) {
  const pos = sport === "nba" ? "SG" : "WR", t = kit.engine.tables[pos]!;
  const build = t.fill(blankBuild(t, undefined, pieOf(t, t.pies.sets.skill[1]!, t.pies.sets.body[4]!)));
  const look = { skin: "#8d5a3c", head: "a", face: {}, hair: { style: "short", color: "#15110f" }, beard: { style: "goatee", color: "#15110f" }, shape: {}, tattoos: {} };
  const s = newCareer(kit, sport, 0, { first: "Jay", last: "Rivers", num: "7", town: "Akron", origin: kit.world.origins[0]!.id, build, look: look as never, gear: { home: {} } }, 2026, 7, 1);
  const badges = Object.fromEntries(kit.engine.badges.filter((d) => d.kind === "skill").map((d) => [d.id, { xp: 60, tier: 0 }])) as CareerPlayer["badges"];
  const player: CareerPlayer = { ...s.player, age: 22, now: { ...s.player.now, ...t.start(build, 22) }, points: 5, breaks: 2, badges };
  const save = { ...s, player };
  await writeCareer(save, cardOf(kit, save, 74));
}
function Walk() {
  const [made, setMade] = useState(!!q.get("later"));
  if (made) return <CareerApp sport={sport} slot={0} view="player" go={none} onExit={none} />;
  // open=1: the open builder, what New career opens with the new look on.
  if (q.get("open")) return <OpenCreate kit={kit} sport={sport} slot={0} onBack={none} onDone={(s) => void writeCareer(s, cardOf(kit, s, 56)).then(() => setMade(true))} {...(q.get("pos") ? { from: q.get("pos") as never } : {})} />;
  return <CreatePlayer kit={kit} sport={sport} slot={0} onBack={none} onDone={(s) => void writeCareer(s, cardOf(kit, s, 56)).then(() => setMade(true))} />;
}
const root = createRootRoute({ component: Walk });
const router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(
  <QueryClientProvider client={new QueryClient()}>
    <RouterProvider router={router as never} />
    <ConfirmHost />
  </QueryClientProvider>,
);
document.title = "up";
