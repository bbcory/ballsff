import { Link } from "@tanstack/react-router";
import { Check, ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { useActiveLeague } from "@/lib/active-league";
import { DynastyCrown } from "./dynasty-badge";

/** Header control for switching between the leagues you belong to. */
export function LeagueSwitcher() {
  const { leagues: all, activeLeague, switchLeague } = useActiveLeague();
  const [open, setOpen] = useState(false);
  const sport = activeLeague?.sport ?? "nfl";
  const leagues = all.filter((l) => (l.sport ?? "nfl") === sport);

  if (all.length === 0) return null;

  return (
    <div className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex h-8 w-full min-w-0 items-center gap-1 rounded-full border border-border bg-surface-2 px-2.5 text-[11px] font-semibold uppercase text-muted-foreground"
      >
        {activeLeague?.isDynasty && <DynastyCrown compact />}
        <span className="min-w-0 flex-1 truncate text-left">{activeLeague?.name ?? "League"}</span>
        <ChevronDown className="h-3 w-3 shrink-0" />
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-11 z-50 w-52 overflow-hidden rounded-xl border border-border bg-popover shadow-lg">
            {leagues.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  switchLeague(l.id);
                  setOpen(false);
                }}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm hover:bg-surface-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5"><span className="truncate">{l.name}</span>{l.isDynasty && <DynastyCrown compact />}</span>
                  <span className="block text-[10px] uppercase text-muted-foreground">
                    {l.isTest ? "Test league" : `${l.season} season`} · {l.role === "member" ? "member" : "commish"}
                  </span>
                </span>
                {activeLeague?.id === l.id && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
            <Link
              to="/leagues"
              search={{ sport } as never}
              onClick={() => setOpen(false)}
              className="flex w-full items-center gap-2 border-t border-border px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-surface-2"
            >
              <Plus className="h-4 w-4" /> Create or join a league
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
