/**
 * Search box for every admin setting (top of admin pages and the shield menu).
 * Loose matching (typos, other wording) comes from lib/admin-search.ts; picking a
 * result opens the page, opens the section/sheet/tab it's in and outlines it.
 */
import { useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronRight, Search, X } from "lucide-react";
import { prepare, searchAdmin, type AdminSearchEntry } from "@/lib/admin-search";
import { ADMIN_SEARCH_INDEX } from "@/lib/admin-search-index";
import { setAdminIntent } from "@/lib/admin-intent";

const PREPARED = prepare(ADMIN_SEARCH_INDEX);

export function AdminSearch({ onPicked, autoFocus = false, className = "" }: { onPicked?: () => void; autoFocus?: boolean; className?: string }) {
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const hits = useMemo(() => (q.trim().length >= 2 ? searchAdmin(PREPARED, q, 10) : []), [q]);

  const go = (e: AdminSearchEntry) => {
    setAdminIntent({ open: e.open, find: e.find });
    setQ("");
    inputRef.current?.blur();
    onPicked?.();
    void navigate({ to: e.to as never, ...(e.search ? { search: e.search as never } : {}) });
  };

  return (
    <div data-admin-search className={`relative ${className}`}>
      <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 focus-within:border-primary">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input
          ref={inputRef}
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && hits[0]) { e.preventDefault(); go(hits[0].entry); }
            if (e.key === "Escape") setQ("");
          }}
          placeholder="Search every admin setting"
          aria-label="Search admin settings"
          enterKeyHint="search"
          className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
        />
        {q && <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="text-muted-foreground"><X className="h-4 w-4" /></button>}
      </label>
      {q.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-full z-30 mt-1 max-h-[60vh] overflow-y-auto rounded-xl border border-border bg-background shadow-xl">
          {hits.length === 0 ? (
            <p className="px-3 py-3 text-[13px] text-muted-foreground">Nothing matches "{q.trim()}". Try other words, like "espn", "packs" or "points".</p>
          ) : (
            <ul className="divide-y divide-border/60">
              {hits.map(({ entry }) => (
                <li key={entry.id}>
                  <button type="button" onClick={() => go(entry)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left active:bg-surface-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold">{entry.title}</span>
                      <span className="block truncate text-[11px] text-primary">{entry.area}</span>
                      <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">{entry.description}</span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
