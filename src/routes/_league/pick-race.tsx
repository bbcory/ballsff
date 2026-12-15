import { lazy, Suspense, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";

import { PickRace } from "@/components/dynasty/pick-race";
import { PageHeader } from "@/components/league/page-header";
import { useActiveLeague } from "@/lib/active-league";
import { isDailySport } from "@/lib/fantasy-sports";
import { useAuth } from "@/lib/auth";
import { pickRaceQuery } from "@/lib/dynasty-queries";
import { getRaceRule, setRaceRule } from "@/lib/dynasty.functions";
import { askConfirm } from "@/components/confirm-host";
import { getSeasonReveal } from "@/lib/season-reveal.functions";
import type { RevealData } from "@/lib/season-reveal";

const SeasonReveal = lazy(() => import("@/components/season-reveal/season-reveal"));

export const Route = createFileRoute("/_league/pick-race")({
  head: () => ({
    meta: [
      { title: "Race to the 1.01 — BB Sports" },
      { name: "description", content: "Who's leading the race for next year's first rookie pick in your dynasty league, updated as scores come in." },
    ],
  }),
  component: PickRacePage,
});

/** Race to the first pick, on its own screen (League menu → Dynasty, league home, Standings). */
function PickRacePage() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const football = !isDailySport(activeLeague?.sport);
  return (
    <div className="space-y-3">
      <PageHeader title="Race to the 1.01" description="Who's in line for next year's first rookie pick, counting this week's scores as they come in." />
      {activeLeague?.isDynasty && football ? (
        <>
          <PickRace leagueId={activeLeagueId} myTeamId={activeLeague?.myTeamId ?? null} />
          <RaceRuleSwitch />
          <RevealButton leagueId={activeLeagueId} />
        </>
      ) : (
        <p className="rounded-2xl border border-border bg-card px-3 py-3 text-xs text-muted-foreground">This is for football dynasty leagues. <Link to="/standings" className="font-semibold text-primary">Standings</Link></p>
      )}
    </div>
  );
}

/** Replays the season reveal once the order is final; the site admin can preview it any time. Plays right here. */
function RevealButton({ leagueId }: { leagueId: string | null }) {
  const { isSiteAdmin } = useAuth();
  const { data } = useQuery(pickRaceQuery(leagueId));
  const decided = Boolean(data && data.enabled && data.decided);
  const [state, setState] = useState<"idle" | "loading" | string>("idle");
  const [show, setShow] = useState<RevealData | null>(null);
  if (!leagueId || (!decided && !isSiteAdmin)) return null;
  const open = async () => {
    setState("loading");
    try {
      const d = await getSeasonReveal({ data: { leagueId, preview: true } });
      if (d && !("pending" in d)) { setShow(d); setState("idle"); }
      else setState("The reveal unlocks once the regular season is final and the playoffs are seeded. Try again in a minute.");
    } catch (e) {
      setState(`Couldn't load the reveal: ${e instanceof Error ? e.message : "unknown error"}`);
    }
  };
  return (
    <>
      <button
        type="button"
        disabled={state === "loading"}
        onClick={() => void open()}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dynasty/40 bg-card px-3 py-3 text-sm font-bold text-dynasty active:bg-surface-2 disabled:opacity-60"
      >
        <Sparkles className="h-4 w-4" />
        {state === "loading" ? "Loading the reveal…" : decided ? "Watch the season reveal" : "Preview the season reveal (admin)"}
      </button>
      {state !== "idle" && state !== "loading" ? <p className="px-1 text-xs text-muted-foreground">{state}</p> : null}
      {show ? (
        <Suspense fallback={null}>
          <SeasonReveal data={show} onDone={() => setShow(null)} />
        </Suspense>
      ) : null}
    </>
  );
}

/**
 * Site admin only: the "recorded a stat" rule for weeks before 14 (race-rule.server.ts). "Only me" shows Cory
 * the race with the rule on every week while everyone else, the reveal and the draft order keep the old one.
 */
function RaceRuleSwitch() {
  const { isSiteAdmin } = useAuth();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["race-rule"], queryFn: () => getRaceRule(), enabled: isSiteAdmin, staleTime: 30_000 });
  const [saving, setSaving] = useState(false);
  if (!isSiteAdmin || !q.data) return null;
  const mode = q.data.mode;
  const pick = async (m: "off" | "admin" | "everyone") => {
    if (m === mode || saving) return;
    if (m === "everyone" && !(await askConfirm({ title: "Use the new rule for everyone?", description: "Every week is re-added with the new rule. Totals, the 1.01 order, the draft order and the reveal can change for the whole league.", confirmLabel: "Use for everyone" }))) return;
    setSaving(true);
    try {
      await setRaceRule({ data: { mode: m } });
      await q.refetch();
      await qc.invalidateQueries({ queryKey: ["engine", "pick-race"] });
    } finally { setSaving(false); }
  };
  const opts: { m: "off" | "admin" | "everyone"; label: string }[] = [
    { m: "off", label: "Old rule" }, { m: "admin", label: "Only me" }, { m: "everyone", label: "Everyone" },
  ];
  return (
    <section className="rounded-2xl border border-warning/40 bg-card px-3 py-3">
      <p className="text-xs font-bold">Admin: players who didn't play, every week</p>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Weeks before 14 counted a player with an empty stat line (on IR, inactive) as playing 0. With the new rule they never fill a spot, in any week; the spot gets a waiver-level player instead.
        {" "}<span className="font-semibold text-foreground">Only me</span> lets you see the new totals first (the first load takes about a minute). <span className="font-semibold text-foreground">Everyone</span> changes the race, the draft order and the reveal for the whole league.
      </p>
      <div className="mt-2 grid grid-cols-3 gap-1.5">
        {opts.map((o) => (
          <button key={o.m} type="button" disabled={saving} onClick={() => void pick(o.m)}
            className={`rounded-lg border px-2 py-2 text-xs font-bold ${mode === o.m ? "border-dynasty bg-dynasty/15 text-dynasty" : "border-border text-muted-foreground"}`}>
            {o.label}
          </button>
        ))}
      </div>
    </section>
  );
}
