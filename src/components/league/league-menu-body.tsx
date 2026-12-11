/**
 * The body of the League menu (rework phases 1-2, Dec 11, 2026): a search box, your pins as gold
 * tiles, then every screen in shorter rows with a star to pin it. Sections you rarely need start
 * closed. Typing in the search box swaps the list for the matches.
 */
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft, ChevronRight, Search, Star, X } from "lucide-react";
import { toast } from "sonner";

import { pinnedItems, searchMenu } from "@/lib/league-pins";
import { useLeaguePins } from "@/components/league/league-menu-shared";
import { ThisWeekTiles } from "@/components/league/league-pulse";

type Item = ReturnType<typeof useLeaguePins>["sections"][number]["items"][number];
const linkProps = (item: Item) => (item.search ? { search: item.search as never, activeOptions: { includeSearch: true } } : {});

export function LeagueMenuBody() {
  const { sections, pins, toggle, move } = useLeaguePins();
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState(false);
  const pinned = pinnedItems(pins, sections);
  const hits = q.trim() ? searchMenu(sections, q) : null;
  const pin = (key: string) => { const err = toggle(key); if (err) toast.error(err); };

  const row = (item: Item) => {
    const on = pins.includes(item.key);
    return (
      <div key={`${item.to}-${item.label}`} className="flex items-center gap-1">
        <Link to={item.to} {...linkProps(item)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2 py-1.5 transition-colors active:bg-surface-2" activeProps={{ className: "bg-surface-2 ring-1 ring-primary/30" }}>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface-2"><item.icon className="h-3.5 w-3.5 text-primary" /></span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium text-foreground">{item.label}</span>
            {item.hint && <span className="block truncate text-[11px] text-muted-foreground">{item.hint}</span>}
          </span>
        </Link>
        <button type="button" aria-label={on ? `Unpin ${item.label}` : `Pin ${item.label}`} aria-pressed={on} onClick={() => pin(item.key)} className="grid h-10 w-10 shrink-0 place-items-center rounded-lg active:bg-surface-2">
          <Star className={`h-4 w-4 ${on ? "text-primary" : "text-muted-foreground/50"}`} fill={on ? "currentColor" : "none"} />
        </button>
      </div>
    );
  };

  return (
    <div className="mt-3 space-y-4">
      <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a screen: trade, 1.01, cap…" aria-label="Search the league menu" autoCapitalize="none" autoCorrect="off" className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground" />
        {q && <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="grid h-8 w-8 place-items-center"><X className="h-4 w-4 text-muted-foreground" /></button>}
      </label>

      {hits ? (
        <div>
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{hits.length ? `${hits.length} match${hits.length === 1 ? "" : "es"}` : "No matches"}</p>
          {hits.length ? <div className="space-y-0.5">{hits.map(row)}</div> : <p className="px-1 text-[12px] text-muted-foreground">Nothing in this league's menu matches "{q.trim()}". Try one word, like "trade" or "draft".</p>}
        </div>
      ) : (
        <>
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">Your pins</p>
              {pinned.length > 1 && <button type="button" onClick={() => setEditing(!editing)} className="text-[11px] font-semibold text-muted-foreground">{editing ? "Done" : "Reorder"}</button>}
            </div>
            {pinned.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border px-3 py-3 text-[12px] text-muted-foreground">Nothing pinned. Tap the star beside any screen below and it stays up here and on Home.</p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {pinned.map((item, i) => editing ? (
                  <div key={item.key} className="flex min-h-14 items-center gap-1 rounded-xl border border-primary/40 bg-primary/10 px-1.5">
                    <button type="button" aria-label={`Move ${item.label} earlier`} disabled={i === 0} onClick={() => move(item.key, -1)} className="grid h-9 w-7 place-items-center disabled:opacity-25"><ChevronLeft className="h-4 w-4" /></button>
                    <span className="min-w-0 flex-1 truncate text-center text-[12px] font-semibold">{item.label}</span>
                    <button type="button" aria-label={`Move ${item.label} later`} disabled={i === pinned.length - 1} onClick={() => move(item.key, 1)} className="grid h-9 w-7 place-items-center disabled:opacity-25"><ChevronRight className="h-4 w-4" /></button>
                  </div>
                ) : (
                  <Link key={item.key} to={item.to} {...linkProps(item)} className="flex min-h-14 items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-2.5 active:bg-primary/20">
                    <item.icon className="h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0 truncate text-[13px] font-semibold">{item.label}</span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <ThisWeekTiles />

          {sections.map((section) => {
            const closed = section.collapsed || section.label === "Your account";
            return closed ? (
              <details key={section.label} className="group">
                <summary className="mb-1 flex min-h-9 cursor-pointer list-none items-center justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground [&::-webkit-details-marker]:hidden">
                  {section.label}
                  <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
                </summary>
                <div className="space-y-0.5">{section.items.map(row)}</div>
              </details>
            ) : (
              <div key={section.label}>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{section.label}</p>
                <div className="space-y-0.5">{section.items.map(row)}</div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}
