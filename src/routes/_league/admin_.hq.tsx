import { createFileRoute, useNavigate, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";

import { AdminShell } from "@/components/admin/admin-shell";
import { AgentHqFrame } from "@/components/admin/agent-hq-frame";
import { setAdminIntent } from "@/lib/admin-intent";
import { buildHq } from "@/lib/agent-hq";
import { ackAgentFlag, agentHqQuery, runAgentJob } from "@/lib/agent-hq.functions";
import { useAuth } from "@/lib/auth";
import { smartBack } from "@/lib/nav-history";
import { speedReport } from "@/lib/perf.functions";

export const Route = createFileRoute("/_league/admin_/hq")({
  head: () => ({ meta: [{ title: "Agent HQ — BB Sports Admin" }] }),
  component: AgentHqPage,
});

function AgentHqPage() {
  const { ready, isSiteAdmin } = useAuth();
  if (!ready) return null;
  // AdminShell shows the "Site admin only" card to anyone else; nothing of the HQ loads for them.
  if (!isSiteAdmin) return <AdminShell title="Agent HQ">{null}</AdminShell>;
  return <AgentHq />;
}

/**
 * Agent HQ: the app's background work as a live 3D front office. Two things can be done from it, both by the
 * site admin's own tap: mark a flag handled, and run a frequent job again under its lease. This screen fetches, the rules
 * are pure (lib/agent-hq.ts) and the drawing is a framed page (components/admin/agent-hq-frame.tsx).
 * It asks the server every 30 seconds while it is open and visible, and nothing when it is not.
 */
function AgentHq() {
  const router = useRouter();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const ack = useServerFn(ackAgentFlag);
  const run = useServerFn(runAgentJob);
  const [note, setNote] = useState("");
  const refresh = () => void qc.invalidateQueries({ queryKey: agentHqQuery.queryKey });
  const hq = useQuery({ ...agentHqQuery, refetchInterval: 30_000 });
  // The Health screen's Speed panel, shared with it. It is a heavy read, so it is asked for rarely.
  const speed = useQuery({ queryKey: ["admin", "speed"], queryFn: () => speedReport(), staleTime: 5 * 60_000, refetchInterval: 5 * 60_000 });

  const speedRows = speed.data ? (speed.data.ready ? speed.data.rows : null) : speed.isError ? null : undefined;
  const state = useMemo(() => {
    const d = hq.data;
    if (!d) return null;
    let settings: Record<string, unknown> | null = null;
    try { settings = d.settingsJson ? (JSON.parse(d.settingsJson) as Record<string, unknown>) : null; } catch { settings = null; }
    return buildHq({ jobs: d.jobs, settings, errors: d.errors, speed: speedRows, lockedOut: d.lockedOut, feedbackNew: d.feedbackNew, lastNoteAt: d.noteRead ? d.lastNoteAt : undefined }, Date.parse(d.at));
  }, [hq.data, speedRows]);

  return (
    <AgentHqFrame
      state={state}
      stale={hq.isError}
      note={note}
      onAck={(key, on) => {
        void ack({ data: { key, on } }).then(() => setNote(on ? "Marked handled." : "Back in the open flags."), (e: unknown) => setNote(e instanceof Error ? e.message : "Couldn't save that.")).finally(refresh);
      }}
      onRun={(job) => {
        setNote("Starting the job…");
        void run({ data: { job } }).then((r) => setNote(`Run now: ${r.text}.`), (e: unknown) => setNote(e instanceof Error ? e.message : "Couldn't start the job.")).finally(refresh);
      }}
      onBack={() => smartBack(router, () => void navigate({ to: "/admin/health" }))}
      onOpen={(link) => {
        // Health scrolls to and outlines the section the flag is about (the same hand-off admin search uses).
        if (link.find) setAdminIntent({ find: link.find });
        void navigate({ to: link.to as never });
      }}
    />
  );
}
