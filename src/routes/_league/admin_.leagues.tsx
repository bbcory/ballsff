import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { auditAccessQuery, setAuditAccess } from "@/lib/audit-access.functions";

import { useAuth } from "@/lib/auth";
import { adminLeagueActivityQuery } from "@/lib/admin-insights.functions";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/admin_/leagues")({
  head: () => ({
    meta: [
      { title: "League activity — BB Sports Admin" },
      { name: "description", content: "Every league ranked by how active it was this week." },
      { property: "og:title", content: "League activity — BB Sports Admin" },
      { property: "og:description", content: "Every league ranked by how active it was this week." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeaguesPage,
});

function LeaguesPage() {
  const { ready, isSiteAdmin } = useAuth();
  const { data, error, isLoading } = useQuery({ ...adminLeagueActivityQuery, enabled: ready && isSiteAdmin });
  const [showTest, setShowTest] = useState(false);
  const rows = (data ?? []).filter((l) => showTest || !l.test);

  return (
    <AdminShell title="Leagues" description="Activity over the last 7 days. Chat shows message counts only.">
      {ready && isSiteAdmin && <AuditAccessCard />}
      <div className="flex gap-1.5">
        <Button size="sm" variant={showTest ? "default" : "outline"} onClick={() => setShowTest((v) => !v)}>
          {showTest ? "Showing test leagues" : "Show test leagues"}
        </Button>
      </div>
      {error && <p className="text-sm text-destructive">{error.message}</p>}
      {isLoading && <LoadingLine className="text-sm text-muted-foreground">Loading…</LoadingLine>}
      <div className="panel divide-y divide-border">
        {rows.map((l) => (
          <div key={l.id} className="px-3 py-2.5">
            <div className="flex items-center gap-2">
              <span className="rounded bg-surface-2 px-1.5 text-[10px] font-bold">{l.sport}</span>
              <p className="min-w-0 flex-1 truncate text-sm font-semibold">{l.name}</p>
              {l.flag && <span className="shrink-0 rounded bg-warning/15 px-1.5 text-[10px] font-semibold text-warning">{l.flag}</span>}
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {l.members} members · Commish {l.commissioner} · Draft {l.draft}
            </p>
            <p className="num mt-0.5 text-[11px] text-muted-foreground">
              {l.trades} trades · {l.moves} moves · {l.chat} chat msgs
            </p>
          </div>
        ))}
        {!isLoading && rows.length === 0 && <p className="px-4 py-6 text-sm text-muted-foreground">No leagues.</p>}
      </div>
    </AdminShell>
  );
}

function AuditAccessCard() {
  const qc = useQueryClient();
  const { data, error } = useQuery(auditAccessQuery);
  const m = useMutation({
    mutationFn: (enabled: boolean) => setAuditAccess({ data: { enabled } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: auditAccessQuery.queryKey }),
  });
  return (
    <div className="panel px-3 py-3">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Audit view access</p>
          <p className="text-[11px] text-muted-foreground">
            {data ? `Lets @${data.username} look inside ${data.league} read-only. League members never see it.` : "Loading…"}
          </p>
        </div>
        {data && !data.realMember && (
          <Button size="sm" variant={data.enabled ? "default" : "outline"} disabled={m.isPending} onClick={() => m.mutate(!data.enabled)}>
            {data.enabled ? "On" : "Off"}
          </Button>
        )}
      </div>
      {(error || m.error) && <p className="mt-1 text-xs text-destructive">{(error ?? m.error)?.message}</p>}
    </div>
  );
}
