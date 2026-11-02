import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Shield } from "lucide-react";

import { useAuth } from "@/lib/auth";

const TABS = [
  { to: "/admin/creator", label: "Creator Studio" },
  { to: "/admin", label: "Overview" },
  { to: "/admin/people", label: "People" },
  { to: "/admin/honors", label: "Honors" },
  { to: "/admin/engagement", label: "Engagement" },
  { to: "/admin/notifications", label: "Notifications" },
  { to: "/admin/leagues", label: "Leagues" },
  { to: "/admin/league-history", label: "League History" },
  { to: "/admin/health", label: "Health" },
  { to: "/admin/trade-lab", label: "Trade Lab" },
  { to: "/admin/rank-gaps", label: "Rank Gaps" },
  { to: "/admin/whats-new", label: "What's New" },
  { to: "/admin/feedback", label: "Feedback" },
] as const;

export function AdminTabs() {
  return (
    <nav className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
      {TABS.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          activeOptions={{ exact: t.to === "/admin" }}
          className="shrink-0 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-muted-foreground"
          activeProps={{ className: "!border-primary !bg-primary !text-primary-foreground" }}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

/** Gate + tab bar shared by every Site Admin screen. */
export function AdminShell({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  const { ready, isSiteAdmin } = useAuth();
  if (!ready) return null;
  if (!isSiteAdmin) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <Shield className="h-5 w-5 text-primary" />
          <h1 className="mt-4 text-xl font-extrabold">Site admin only</h1>
          <p className="mt-1 text-sm text-muted-foreground">This area belongs to the platform owner.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-10">
      <div>
        <h1 className="text-xl font-extrabold">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <AdminTabs />
      {children}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-lg bg-surface-2 px-2 py-2 text-center">
      <p className="num text-lg font-extrabold">{value}</p>
      <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

export function Bars({ values, labels }: { values: number[]; labels?: string[] }) {
  const peak = Math.max(1, ...values);
  return (
    <div className="flex h-14 items-end gap-[2px]">
      {values.map((v, i) => (
        <span
          key={i}
          title={`${labels?.[i] ?? i}: ${v}`}
          style={{ height: `${Math.max(4, (v / peak) * 100)}%` }}
          className="flex-1 rounded-sm bg-primary/60"
        />
      ))}
    </div>
  );
}

export function timeAgo(iso: string | null | undefined) {
  if (!iso) return "never";
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}
