import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronRight, Search, Shield, UserPlus } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { useLeaguePresence } from "@/lib/presence";
import { addUserToLeague, adminGrowthQuery, adminPulseQuery, adminUsersQuery } from "@/lib/admin-activity.functions";
import { useActiveLeague } from "@/lib/active-league";
import { PageHeader } from "@/components/league/page-header";
import { UserAvatar } from "@/components/league/identity";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { AdminTabs } from "@/components/admin/admin-shell";
import { adminPeopleExtrasQuery } from "@/lib/admin-insights.functions";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/admin_/people")({
  head: () => ({
    meta: [
      { title: "People & activity — BB Sports" },
      { name: "description", content: "Every account on the platform and what they have been doing." },
      { property: "og:title", content: "People & activity — BB Sports" },
      { property: "og:description", content: "Every account on the platform and what they have been doing." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PeoplePage,
});

const SORTS = [
  { key: "recent", label: "Recent" },
  { key: "active", label: "Most active" },
  { key: "new", label: "Newest" },
] as const;

function timeAgo(iso: string | null) {
  if (!iso) return "never";
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString([], { month: "short", day: "numeric", year: "2-digit" });
}

function PeoplePage() {
  const { ready, isSiteAdmin } = useAuth();
  const { activeLeague, activeLeagueId } = useActiveLeague();
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<string>("recent");
  const [adding, setAdding] = useState<string | null>(null);
  const addToLeague = useServerFn(addUserToLeague);
  const queryClient = useQueryClient();
  const { isOnline } = useLeaguePresence();

  const { data, error, isLoading } = useQuery({
    ...adminUsersQuery(search, sort),
    enabled: ready && isSiteAdmin,
  });
  const { data: pulse } = useQuery({ ...adminPulseQuery, enabled: ready && isSiteAdmin });
  const growth = useQuery({ ...adminGrowthQuery, enabled: ready && isSiteAdmin });
  const { data: extras } = useQuery({ ...adminPeopleExtrasQuery, enabled: ready && isSiteAdmin });
  const [tag, setTag] = useState<string>("all");
  const users = (data?.users ?? []).filter((u) => tag === "all" || extras?.[u.userId]?.tag === tag);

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

  const peak = Math.max(1, ...(pulse?.hours ?? [1]));

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-10">
      <PageHeader title="People & activity" description="Who is using the app, when, and what they do." />
      <AdminTabs />

      <div className="panel p-4">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <UserPlus className="h-4 w-4 text-primary" /> Add someone to a league
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          Search below and tap <span className="font-semibold text-foreground">Add to league</span> on their row. They
          go straight onto the first open team (you can move them in League settings), and they'll see it next time they open the app. They need an account
          first — if they haven't signed up yet, share the invite code from the Site admin league card instead.
        </p>
      </div>


      {growth.data && (
        <div className="panel space-y-2 p-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-muted-foreground">New sign-ups by week</p>
            <p className="text-[11px] text-muted-foreground">{growth.data.totalAccounts} accounts in all</p>
          </div>
          <ul className="space-y-1.5">
            {growth.data.weeks.map((w) => (
              <li key={w.start} className="flex items-center gap-2 text-sm">
                <span className="w-16 shrink-0 text-[11px] tabular-nums text-muted-foreground">{new Date(`${w.start}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                <span className="w-7 shrink-0 text-right font-display text-lg tabular-nums leading-none">{w.signups}</span>
                <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                  {w.bySource.map((b) => <span key={b.source} className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${b.source === "unknown" ? "bg-surface-2 text-muted-foreground" : "bg-primary/15 text-primary"}`}>{b.source} {b.count}</span>)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] leading-snug text-muted-foreground">Weeks start Monday. A tag is the <span className="font-mono">?src=</span> on the link someone first opened (for example bbsports.app/prospects?src=reddit). "invite" is a friend's invite link. "unknown" is everyone who came with no tag.</p>
        </div>
      )}

      {pulse && (
        <div className="panel space-y-3 p-4">
          <div className="grid grid-cols-4 gap-2 text-center">
            {[
              { label: "Today", value: pulse.activeToday },
              { label: "7 days", value: pulse.activeWeek },
              { label: "New", value: pulse.newSignups },
              { label: "Events", value: pulse.events7 },
            ].map((s) => (
              <div key={s.label} className="rounded-lg bg-surface-2 px-2 py-2">
                <p className="num text-lg font-extrabold">{s.value}</p>
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground">{s.label}</p>
              </div>
            ))}
          </div>

          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Busiest hours</p>
            <div className="flex h-10 items-end gap-[2px]">
              {pulse.hours.map((count, hour) => (
                <span
                  key={hour}
                  title={`${hour}:00 — ${count}`}
                  style={{ height: `${Math.max(4, (count / peak) * 100)}%` }}
                  className="flex-1 rounded-sm bg-primary/60"
                />
              ))}
            </div>
          </div>

          {pulse.topScreens.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {pulse.topScreens.map((s) => (
                <span key={s.name} className="rounded-full bg-surface-2 px-2 py-1 text-[11px] text-muted-foreground">
                  {s.name} <span className="num font-semibold text-foreground">{s.count}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search people"
            className="h-10 bg-surface-2 pl-9"
          />
        </div>
      </div>
      <div className="flex gap-1.5">
        {SORTS.map((s) => (
          <Button key={s.key} size="sm" variant={sort === s.key ? "default" : "outline"} onClick={() => setSort(s.key)}>
            {s.label}
          </Button>
        ))}
      </div>
      <div className="flex gap-1.5 overflow-x-auto">
        {["all", "Power", "Regular", "Drifting", "Gone quiet", "Never active"].map((t) => (
          <Button key={t} size="sm" variant={tag === t ? "default" : "outline"} className="shrink-0" onClick={() => setTag(t)}>
            {t === "all" ? "Everyone" : t}
          </Button>
        ))}
      </div>

      {error && <p className="text-sm text-red-400">{error.message}</p>}

      <div className="panel divide-y divide-border">
        {isLoading && <LoadingLine className="px-4 py-6 text-sm text-muted-foreground">Loading…</LoadingLine>}
        {users.map((u) => (
          <div
            key={u.userId}
            className="flex items-center gap-3 px-3 py-2.5 hover:bg-surface-2"
          >
            <Link to="/admin/people/$userId" params={{ userId: u.userId }} className="contents">
            <span className="relative">
              <UserAvatar name={u.displayName} path={u.avatarPath} size={34} />
              {isOnline(u.userId) && (
                <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-emerald-500" />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">
                {u.displayName}
                {u.siteAdmin && <span className="ml-1.5 text-[10px] uppercase text-primary">owner</span>}
              </span>
              <span className="block truncate text-[11px] text-muted-foreground">
                @{u.username} · {u.leagues[0] ?? "no league"}
                {u.leagues.length > 1 ? ` +${u.leagues.length - 1}` : ""}
              </span>
              {extras?.[u.userId] && (
                <span className="block truncate text-[10px] text-muted-foreground">
                  <span className="font-semibold text-foreground">{extras[u.userId]!.tag}</span>
                  {" · "}{extras[u.userId]!.device}
                  {" · "}push {extras[u.userId]!.push ? "on" : "off"}
                  {extras[u.userId]!.favoriteSport ? ` · ${extras[u.userId]!.favoriteSport}` : ""}
                </span>
              )}
            </span>
            <span className="shrink-0 text-right">
              <span className="block text-[11px] text-muted-foreground">{timeAgo(u.lastSeenAt)}</span>
              <span className="num block text-[11px] text-muted-foreground">
                {u.sessions7} visits · {u.events30} acts
              </span>
            </span>
            </Link>
            {activeLeagueId && !u.leagues.includes(activeLeague?.name ?? "") ? (
              <Button
                size="sm"
                variant="outline"
                disabled={adding === u.userId}
                onClick={async () => {
                  setAdding(u.userId);
                  try {
                    const res = await addToLeague({ data: { userId: u.userId, leagueId: activeLeagueId } });
                    toast.success(res.teamName ? `${u.displayName} added to ${activeLeague?.name ?? "the league"} on ${res.teamName}` : `${u.displayName} added to ${activeLeague?.name ?? "the league"}. No open team left, so give them one in League settings.`);
                    await queryClient.invalidateQueries({ queryKey: ["admin", "people"] });
                    await queryClient.invalidateQueries({ queryKey: ["engine"] });
                  } catch (err) {
                    toast.error(err instanceof Error ? err.message : "Could not add them.");
                  } finally {
                    setAdding(null);
                  }
                }}
              >
                {adding === u.userId ? "Adding…" : "Add to league"}
              </Button>
            ) : <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
          </div>
        ))}
        {!isLoading && users.length === 0 && (
          <p className="px-4 py-6 text-sm text-muted-foreground">Nobody matches that.</p>
        )}
      </div>
    </div>
  );
}
