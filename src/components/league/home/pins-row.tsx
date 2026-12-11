/**
 * Home: your pinned League screens as one row of gold chips (rework phase 2, Dec 11, 2026). One
 * row only: more than four scroll sideways, so Home never gets taller. The last chip opens the
 * League menu.
 */
import { Link } from "@tanstack/react-router";
import { LayoutGrid } from "lucide-react";

import { pinnedItems } from "@/lib/league-pins";
import { useLeaguePins } from "@/components/league/league-menu-shared";
import { OPEN_MENU_EVENT } from "@/components/league/walkthrough";

export function PinsRow() {
  const { sections, pins } = useLeaguePins();
  const items = pinnedItems(pins, sections);
  if (!items.length) return null;
  return (
    <nav aria-label="Your pinned league screens" className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => (
        <Link key={item.key} to={item.to} {...(item.search ? { search: item.search as never } : {})} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-primary/40 bg-primary/10 px-3 text-[12px] font-semibold active:bg-primary/20">
          <item.icon className="h-3.5 w-3.5 text-primary" />{item.label}
        </Link>
      ))}
      <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN_MENU_EVENT))} className="flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 text-[12px] font-semibold text-muted-foreground">
        <LayoutGrid className="h-3.5 w-3.5" />All
      </button>
    </nav>
  );
}
