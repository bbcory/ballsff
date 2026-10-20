import type { ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CloudRain, Home, Thermometer, Wind } from "lucide-react";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { Empty, Loading, ToolPage } from "@/components/lab/lab-ui";
import * as B from "@/lib/lab-boards";

export const Route = createFileRoute("/lab/weather")({
  head: () => ({
    meta: [
      { title: "Weather & Game Script — Lab | BB Sports" },
      { name: "description", content: "Kickoff forecast, lines and game-script flags for every NFL game this week." },
      { property: "og:title", content: "Weather & Game Script — Lab" },
      { property: "og:description", content: "Kickoff forecast, lines and game-script flags for every NFL game this week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WeatherPage,
});

function WeatherPage() {
  const lab = useLab();
  const intel = useLabIntel();
  if (lab.poolLoading || !lab.pool || intel.isLoading) return <Loading />;
  const data = intel.data ?? null;
  const flags = new Map(B.gameFlags(data).map((g) => [g.home, g.flags]));
  const wx = new Map((data?.weather ?? []).map((w) => [w.home, w]));
  const games = (data?.odds ?? []).map((o) => ({ ...o, w: wx.get(o.home) ?? null, flags: flags.get(o.home) ?? [] }));
  // Games with weather but no posted line yet still deserve a row.
  for (const w of data?.weather ?? []) {
    if (games.some((g) => g.home === w.home)) continue;
    const g = data?.games?.find((x) => x.week === data.week && x.home === w.home);
    games.push({ home: w.home, away: g?.away ?? "—", total: null, spreadHome: null, impliedHome: null, impliedAway: null, w, flags: [] });
  }
  games.sort((a, b) => b.flags.length - a.flags.length);
  const flagged = games.filter((g) => g.flags.length).length;

  return (
    <ToolPage
      title="Weather & script"
      blurb={`Week ${lab.pool.week}: kickoff forecast and lines for every game. Flagged: wind 15+ mph, 50%+ rain, 32°F or colder, or a 7+ point spread.`}
    >
      {!games.length ? (
        <Empty>No lines or forecasts posted for this week yet — forecasts open about two weeks before kickoff.</Empty>
      ) : (
        <>
          <p className="mb-3 text-xs text-muted-foreground">
            {flagged ? `${flagged} of ${games.length} games flagged` : `All ${games.length} games look neutral — no weather or blowout worries.`}
          </p>
          <div className="space-y-2">
            {games.map((g) => {
              const w = g.w;
              const cold = w && !w.dome && w.tempF !== null && w.tempF <= 32 ? [`${Math.round(w.tempF)}°F — cold hurts ball security and kicking`] : [];
              const all = [...g.flags, ...cold];
              const fav = g.spreadHome === null ? null : g.spreadHome < 0 ? g.home : g.spreadHome > 0 ? g.away : null;
              return (
                <article key={g.home} className={`panel p-3 ${all.length ? "border-warning/50" : ""}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">{g.away} @ {g.home}</h3>
                    <span className="num text-[11px] text-muted-foreground">
                      {g.spreadHome === null ? "No line yet" : `${fav ? `${fav} -${Math.abs(g.spreadHome)}` : "Pick'em"}${g.total !== null ? ` · O/U ${g.total}` : ""}`}
                    </span>
                  </div>
                  {g.impliedHome !== null && g.impliedAway !== null && (
                    <p className="num mt-0.5 text-[11px] text-muted-foreground">Implied: {g.away} {g.impliedAway} · {g.home} {g.impliedHome}</p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                    {!w ? (
                      <span className="rounded-md bg-surface-2 px-2 py-1 text-muted-foreground">Forecast not out yet</span>
                    ) : w.dome ? (
                      <span className="flex items-center gap-1 rounded-md bg-surface-2 px-2 py-1"><Home className="h-3 w-3" /> Dome — no weather impact</span>
                    ) : (
                      <>
                        <Pill icon={<Thermometer className="h-3 w-3" />} text={w.tempF === null ? "—" : `${Math.round(w.tempF)}°F`} hot={w.tempF !== null && w.tempF <= 32} />
                        <Pill icon={<Wind className="h-3 w-3" />} text={w.windMph === null ? "—" : `${Math.round(w.windMph)} mph`} hot={(w.windMph ?? 0) >= 15} />
                        <Pill icon={<CloudRain className="h-3 w-3" />} text={w.precipPct === null ? "—" : `${Math.round(w.precipPct)}% rain`} hot={(w.precipPct ?? 0) >= 50} />
                      </>
                    )}
                  </div>
                  {all.length > 0 && (
                    <ul className="mt-2 space-y-0.5 text-xs">
                      {all.map((f) => <li key={f} className="text-warning">• {f}</li>)}
                    </ul>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </ToolPage>
  );
}

function Pill({ icon, text, hot }: { icon: ReactNode; text: string; hot: boolean }) {
  return (
    <span className={`num flex items-center gap-1 rounded-md px-2 py-1 ${hot ? "bg-warning/15 text-warning" : "bg-surface-2"}`}>
      {icon} {text}
    </span>
  );
}
