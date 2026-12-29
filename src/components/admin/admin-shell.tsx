import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { Activity, Award, HeartPulse, BarChart3, Bell, FlaskConical, GraduationCap, History, Layers, LayoutGrid, ListOrdered, Megaphone, MessageSquareText, Radio, Send, Shield, Smartphone, Sparkles, Trophy, Users } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import { useAuth } from "@/lib/auth";
import { AdminSearch } from "./admin-search";

export const ADMIN_GROUPS = [
  { label: "Content", items: [
    { to: "/admin/cards", label: "Cards", hint: "Card setup, sets, explainer", icon: Layers },
    { to: "/admin/posts" as never, label: "Post Agent", hint: "Auto posts to X and TikTok", icon: Send },
    { to: "/admin/creator", label: "Creator Studio", hint: "Graphics, covers, stream desk", icon: Radio },
    { to: "/admin/trade-lab", label: "Trade Lab", hint: "Values and fantasy HQ", icon: FlaskConical },
    { to: "/admin/rank-gaps", label: "Rank Gaps", hint: "Where boards disagree", icon: ListOrdered },
    { to: "/admin/whats-new", label: "What's New", hint: "Announce features", icon: Megaphone },
    { to: "/admin/brackets", label: "Brackets", hint: "Bracket challenges and pick'em", icon: Trophy },
    { to: "/admin/store", label: "App Store Kit", hint: "Screenshots and listing text", icon: Smartphone },
  ] },
  { label: "Members", items: [
    { to: "/admin/people", label: "People", hint: "Find any account", icon: Users },
    { to: "/admin/builds" as never, label: "Player builds", hint: "Careers: give and take", icon: Trophy },
    { to: "/admin/feedback", label: "Feedback", hint: "What members sent", icon: MessageSquareText },
    { to: "/admin/honors", label: "Honors", hint: "Award insignia", icon: Award },
    { to: "/admin/notifications", label: "Notifications", hint: "Alert settings in use", icon: Bell },
  ] },
  { label: "Leagues", items: [
    { to: "/admin", label: "Overview", hint: "Every league and tool", icon: LayoutGrid },
    { to: "/admin/leagues", label: "League activity", hint: "Who's active", icon: Trophy },
    { to: "/admin/league-history", label: "League History", hint: "Imported seasons", icon: History },
  ] },
  { label: "App health", items: [
    { to: "/admin/hq" as never, label: "Agent HQ", hint: "Background work, live in 3D", icon: LayoutGrid },
    { to: "/admin/injuries" as never, label: "Injury desk", hint: "Set a player's status yourself", icon: HeartPulse },
    { to: "/admin/health", label: "Health", hint: "Data feeds and jobs", icon: Activity },
    { to: "/admin/prospects" as never, label: "Prospect data", hint: "Rookie research data check", icon: GraduationCap },
    { to: "/admin/engagement", label: "Engagement", hint: "Usage trends", icon: BarChart3 },
    { to: "/admin/baller", label: "Big Baller", hint: "AI spend and limits", icon: Sparkles },
    { to: "/admin/trivia" as never, label: "Trivia", hint: "Tonight's questions", icon: Sparkles },
  ] },
] as const;

/** Two-level nav: pick a group, then a page — replaces one long scrolling strip. */
export function AdminTabs() {
  const path = useRouterState({ select: (r) => r.location.pathname }).replace(/\/$/, "") || "/";
  const groupOf = (p: string) => ADMIN_GROUPS.findIndex((g) => g.items.some((i) => (i.to === "/admin" ? p === "/admin" : p === i.to || p.startsWith(i.to + "/"))));
  const [open, setOpen] = useState(() => Math.max(0, groupOf(path)));
  const group = ADMIN_GROUPS[open] ?? ADMIN_GROUPS[0];
  return (
    <nav aria-label="Site admin" className="space-y-2">
      <AdminSearch />
      <div className="grid grid-cols-4 gap-1 rounded-lg bg-surface-2 p-1">
        {ADMIN_GROUPS.map((g, i) => (
          <button key={g.label} type="button" onClick={() => setOpen(i)} aria-pressed={open === i}
            className={`rounded-md px-1 py-1.5 text-[11px] font-semibold ${open === i ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
            {g.label}
          </button>
        ))}
      </div>
      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {group.items.map((t) => (
          <Link key={t.to} to={t.to} activeOptions={{ exact: t.to === "/admin" }}
            className="flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs font-semibold text-muted-foreground"
            activeProps={{ className: "!border-primary !bg-primary !text-primary-foreground" }}>
            <t.icon className="h-3.5 w-3.5" />{t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}

/** Small shield in the top bar (site admin only) that opens every admin page in one tap. */
export function AdminQuickMenu({ className, open: openProp, onOpenChange, hideTrigger = false }: {
  className: string;
  /** Controlled use (e.g. opened from the profile menu). */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const { isSiteAdmin } = useAuth();
  const [own, setOwn] = useState(false);
  const open = openProp ?? own;
  const setOpen = (v: boolean) => { if (onOpenChange) onOpenChange(v); else setOwn(v); };
  if (!isSiteAdmin) return null;
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <SheetTrigger asChild>
          <button type="button" aria-label="Site admin tools" className={className}><Shield className="h-4 w-4" /></button>
        </SheetTrigger>
      )}
      <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl pb-[calc(var(--safe-bottom,0px)+1rem)]">
        <SheetHeader><SheetTitle>Site admin</SheetTitle></SheetHeader>
        <AdminSearch className="mt-3" onPicked={() => setOpen(false)} />
        <div className="mt-3 space-y-4">
          {ADMIN_GROUPS.map((g) => (
            <section key={g.label}>
              <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{g.label}</p>
              <div className="grid grid-cols-2 gap-2">
                {g.items.map((t) => (
                  <Link key={t.to} to={t.to} onClick={() => setOpen(false)} className="flex items-start gap-2 rounded-lg border border-border bg-surface-1 p-2.5 active:bg-surface-2">
                    <t.icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span className="min-w-0"><span className="block text-sm font-semibold leading-tight">{t.label}</span><span className="block text-[11px] leading-tight text-muted-foreground">{t.hint}</span></span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      </SheetContent>
    </Sheet>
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
