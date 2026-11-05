import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { adminNotificationsQuery, adminNotificationUsersQuery } from "@/lib/admin-insights.functions";
import { AdminShell, Stat } from "@/components/admin/admin-shell";
import { UserAvatar } from "@/components/league/identity";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/admin_/notifications")({
  head: () => ({
    meta: [
      { title: "Notifications — BB Sports Admin" },
      { name: "description", content: "Which alerts people keep on, switch off, and receive." },
      { property: "og:title", content: "Notifications — BB Sports Admin" },
      { property: "og:description", content: "Which alerts people keep on, switch off, and receive." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: NotificationsPage,
});

function WhoList({ typeKey, on }: { typeKey: string; on: boolean }) {
  const { data, isLoading } = useQuery(adminNotificationUsersQuery(typeKey, on));
  if (isLoading) return <LoadingLine className="px-3 pb-3 text-xs text-muted-foreground">Loading…</LoadingLine>;
  if (!data?.length) return <p className="px-3 pb-3 text-xs text-muted-foreground">Nobody.</p>;
  return (
    <div className="flex flex-wrap gap-1.5 px-3 pb-3">
      {data.map((u) => (
        <Link
          key={u.userId}
          to="/admin/people/$userId"
          params={{ userId: u.userId }}
          className="flex items-center gap-1.5 rounded-full bg-surface-2 py-0.5 pl-0.5 pr-2 text-[11px]"
        >
          <UserAvatar name={u.displayName} path={u.avatarPath} size={18} />
          {u.displayName}
        </Link>
      ))}
    </div>
  );
}

function NotificationsPage() {
  const { ready, isSiteAdmin } = useAuth();
  const { data, error, isLoading } = useQuery({ ...adminNotificationsQuery, enabled: ready && isSiteAdmin });
  const [open, setOpen] = useState<{ key: string; on: boolean } | null>(null);

  return (
    <AdminShell title="Notifications" description="Tap a type to see who has it on or off.">
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine>}
      {data && (
        <>
          <section className="panel space-y-3 p-4">
            <div className="grid grid-cols-4 gap-2">
              <Stat label="Push on" value={data.pushOn} />
              <Stat label="Device" value={data.withDevice} />
              <Stat label="No device" value={data.noDevice} />
              <Stat label="Quiet hrs" value={data.quietHours} />
            </div>
            <p className="text-xs text-muted-foreground">
              {data.savedSettings} of {data.totalUsers} people have changed their notification settings. Everyone else is on the defaults.
              {data.platforms.length > 0 && ` Devices: ${data.platforms.map((p) => `${p.name} ${p.count}`).join(", ")}.`}
            </p>
            {data.mostMuted.length > 0 && data.mostMuted[0]!.offPct > 0 && (
              <p className="rounded-lg bg-surface-2 p-2 text-xs text-muted-foreground">
                Switched off most: <span className="font-semibold text-foreground">{data.mostMuted.map((m) => `${m.label} (${m.offPct}%)`).join(", ")}</span>. May be too noisy.
              </p>
            )}
          </section>

          <section className="panel divide-y divide-border">
            {data.types.map((t) => {
              const total = t.on + t.off;
              const pct = total ? Math.round((t.on / total) * 100) : 0;
              return (
                <div key={t.key}>
                  <div className="flex items-center gap-3 px-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{t.label}</p>
                      <div className="mt-1 h-1.5 rounded-full bg-surface-2">
                        <div className="h-full rounded-full bg-success" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    <button
                      className="num shrink-0 rounded-md bg-success/15 px-2 py-1 text-xs font-semibold text-success"
                      onClick={() => setOpen(open?.key === t.key && open.on ? null : { key: t.key, on: true })}
                    >
                      {t.on} on
                    </button>
                    <button
                      className="num flex shrink-0 items-center gap-0.5 rounded-md bg-surface-2 px-2 py-1 text-xs font-semibold text-muted-foreground"
                      onClick={() => setOpen(open?.key === t.key && !open.on ? null : { key: t.key, on: false })}
                    >
                      {t.off} off <ChevronDown className="h-3 w-3" />
                    </button>
                  </div>
                  {open?.key === t.key && <WhoList typeKey={t.key} on={open.on} />}
                </div>
              );
            })}
          </section>

          <section className="panel p-4">
            <p className="text-sm font-bold">Game alerts sent, last 7 days</p>
            {data.sent.length === 0 ? (
              <p className="mt-1 text-xs text-muted-foreground">None this week.</p>
            ) : (
              <div className="mt-2 space-y-1">
                {data.sent.map((s) => (
                  <div key={s.name} className="flex justify-between text-xs">
                    <span className="capitalize">{s.name.replace(/_/g, " ")}</span>
                    <span className="num text-muted-foreground">
                      {s.sent} sent{s.failed > 0 && <span className="text-destructive"> · {s.failed} failed</span>}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </AdminShell>
  );
}
