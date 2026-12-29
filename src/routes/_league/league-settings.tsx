import { useAskBeforeLeaving } from "@/lib/leave-guard";
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Lock } from "lucide-react";

import { draftStateQuery, leagueSettingsQuery } from "@/lib/engine-queries";
import { askConfirm } from "@/components/confirm-host";
import { saveLeagueSettings } from "@/lib/engine.functions";
import { useActiveLeague } from "@/lib/active-league";
import { LeagueSettingsForm } from "@/components/league/settings-form";
import { LeagueRulesButton } from "@/components/league/rules-sheet";
import { DEFAULT_SETTINGS, isSuperflexSlots, type LeagueSettings } from "@/lib/league-settings";
import { PageHeader } from "@/components/league/page-header";
import { HoopsLimitsCard } from "@/components/league/hoops-planner";
import { isDailySport } from "@/lib/fantasy-sports";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_league/league-settings")({
  head: () => ({
    meta: [
      { title: "League Settings — BB Sports" },
      { name: "description", content: "Roster spots, scoring, draft, waivers and trade rules for your league." },
      { property: "og:title", content: "League Settings — BB Sports" },
      { property: "og:description", content: "Roster spots, scoring, draft, waivers and trade rules for your league." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LeagueSettingsPage,
});

function LeagueSettingsPage() {
  const { activeLeagueId: activeId, activeLeague, isCommish } = useActiveLeague();
  const queryClient = useQueryClient();
  const { data } = useQuery(leagueSettingsQuery(activeId));
  const save = useServerFn(saveLeagueSettings);
  const draftInfo = useQuery(draftStateQuery(activeId));

  const [draft, setDraft] = useState<LeagueSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (data?.settings) setDraft(data.settings);
  }, [data]);
  useAskBeforeLeaving(isCommish && !!data?.settings && draft !== DEFAULT_SETTINGS && JSON.stringify(draft) !== JSON.stringify(data.settings));

  async function submit() {
    if (!activeId) return;
    // Switching superflex on/off re-sorts the draft board. Before the draft that's
    // exactly right; during a draft it changes the order for every pick that's left.
    const before = data?.settings ? isSuperflexSlots(data.settings.slots) : null;
    const after = isSuperflexSlots(draft.slots);
    const draftStatus = draftInfo.data?.draft ? String((draftInfo.data.draft as { status?: string }).status ?? "") : "";
    if ((activeLeague?.sport ?? "nfl") === "nfl" && before != null && before !== after && (draftStatus === "live" || draftStatus === "paused")) {
      const ok = await askConfirm({
        title: after ? "Switch to superflex mid-draft?" : "Turn off superflex mid-draft?",
        description: `Your draft is in progress. The board and autopick will re-rank every player still available for ${after ? "superflex (QBs move way up)" : "1QB (QBs move down)"}. Picks already made stay.`,
        confirmLabel: "Save anyway",
      });
      if (!ok) return;
    }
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
    <div className="mx-auto max-w-lg space-y-4 overflow-x-clip">
      <PageHeader
        title="League settings"
        description={isCommish ? "Season, roster, scoring, waivers and trades." : "Your commissioner sets these league rules."}
      />

      {!isCommish && (
        <p className="flex items-center gap-2 rounded-lg border border-border bg-surface-2 px-3 py-2 text-[11px] text-muted-foreground">
          <Lock className="h-3.5 w-3.5" /> View only — commissioners can edit.
        </p>
      )}

      {activeId && data?.settings && (activeLeague?.sport ?? "nfl") === "nfl" && (
        <LeagueRulesButton leagueId={activeId} leagueName={activeLeague?.name ?? "League"} season={activeLeague?.season ?? null} settings={data.settings} />
      )}

      <LeagueSettingsForm
        value={draft}
        onChange={setDraft}
        disabled={!isCommish}
        sport={activeLeague?.sport ?? "nfl"}
        scoringFormat={activeLeague?.scoringFormat ?? "points"}
      />

      {isDailySport(activeLeague?.sport) && activeId ? <HoopsLimitsCard leagueId={activeId} canEdit={isCommish} /> : null}

      {status && <p className="text-sm text-muted-foreground">{status}</p>}

      {isCommish && data?.settings.schedule.rivalry.enabled && (
        <Button asChild variant="outline" className="h-11 w-full">
          <Link to="/schedule" search={{ rivalry: data.settings.schedule.rivalry.week }}>Edit rivalry matchups</Link>
        </Button>
      )}

      {isCommish && (
        <Button className="h-11 w-full" onClick={submit} disabled={busy}>
          {busy ? "Saving…" : "Save settings"}
        </Button>
      )}
    </div>
  );
}
