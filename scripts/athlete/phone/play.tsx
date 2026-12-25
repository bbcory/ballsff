// A real game against the computer on the phone page: pick two teams and play, with the arcade look and the arcade rules.
// The same screens Gameday uses (solo.tsx), without the app round them: nobody is signed in and nothing is sent anywhere.
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Solo } from "@/components/gameday/solo";
type Sport = "nba" | "nfl";
type Team = { ab: string; name: string; c: string };
type Kind = "cpu" | "practice" | "how";
const FILE = { nba: "/rebuild-data/nba.v1.json", nfl: "/rebuild-data/nfl.v7.json" };
const big = { padding: "18px", borderRadius: 18, border: 0, background: "#e8543a", color: "#fff", font: "700 19px system-ui", width: "100%" } as const;
const dim = { ...big, background: "#171c27" };
function Screen({ sport }: { sport: Sport }) {
  const [teams, setTeams] = useState<Team[]>([]);
  const [mine, setMine] = useState<number | null>(null);
  const [foe, setFoe] = useState<number | null>(null);
  const [on, setOn] = useState<Kind | null>(null);
  useEffect(() => void fetch(FILE[sport]).then((r) => r.json()).then((p) => setTeams(p.teams.map((t: Record<string, string>) => ({ ab: t["ab"]!, name: t["nick"] ?? t["n"] ?? t["ab"], c: t["c"] ?? "#333" })))), [sport]);
  if (on && mine !== null) return <Solo start={(on === "how" ? { kind: "how", sport } : { kind: on, sport, team: mine, foe: foe ?? (mine + 1) % teams.length }) as never} onClose={() => setOn(null)} onPractice={() => setOn("practice")} />;
  const step = mine === null ? "Your team" : foe === null ? "Who are you playing?" : "Ready";
  return (
    <main style={{ position: "fixed", inset: 0, overflow: "auto", boxSizing: "border-box", padding: "calc(env(safe-area-inset-top) + 16px) 16px 32px", font: "600 16px system-ui", color: "#fff", background: "#0d1020" }}>
      <a href="/" style={{ color: "#aab2cc", textDecoration: "none" }}>Back</a>
      <h1 style={{ font: "800 26px system-ui", margin: "10px 0 14px" }}>{step}</h1>
      {mine !== null && foe !== null ? (
        <div style={{ display: "grid", gap: 12, maxWidth: 460 }}>
          <p style={{ margin: 0, fontSize: 20 }}>{teams[mine]!.name} against {teams[foe]!.name}</p>
          <button type="button" style={big} onClick={() => setOn("cpu")}>Play the game</button>
          <button type="button" style={dim} onClick={() => setOn("practice")}>Practice first</button>
          <button type="button" style={dim} onClick={() => setOn("how")}>How to play</button>
          <button type="button" style={dim} onClick={() => (setMine(null), setFoe(null))}>Other teams</button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fill, minmax(104px, 1fr))" }}>
          {teams.map((t, i) => (
            <button key={t.ab} type="button" disabled={i === mine} onClick={() => (mine === null ? setMine(i) : setFoe(i))} style={{ padding: "14px 6px", borderRadius: 14, border: `2px solid ${t.c}`, background: "#171c27", color: "#fff", font: "700 15px system-ui", opacity: i === mine ? 0.35 : 1 }}>{t.name}</button>
          ))}
        </div>
      )}
    </main>
  );
}
export function Play({ sport }: { sport: Sport }) {
  const [router] = useState(() => createRouter({ routeTree: createRootRoute({ component: () => <Screen sport={sport} /> }), history: createMemoryHistory({ initialEntries: ["/"] }) }));
  const [q] = useState(() => new QueryClient());
  return <QueryClientProvider client={q}><RouterProvider router={router as never} /></QueryClientProvider>;
}
