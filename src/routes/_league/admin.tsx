import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChevronDown, ChevronUp, Pencil, Shield, ShieldAlert } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { adminLeagueDetail, adminLeagues, adminUpdateLeague } from "@/lib/engine.functions";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const adminLeaguesQuery = queryOptions({
  queryKey: ["admin", "leagues"],
  queryFn: () => adminLeagues(),
  staleTime: 30_000,
});

const adminDetailQuery = (leagueId: string | null) =>
  queryOptions({
    queryKey: ["admin", "league", leagueId],
    queryFn: () => adminLeagueDetail({ data: { leagueId: leagueId! } }),
    enabled: Boolean(leagueId),
    staleTime: 30_000,
  });

export const Route = createFileRoute("/_league/admin")({
  head: () => ({
    meta: [
      { title: "Site Admin — BB Fantasy" },
      { name: "description", content: "Platform-wide league oversight." },
      { property: "og:title", content: "Site Admin — BB Fantasy" },
      { property: "og:description", content: "Platform-wide league oversight." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const { ready, isSiteAdmin } = useAuth();
  const [editMode, setEditMode] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const { data, error } = useQuery({ ...adminLeaguesQuery, enabled: ready && isSiteAdmin });

  if (!ready) return null;
  if (!isSiteAdmin) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-surface-2">
            <Shield className="h-5 w-5 text-primary" />
          </span>
          <h1 className="mt-4 text-xl font-extrabold">Site admin only</h1>
          <p className="mt-1 text-sm text-muted-foreground">This area belongs to the platform owner.</p>
        </div>
      </div>
    );
  }

  const leagues = data?.leagues ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <PageHeader title="Site admin" description="Every league on the platform. Read-only unless edit mode is on." />

      <div
        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${
          editMode ? "border-amber-500/50 bg-amber-500/10" : "border-border bg-surface-2"
        }`}
      >
        <div className="flex items-center gap-2 text-sm">
          {editMode ? <ShieldAlert className="h-4 w-4 text-amber-400" /> : <Shield className="h-4 w-4 text-primary" />}
          <span className={editMode ? "font-semibold text-amber-300" : "text-muted-foreground"}>
            {editMode ? "Edit mode ON — changes save to other leagues" : "Read-only"}
          </span>
        </div>
        <Button size="sm" variant={editMode ? "default" : "outline"} onClick={() => setEditMode((v) => !v)}>
          {editMode ? "Exit edit mode" : "Enter edit mode"}
        </Button>
      </div>

      {error && <p className="text-sm text-red-400">{error.message}</p>}

      <div className="panel divide-y divide-border">
        {leagues.map((l) => (
          <div key={l.id}>
            <button
              type="button"
              onClick={() => setOpenId((cur) => (cur === l.id ? null : l.id))}
              className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {l.name}
                  {l.isTest && <span className="ml-2 text-[10px] uppercase text-muted-foreground">test</span>}
                </span>
                <span className="block text-[11px] text-muted-foreground">
                  {l.memberCount} members · {l.teamCount} teams · {l.status}
                  {l.draftStatus ? ` · draft ${l.draftStatus}` : ""}
                </span>
              </span>
              {openId === l.id ? (
                <ChevronUp className="h-4 w-4 text-muted-foreground" />
              ) : (
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              )}
            </button>
            {openId === l.id && <LeagueDetail leagueId={l.id} editMode={editMode} />}
          </div>
        ))}
        {leagues.length === 0 && <p className="px-4 py-6 text-sm text-muted-foreground">No leagues yet.</p>}
      </div>
    </div>
  );
}

const STATUS_OPTIONS = ["setup", "drafting", "in_season", "complete"];

function LeagueDetail({ leagueId, editMode }: { leagueId: string; editMode: boolean }) {
  const queryClient = useQueryClient();
  const { data, error } = useQuery(adminDetailQuery(leagueId));
  const update = useServerFn(adminUpdateLeague);
  const [name, setName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  if (error) return <p className="px-4 pb-4 text-sm text-red-400">{error.message}</p>;
  if (!data) return <p className="px-4 pb-4 text-sm text-muted-foreground">Loading…</p>;

  const { league, teams, members, draft, picksMade } = data;
  const commish = members.filter((m) => m.role !== "member" && m.status === "active").length;

  async function saveName() {
    if (name === null) return;
    setBusy(true);
    setMsg("");
    try {
      await update({ data: { leagueId, name } });
      setName(null);
      setMsg("Saved.");
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(status: string) {
    setBusy(true);
    setMsg("");
    try {
      await update({ data: { leagueId, status } });
      setMsg("Saved.");
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
    } catch (err) {
      setMsg(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3 px-4 pb-4 pt-1">
      <div className="grid grid-cols-2 gap-2 text-[12px] text-muted-foreground sm:grid-cols-4">
        <span>{members.length} members ({commish} commish)</span>
        <span>{teams.length} teams</span>
        <span>Season {league.season_year}</span>
        <span>{draft ? `Draft ${draft.status} · ${picksMade} picks` : "No draft"}</span>
      </div>
      <p className="text-[12px] text-muted-foreground">
        Invite code: <span className="font-mono font-semibold text-foreground">{league.invite_code}</span>
      </p>

      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Teams</p>
        <div className="grid grid-cols-2 gap-1">
          {teams.map((t) => (
            <div key={t.id} className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-[12px]">
              <span className="font-medium">{t.name}</span>
              <span className="ml-1.5 text-muted-foreground">{t.owner_user_id ? "claimed" : "open"}</span>
            </div>
          ))}
        </div>
      </div>

      {editMode && (
        <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/5 p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-300">
            <Pencil className="h-3 w-3" /> Edit mode
          </p>
          <div className="flex gap-2">
            <Input
              value={name ?? league.name}
              onChange={(e) => setName(e.target.value)}
              className="h-10 bg-surface-2"
              maxLength={60}
            />
            <Button size="sm" className="h-10" disabled={busy || name === null} onClick={saveName}>
              Rename
            </Button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_OPTIONS.map((s) => (
              <Button
                key={s}
                size="sm"
                variant={league.status === s ? "default" : "outline"}
                disabled={busy || league.status === s}
                onClick={() => setStatus(s)}
              >
                {s.replace("_", " ")}
              </Button>
            ))}
          </div>
        </div>
      )}
      {msg && <p className="text-[12px] text-muted-foreground">{msg}</p>}
    </div>
  );
}
