import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Copy, Lock } from "lucide-react";

import { leagueSettingsQuery } from "@/lib/engine-queries";
import { saveLeagueSettings } from "@/lib/engine.functions";
import { useActiveLeague } from "@/lib/active-league";
import { LeagueSettingsForm } from "@/components/league/settings-form";
import { DEFAULT_SETTINGS, type LeagueSettings } from "@/lib/league-settings";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league/league-settings")({
  head: () => ({
    meta: [
      { title: "League Settings — BB Fantasy" },
      { name: "description", content: "Roster spots, scoring, draft, waivers and trade rules for your league." },
      { property: "og:title", content: "League Settings — BB Fantasy" },
      { property: "og:description", content: "Roster spots, scoring, draft, waivers and trade rules for your league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeagueSettingsPage,
});

function LeagueSettingsPage() {
  const { activeId, active, isCommish } = useActiveLeague();
  const queryClient = useQueryClient();
  const { data } = useQuery(leagueSettingsQuery(activeId));
  const save = useServerFn(saveLeagueSettings);

  const [draft, setDraft] = useState<LeagueSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data?.settings) setDraft(data.settings);
  }, [data]);

  async function submit() {
    if (!activeId) return;
    setBusy(true);
    setStatus("");
    try {
      await save({ data: { leagueId: activeId, settings: draft } });
      await queryClient.invalidateQueries({ queryKey: ["engine"] });
      setStatus("Settings saved.");
    } catch (err) {
      setStatus(err instanceof Error ? err.message : "Could not save settings.");
    }
    setBusy(false);
  }

  return (
    <div className="mx-auto max-w-lg space-y-4">
      <PageHeader
        title="League settings"
        description={isCommish ? "You can change any rule below." : "Your commissioner sets these rules."}
      />

      {active?.inviteCode && isCommish && (
        <button
          type="button"
          onClick={() => void navigator.clipboard?.writeText(active.inviteCode!)}
          className="panel flex w-full items-center justify-between px-4 py-3 text-left"
        >
          <span>
            <span className="block text-[11px] uppercase text-muted-foreground">Invite code</span>
            <span className="font-display text-lg tracking-wider">{active.inviteCode}</span>
          </span>
          <Copy className="h-4 w-4 text-primary" />
        </button>
      )}

      {!isCommish && (
        <p className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2 text-[11px] text-muted-foreground">
          <Lock className="h-3.5 w-3.5" /> View only — commissioners can edit.
        </p>
      )}

      <LeagueSettingsForm value={draft} onChange={setDraft} disabled={!isCommish} />

      {status && <p className="text-sm text-muted-foreground">{status}</p>}

      {isCommish && (
        <Button className="h-11 w-full" onClick={submit} disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </Button>
      )}
    </div>
  );
}
