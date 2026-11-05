import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Shield } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { adminUserActivityQuery } from "@/lib/admin-activity.functions";
import { UserAvatar } from "@/components/league/identity";
import { Button } from "@/components/ui/button";
import { adminPersonSettingsQuery } from "@/lib/admin-insights.functions";
import { AdminHonorEditor } from "@/components/honors/admin-honor-editor";
import { ProfileHonors } from "@/components/honors/profile-honors";
import { AdminPasswordReset } from "@/components/admin/admin-password-reset";
import { LoadingLine } from "@/components/loading";

function PersonSettings({ userId }: { userId: string }) {
  const { data } = useQuery(adminPersonSettingsQuery(userId));
  if (!data) return null;
  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">Notifications</p>
        <p className="text-[11px] text-muted-foreground">
          {data.devices.length ? data.devices.map((d) => d.device).join(", ") : "No device registered"}
          {data.quietHours ? " · quiet hours" : ""}
        </p>
      </div>
      {!data.hasSettings && <p className="text-xs text-muted-foreground">Never changed their settings, so they're on the defaults.</p>}
      {data.hasSettings && (
        <div className="flex flex-wrap gap-1.5">
          {data.switches.map((s) => (
            <span
              key={s.key}
              className={`rounded-full px-2 py-0.5 text-[11px] ${s.on ? "bg-success/15 text-success" : "bg-surface-2 text-muted-foreground line-through"}`}
            >
              {s.label}
            </span>
          ))}
        </div>
      )}
      {data.follows.length > 0 && (
        <div>
          <p className="mb-1 text-sm font-bold">Follows</p>
          <div className="flex flex-wrap gap-1.5">
            {data.follows.map((f, i) => (
              <span key={i} className="rounded-full bg-surface-2 px-2 py-0.5 text-[11px] text-muted-foreground">
                {f.sport} {f.name}{f.alerts ? " · alerts" : ""}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export const Route = createFileRoute("/_league/admin_/people_/$userId")({
  head: () => ({
    meta: [
      { title: "Member activity — BB Sports" },
      { name: "description", content: "Full activity trail for one account." },
      { property: "og:title", content: "Member activity — BB Sports" },
      { property: "og:description", content: "Full activity trail for one account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PersonPage,
});

const FILTERS = [
  { key: "all", label: "Everything" },
  { key: "screen", label: "Screens" },
  { key: "action", label: "Actions" },
] as const;

function dayLabel(iso: string) {
  const d = new Date(iso);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = Math.floor((today.getTime() - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
}

function PersonPage() {
  const { userId } = Route.useParams();
  const { ready, isSiteAdmin } = useAuth();
  const [filter, setFilter] = useState<string>("all");
  const { data, error, isLoading } = useQuery({
    ...adminUserActivityQuery(userId, filter),
    enabled: ready && isSiteAdmin,
  });

  if (!ready) return null;
  if (!isSiteAdmin) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <Shield className="h-5 w-5 text-primary" />
          <h1 className="mt-4 text-xl font-extrabold">Site admin only</h1>
        </div>
      </div>
    );
  }

  const profile = data?.profile;
  const summary = data?.summary;
  const events = data?.events ?? [];

  const groups: Array<{ day: string; rows: typeof events }> = [];
  for (const e of events) {
    const day = dayLabel(e.createdAt);
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.rows.push(e);
    else groups.push({ day, rows: [e] });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-10">
      <Link to="/admin/people" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
        <ArrowLeft className="h-4 w-4" /> All people
      </Link>

      <div className="panel flex items-center gap-3 p-4">
        <UserAvatar name={profile?.displayName ?? "—"} path={profile?.avatarPath ?? null} size={44} />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1"><p className="truncate text-lg font-extrabold">{profile?.displayName ?? "—"}</p><ProfileHonors userId={userId} /></div>
          <p className="truncate text-xs text-muted-foreground">@{profile?.username ?? ""}</p>
        </div>
      </div>

      {summary && (
        <div className="panel grid grid-cols-3 gap-2 p-4 text-center">
          <div>
            <p className="num text-lg font-extrabold">{summary.sessions}</p>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Visits</p>
          </div>
          <div>
            <p className="text-sm font-semibold">
              {summary.lastSeen ? new Date(summary.lastSeen).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) : "—"}
            </p>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Last seen</p>
          </div>
          <div>
            <p className="text-sm font-semibold">{summary.platforms.join(", ") || "—"}</p>
            <p className="text-[10px] uppercase tracking-wide text-muted-foreground">Device</p>
          </div>
          {summary.topScreens.length > 0 && (
            <div className="col-span-3 flex flex-wrap justify-center gap-1.5 pt-1">
              {summary.topScreens.map((s) => (
                <span key={s.name} className="rounded-full bg-surface-2 px-2 py-1 text-[11px] text-muted-foreground">
                  {s.name} <span className="num font-semibold text-foreground">{s.count}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <PersonSettings userId={userId} />
      <AdminHonorEditor userId={userId} name={profile?.displayName ?? "Member"} />
      <AdminPasswordReset userId={userId} name={profile?.displayName ?? "this member"} />


      <div className="flex gap-1.5">
        {FILTERS.map((f) => (
          <Button key={f.key} size="sm" variant={filter === f.key ? "default" : "outline"} onClick={() => setFilter(f.key)}>
            {f.label}
          </Button>
        ))}
      </div>

      {error && <p className="text-sm text-red-400">{error.message}</p>}
      {isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine>}

      {!isLoading && events.length === 0 && (
        <p className="panel p-4 text-sm text-muted-foreground">Nothing recorded yet for this person.</p>
      )}

      {groups.map((group) => (
        <div key={group.day} className="panel overflow-hidden">
          <p className="border-b border-border bg-surface-2 px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {group.day}
          </p>
          <ul className="divide-y divide-border">
            {group.rows.map((e) => (
              <li key={e.id} className="flex items-center gap-3 px-3 py-2">
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                    e.kind === "action" ? "bg-primary/15 text-primary" : "bg-surface-2 text-muted-foreground"
                  }`}
                >
                  {e.kind === "action" ? "did" : "saw"}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm capitalize">{e.name}</span>
                <span className="num shrink-0 text-[11px] text-muted-foreground">
                  {new Date(e.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
