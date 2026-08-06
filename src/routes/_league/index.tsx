import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { ArrowRight, Layers, Newspaper, Megaphone, Plus, TrendingUp, Trash2, Users } from "lucide-react";

import { useCommish } from "@/lib/commish";
import { useLeague, useLeagueActions } from "@/lib/league-hooks";
import { addAnnouncement, deleteAnnouncement } from "@/lib/league.functions";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/_league/")({
  head: () => ({
    meta: [
      { title: "League Dashboard — League HQ" },
      {
        name: "description",
        content: "This week's power rankings, recent trades and commissioner notes for our private fantasy league.",
      },
      { property: "og:title", content: "League Dashboard — League HQ" },
      { property: "og:description", content: "Power rankings, trades and league notes at a glance." },
    ],
  }),
  component: Dashboard,
});

function Dashboard() {
  const data = useLeague();
  const { run } = useLeagueActions();
  const post = useServerFn(addAnnouncement);
  const remove = useServerFn(deleteAnnouncement);
  const [note, setNote] = useState("");

  const isCommish = useCommish();
  const teamById = new Map(data.teams.map((t) => [t.id, t]));
  const latestWeek = data.weeks[0];
  const previousWeek = data.weeks[1];
  const latestEntries = latestWeek
    ? data.entries.filter((e) => e.week_id === latestWeek.id).sort((a, b) => a.rank - b.rank)
    : [];
  const prevRankByTeam = new Map(
    previousWeek
      ? data.entries.filter((e) => e.week_id === previousWeek.id).map((e) => [e.team_id, e.rank])
      : [],
  );
  const recentTrades = data.trades.slice(0, 4);

  return (
    <>
      <PageHeader
        eyebrow="League HQ"
        title="Dashboard"
        description="Everything that matters this week — rankings, trades, and league notes."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <ShortcutCard to="/rosters" label="Rosters" value={`${data.teams.length} teams`} icon={Users} />
        <ShortcutCard to="/picks" label="Draft Picks" value={`${data.picks.length} tracked`} icon={Layers} />
        <ShortcutCard
          to="/rankings"
          label="Power Rankings"
          value={latestWeek ? `Week ${latestWeek.week}` : "Not posted"}
          icon={TrendingUp}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="panel p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold uppercase tracking-tight">Power Rankings</h2>
              <p className="text-xs text-muted-foreground">
                {latestWeek ? `${latestWeek.season} · Week ${latestWeek.week}` : "No rankings posted yet"}
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/rankings">
                All weeks <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>

          {latestEntries.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              The commissioner hasn't posted rankings yet.
            </p>
          ) : (
            <ol className="divide-y divide-border">
              {latestEntries.map((entry) => {
                const team = teamById.get(entry.team_id);
                const prev = prevRankByTeam.get(entry.team_id);
                const delta = prev ? prev - entry.rank : 0;
                return (
                  <li key={entry.id} className="flex items-start gap-3 py-2.5">
                    <span className="num w-7 shrink-0 text-right text-lg font-semibold text-muted-foreground">
                      {entry.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-semibold">{team?.name ?? "Unknown"}</span>
                        <Movement delta={delta} hasPrev={prev !== undefined} />
                      </div>
                      {entry.note && <p className="text-sm text-muted-foreground">{entry.note}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        <div className="space-y-6">
          {data.news.length > 0 && (
            <section className="panel p-5">
              <div className="mb-3 flex items-center gap-2">
                <Newspaper className="h-4 w-4 text-primary" />
                <h2 className="text-lg font-bold uppercase tracking-tight">League News</h2>
              </div>
              <ul className="space-y-3">
                {data.news.slice(0, 4).map((n) => (
                  <li key={n.id} className="rounded-lg border border-border bg-surface-2 p-3">
                    <p className="text-sm font-semibold">
                      {n.pinned && <span className="mr-2 text-[10px] uppercase tracking-widest text-primary">Pinned</span>}
                      {n.title}
                    </p>
                    {n.body && <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{n.body}</p>}
                    <span className="mt-2 block text-[11px] uppercase tracking-widest text-muted-foreground">
                      {new Date(n.created_at).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="panel p-5">

            <div className="mb-3 flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-primary" />
              <h2 className="text-lg font-bold uppercase tracking-tight">Announcements</h2>
            </div>
            {isCommish && (
              <div className="mb-4 space-y-2">
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Post a short note to the league…"
                  className="min-h-20 bg-surface-2"
                />
                <Button
                  size="sm"
                  disabled={!note.trim()}
                  onClick={async () => {
                    const ok = await run(() => post({ data: { body: note.trim() } }), "Announcement posted");
                    if (ok) setNote("");
                  }}
                >
                  <Plus className="mr-1 h-3.5 w-3.5" /> Post
                </Button>
              </div>
            )}
            {data.announcements.length === 0 ? (
              <p className="text-sm text-muted-foreground">No announcements yet.</p>
            ) : (
              <ul className="space-y-3">
                {data.announcements.slice(0, 5).map((a) => (
                  <li key={a.id} className="rounded-lg border border-border bg-surface-2 p-3">
                    <p className="text-sm whitespace-pre-wrap">{a.body}</p>
                    <div className="mt-2 flex items-center justify-between">
                      <span className="text-[11px] uppercase tracking-widest text-muted-foreground">
                        {new Date(a.created_at).toLocaleDateString()}
                      </span>
                      {isCommish && (
                        <button
                          className="text-muted-foreground transition-colors hover:text-destructive"
                          onClick={() => run(() => remove({ data: { id: a.id } }), "Announcement removed")}
                          aria-label="Delete announcement"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold uppercase tracking-tight">Recent Trades</h2>
              <Button asChild variant="ghost" size="sm">
                <Link to="/trades">
                  Trade center <ArrowRight className="ml-1 h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
            {recentTrades.length === 0 ? (
              <p className="text-sm text-muted-foreground">No trades logged yet.</p>
            ) : (
              <ul className="space-y-2">
                {recentTrades.map((trade) => (
                  <li
                    key={trade.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-2 px-3 py-2"
                  >
                    <span className="truncate text-sm font-medium">
                      {teamById.get(trade.team_a_id)?.abbrev} ↔ {teamById.get(trade.team_b_id)?.abbrev}
                    </span>
                    <StatusBadge status={trade.status} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function ShortcutCard({
  to,
  label,
  value,
  icon: Icon,
}: {
  to: string;
  label: string;
  value: string;
  icon: typeof Users;
}) {
  return (
    <Link
      to={to}
      className="panel group flex items-center justify-between p-4 transition-colors hover:border-primary/60"
    >
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">{label}</p>
        <p className="mt-1 text-lg font-bold">{value}</p>
      </div>
      <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-2 text-primary transition-colors group-hover:border-primary/50">
        <Icon className="h-4.5 w-4.5" />
      </span>
    </Link>
  );
}

export function Movement({ delta, hasPrev }: { delta: number; hasPrev: boolean }) {
  if (!hasPrev)
    return (
      <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">new</span>
    );
  if (delta === 0) return <span className="text-[11px] text-muted-foreground">—</span>;
  return (
    <span
      className={`num text-[11px] font-semibold ${delta > 0 ? "text-success" : "text-destructive"}`}
    >
      {delta > 0 ? `▲${delta}` : `▼${Math.abs(delta)}`}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const cls =
    status === "accepted"
      ? "border-success/40 bg-success/10 text-success"
      : status === "rejected"
        ? "border-destructive/40 bg-destructive/10 text-destructive"
        : "border-warning/40 bg-warning/10 text-warning";
  return (
    <Badge variant="outline" className={`text-[10px] font-semibold uppercase tracking-widest ${cls}`}>
      {status}
    </Badge>
  );
}
