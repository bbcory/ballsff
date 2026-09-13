import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, LogIn, Users, Shield, Settings2 } from "lucide-react";

import { myLeaguesQuery } from "@/lib/engine-queries";
import { createLeague, joinLeague } from "@/lib/engine.functions";
import { DEFAULT_SETTINGS, scoringLabel, starterCount, type LeagueSettings } from "@/lib/league-settings";
import { LeagueSettingsForm } from "@/components/league/settings-form";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_league/leagues")({
  head: () => ({
    meta: [
      { title: "Your Leagues — BB Fantasy" },
      { name: "description", content: "Create a league or join one with an invite code." },
      { property: "og:title", content: "Your Leagues — BB Fantasy" },
      { property: "og:description", content: "Create a league or join one with an invite code." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeaguesPage,
});

function LeaguesPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data } = useQuery(myLeaguesQuery);
  const create = useServerFn(createLeague);
  const join = useServerFn(joinLeague);

  const [name, setName] = useState("");
  const [teamName, setTeamName] = useState("");
  const [settings, setSettings] = useState<LeagueSettings>(DEFAULT_SETTINGS);
  const [showSettings, setShowSettings] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState("");

  async function finish(leagueId: string) {
    await queryClient.invalidateQueries({ queryKey: ["engine"] });
    window.localStorage.setItem("bb-active-league", leagueId);
    void navigate({ to: "/" });
  }

  async function submitCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy("create");
    setError("");
    try {
      const res = await create({ data: { name, settings, teamName } });
      await finish(res.leagueId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the league.");
      setBusy(null);
    }
  }

  async function submitJoin(e: React.FormEvent) {
    e.preventDefault();
    setBusy("join");
    setError("");
    try {
      const res = await join({ data: { inviteCode: code } });
      await finish(res.leagueId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not join that league.");
      setBusy(null);
    }
  }

  const leagues = data?.leagues ?? [];

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <PageHeader title="Your leagues" description="Create your own league, or join one with an invite code." />

      {leagues.length > 0 && (
        <div className="panel divide-y divide-border">
          {leagues.map((l) => (
            <div key={l.id} className="flex items-center gap-3 px-4 py-3">
              <Users className="h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{l.name}</span>
                <span className="block text-[11px] uppercase text-muted-foreground">
                  {l.isTest ? "Test league" : `${l.season} season`} · {l.role === "member" ? "Member" : "Commissioner"}
                </span>
              </span>
            </div>
          ))}
        </div>
      )}

      {error && <p className="text-sm text-red-400">{error}</p>}

      <form onSubmit={submitCreate} className="space-y-4">
        <div className="panel space-y-3 p-4">
          <div className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-bold uppercase tracking-wide">Create a league</h2>
          </div>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="League name"
            className="h-11 bg-surface-2"
            maxLength={60}
          />
          <Input
            value={teamName}
            onChange={(e) => setTeamName(e.target.value)}
            placeholder="Your team name (optional)"
            className="h-11 bg-surface-2"
            maxLength={40}
          />
          <p className="text-[11px] text-muted-foreground">
            {settings.teamCount} teams · {scoringLabel(settings.scoring)} · {settings.draft.type === "snake" ? "Snake" : "Linear"} draft ·{" "}
            {starterCount(settings.slots)} starters. You become the commissioner.
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-10 w-full"
            onClick={() => setShowSettings((v) => !v)}
          >
            <Settings2 className="mr-1.5 h-4 w-4" />
            {showSettings ? "Hide league settings" : "Customize league settings"}
          </Button>
          <Button type="submit" className="h-11 w-full" disabled={busy !== null || name.trim().length < 2}>
            {busy === "create" ? "Creating…" : "Create league"}
          </Button>
        </div>

        {showSettings && <LeagueSettingsForm value={settings} onChange={setSettings} />}
      </form>


      <form onSubmit={submitJoin} className="panel space-y-3 p-4">
        <div className="flex items-center gap-2">
          <LogIn className="h-4 w-4 text-primary" />
          <h2 className="text-sm font-bold uppercase tracking-wide">Join a league</h2>
        </div>
        <Input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="Invite code (e.g. X7K2Q9)"
          className="h-11 bg-surface-2 uppercase"
          maxLength={12}
        />
        <p className="text-[11px] text-muted-foreground">
          Ask the league's commissioner for the invite code — it's in their commissioner settings.
        </p>
        <Button type="submit" variant="outline" className="h-11 w-full" disabled={busy !== null || code.trim().length < 4}>
          {busy === "join" ? "Joining…" : "Join league"}
        </Button>
      </form>

      <p className="flex items-center justify-center gap-1.5 pb-2 text-[11px] text-muted-foreground">
        <Shield className="h-3 w-3" /> Every league is private and separate.
      </p>
    </div>
  );
}
