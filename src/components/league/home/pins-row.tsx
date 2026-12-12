/**
 * Home: your pinned League screens (rework phase 2; second pass Dec 11, 2026 after Cory's review:
 * "not a fan of having to scroll the little pins, make them smaller to cleanly fit"). No sideways
 * scrolling: small icon-over-name tiles in an even grid. Up to five pins plus "All" sit on one
 * line; six to eight pins split evenly over two lines. Names use a short form so they never clip.
 */
import { Link } from "@tanstack/react-router";
import { LayoutGrid } from "lucide-react";

import { pinnedItems } from "@/lib/league-pins";
import { useLeaguePins } from "@/components/league/league-menu-shared";
import { OPEN_MENU_EVENT } from "@/components/league/walkthrough";

/** Short names for the small tiles. Anything not listed uses its menu name. */
const SHORT: Record<string, string> = {
  commish: "Commish", "fantasy-stats": "Stats", "league-settings": "Settings", "dynasty-rankings": "Dyn Ranks", "position-ranks": "Pos Ranks", "roster-value": "Value", "pick-race": "1.01 Race",
  rosters: "Rosters", notifications: "Alerts", superlatives: "Awards", "draft-recap": "Recap", "draft-order": "Order", "dynasty-mock": "Dyn Mock", "mock-draft": "Solo Mock",
  "live-draft": "Live Mock", draft: "Draft", dynasty: "Dynasty HQ", leagues: "Leagues", safety: "Safety", formulas: "Numbers", rankings: "Power", snapshot: "Snapshot",
};
const TILE = "flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-1 rounded-xl border px-1 py-1.5 text-center";

export function PinsRow() {
  const { sections, pins } = useLeaguePins();
  const items = pinnedItems(pins, sections);
  if (!items.length) return null;
  const count = items.length + 1;
  const cols = count <= 6 ? count : Math.ceil(count / 2);
  return (
    <nav aria-label="Your pinned league screens" className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {items.map((item) => (
        <Link key={item.key} to={item.to} {...(item.search ? { search: item.search as never } : {})} className={`${TILE} border-primary/40 bg-primary/10 active:bg-primary/20`}>
          <item.icon className="h-4 w-4 shrink-0 text-primary" />
          <span className="w-full truncate text-[10px] font-semibold leading-none">{SHORT[item.key] ?? item.label}</span>
        </Link>
      ))}
      <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_MENU_EVENT))} className={`${TILE} border-border bg-surface-2 text-muted-foreground`}>
        <LayoutGrid className="h-4 w-4 shrink-0" />
        <span className="w-full truncate text-[10px] font-semibold leading-none">All</span>
      </button>
    </nav>
  );
}
