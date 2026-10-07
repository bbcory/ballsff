import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useActiveLeague } from "@/lib/active-league";
import { FANTASY_SPORT_ORDER, FANTASY_SPORTS, isFantasySport, leagueAbbr, type FantasySport } from "@/lib/fantasy-sports";
import { LeagueSwitcher } from "@/components/league/league-switcher";
import { Button } from "@/components/ui/button";

const TABS = FANTASY_SPORT_ORDER.filter((sport) => FANTASY_SPORTS[sport].available);

/** Football | Basketball switch at the top of Fantasy. Opens your most recent league in that sport, or that sport's start screen. */
export function SportTabs() {
  const { leagues, activeLeague, switchLeague } = useActiveLeague();
  const navigate = useNavigate();
  const loc = useRouterState({ select: (st) => ({ path: st.location.pathname, sport: (st.location.search as { sport?: string }).sport }) });
  const onStart = loc.path === "/leagues" && isFantasySport(loc.sport);
  const current: FantasySport = onStart ? (loc.sport as FantasySport) : (activeLeague?.sport ?? "nfl");


  function go(sport: FantasySport) {
    const mine = leagues.filter((l) => (l.sport ?? "nfl") === sport);
    if (mine.length === 0) {
      void navigate({ to: "/leagues", search: { sport } as never });
      return;
    }
    const remembered = typeof window !== "undefined" ? window.localStorage.getItem(`bb-active-league-${sport}`) : null;
    const pick = mine.find((l) => l.id === remembered) ?? (activeLeague && mine.find((l) => l.id === activeLeague.id)) ?? mine.find((l) => !l.isTest) ?? mine[0];
    if (!pick) return;
    if (activeLeague?.id !== pick.id) switchLeague(pick.id);
    void navigate({ to: "/" });
  }

  return (
    <div className="flex min-w-0 flex-col gap-1.5 border-b border-border/60 bg-background px-3 py-1.5 sm:flex-row sm:items-center">
      <div role="tablist" aria-label="Fantasy sport" className="flex min-w-0 gap-1 overflow-x-auto overscroll-x-contain sm:flex-1">
        {TABS.map((sport) => {
          const on = sport === current;
          const count = leagues.filter((l) => (l.sport ?? "nfl") === sport).length;
          return (
            <Button
              key={sport}
              role="tab"
              aria-selected={on}
              aria-label={FANTASY_SPORTS[sport].label}
              variant="ghost"
              type="button"
              onClick={() => {
                if (on && !onStart) return;
                go(sport);
              }}
              className={`flex h-8 shrink-0 items-center gap-1 rounded-md px-3 text-[11px] font-semibold uppercase ${
                on ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"
              }`}
            >
              {leagueAbbr(sport)}
              {count > 0 && !on && <span className="text-[9px] opacity-70">{count}</span>}
            </Button>
          );
        })}
      </div>
      <div className="min-w-0 sm:ml-auto sm:w-44 sm:shrink-0">
        {(!onStart || activeLeague?.sport === current) && <LeagueSwitcher />}
      </div>
    </div>
  );
}
