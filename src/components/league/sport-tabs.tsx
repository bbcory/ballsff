import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useActiveLeague } from "@/lib/active-league";
import { FANTASY_SPORTS, type FantasySport } from "@/lib/fantasy-sports";

const TABS: FantasySport[] = ["nfl", "nba"];

/** Football | Basketball switch at the top of Fantasy. Jumps to your first league in that sport. */
export function SportTabs() {
  const { leagues, activeLeague, switchLeague } = useActiveLeague();
  const navigate = useNavigate();
  const loc = useRouterState({ select: (st) => ({ path: st.location.pathname, sport: (st.location.search as { sport?: string }).sport }) });
  const current = loc.path === "/leagues" && loc.sport === "nba" ? "nba" : (activeLeague?.sport ?? "nfl");

  if (leagues.length === 0) return null;

  return (
    <div className="flex gap-1 border-b border-border/60 bg-background px-3 py-1.5">
      {TABS.map((sport) => {
        const on = sport === current;
        const count = leagues.filter((l) => (l.sport ?? "nfl") === sport).length;
        return (
          <button
            key={sport}
            type="button"
            onClick={() => {
              if (on) return;
              const first = leagues.find((l) => (l.sport ?? "nfl") === sport);
              if (first) switchLeague(first.id);
              else void navigate({ to: "/leagues", search: { sport } as never });
            }}
            className={`flex h-7 items-center gap-1 rounded-full px-3 text-[11px] font-semibold uppercase ${
              on ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
            }`}
          >
            {FANTASY_SPORTS[sport].label}
            {count > 0 && !on && <span className="text-[9px] opacity-70">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
