import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Zap } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { freshVerdict, type FreshTally } from "@/lib/espn-fresh";
import { getEspnFreshStatus, resetEspnFreshTest, setEspnFreshReads } from "@/lib/site-settings.functions";

const VERDICT: Record<ReturnType<typeof freshVerdict>, string> = {
  "too-early": "Not enough samples yet (needs 40). Leave it running through a game window.",
  "turn-on": "The fresh copy was ahead often enough to be worth it. Turn it on.",
  "no-gain": "No real gain so far. Leave it off.",
  refused: "ESPN refused the fresh request too often. Leave it off.",
};

function Row({ label, t }: { label: string; t: FreshTally }) {
  const avg = t.fresher > 0 ? (t.extraPlays / t.fresher).toFixed(1) : "0";
  return (
    <div className="space-y-0.5 text-xs">
      <p className="font-semibold">{label} · {t.samples} samples</p>
      <p className="text-muted-foreground">
        Fresh copy ahead {t.fresher}× (by {avg} plays on average) · same {t.same}× · behind {t.staler}× · refused {t.failed}×
      </p>
      <p>{VERDICT[freshVerdict(t)]}</p>
    </div>
  );
}

/**
 * Site Admin: ESPN fresh-copy reads. Stays off until the side-by-side test on
 * live games shows the fresh copy is actually ahead.
 */
export function EspnFreshSwitch() {
  const queryClient = useQueryClient();
  const load = useServerFn(getEspnFreshStatus);
  const save = useServerFn(setEspnFreshReads);
  const reset = useServerFn(resetEspnFreshTest);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "espn-fresh"], queryFn: () => load(), staleTime: 30_000 });
  const [busy, setBusy] = useState(false);
  const on = data?.enabled ?? false;

  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    try {
      await work();
      await queryClient.invalidateQueries({ queryKey: ["admin", "espn-fresh"] });
      toast.success(done);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2"><Zap className="h-4.5 w-4.5 text-primary" /><p className="font-bold">ESPN fresh-copy reads</p></div>
      <p className="text-xs text-muted-foreground">
        ESPN's servers can hand back a copy that's a few seconds old. This asks for a copy nobody else has, which can land new plays sooner on NFL, college and the other ESPN-fed sports.
        {on ? " On: live ESPN reads ask for a fresh copy." : " Off: the app tests it side by side on live games (one sample every 15 seconds) and reports below."}
      </p>
      {data && !on && (
        <div className="space-y-2 rounded-md border border-border p-3">
          <Row label="Game feed" t={data.test.summary} />
          <Row label="Play list" t={data.test.core} />
          <p className="text-[11px] text-muted-foreground">Testing since {new Date(data.test.since).toLocaleString()}{data.test.last ? ` · last sample ${new Date(data.test.last).toLocaleString()}` : ""}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={on ? "outline" : "default"} aria-pressed={on} disabled={isLoading || busy}
          onClick={() => run(() => save({ data: { enabled: !on } }), on ? "Fresh-copy reads off — testing again" : "Fresh-copy reads on")}>
          {on ? "Turn off" : "Turn on"}
        </Button>
        {!on && (
          <Button type="button" variant="ghost" disabled={isLoading || busy} onClick={() => run(() => reset(), "Test results cleared")}>
            Reset test
          </Button>
        )}
      </div>
    </div>
  );
}
