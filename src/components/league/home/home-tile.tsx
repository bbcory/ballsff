/**
 * Fantasy home, Dec 2026 layout (Cory: "less scrolling… cleaner"): small two-across tiles for
 * the things that change week to week (one number, one short line; tap opens the full view),
 * and one tabbed block for everything about the league. The old home stacked ~17 full cards.
 */
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";

const SHELL = "flex min-h-[72px] w-full flex-col justify-between gap-1 rounded-2xl bg-card p-3 text-left active:bg-surface-2";

export function HomeTile({ label, value, sub, tone = "", to, search, onClick }: {
  label: string;
  value: ReactNode;
  sub: string;
  /** Text color class for the big number. */
  tone?: string;
  to?: string;
  search?: Record<string, unknown>;
  onClick?: () => void;
}) {
  const body = (
    <>
      <span className="text-[10px] font-bold uppercase tracking-[0.08em] text-muted-foreground">{label}</span>
      <span className={`font-display text-[24px] leading-none tabular-nums ${tone}`}>{value}</span>
      <span className="truncate text-[11px] text-muted-foreground">{sub}</span>
    </>
  );
  if (to) return <Link to={to as never} search={search as never} className={SHELL}>{body}</Link>;
  return <button type="button" onClick={onClick} className={SHELL}>{body}</button>;
}

/** Two-across grid; disappears when no tile has anything to show. */
export function HomeTiles({ children }: { children: ReactNode }) {
  return <div className="mb-4 grid grid-cols-2 gap-2 empty:hidden">{children}</div>;
}

/** One block, several views: only the chosen tab's content is on screen. The choice is remembered on the device. */
export function HomeTabs({ tabs, storageKey = "bb-home-tab" }: { tabs: { id: string; label: string; content: ReactNode }[]; storageKey?: string }) {
  const [tab, setTab] = useState(() => {
    try { const saved = localStorage.getItem(storageKey); if (saved && tabs.some((t) => t.id === saved)) return saved; } catch { /* private mode */ }
    return tabs[0]?.id ?? "";
  });
  const active = tabs.find((t) => t.id === tab) ?? tabs[0];
  if (!active) return null;
  return (
    <section className="mb-4">
      <div role="tablist" aria-label="League" className="mb-3 grid gap-1 rounded-xl bg-surface-2/70 p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={t.id === active.id}
            onClick={() => { setTab(t.id); try { localStorage.setItem(storageKey, t.id); } catch { /* private mode */ } }}
            className={`h-10 rounded-lg text-[13px] font-bold ${t.id === active.id ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div>{active.content}</div>
    </section>
  );
}
