import { useEffect, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { predictEnabledQuery, usePredictEnabled } from "@/lib/predict-flag";
import { setPredictEnabled } from "@/lib/predict-flag.functions";
import { Button } from "@/components/ui/button";

/** Renders children only when Predict is switched on; otherwise sends people to Scores. */
export function PredictGate({ children }: { children: ReactNode }) {
  const { data, isSuccess } = useQuery(predictEnabledQuery);
  const navigate = useNavigate();
  useEffect(() => {
    if (isSuccess && !data) {
      void navigate({
        to: "/live",
        search: { sport: "nfl" as const, date: undefined, tab: "scores" as const },
        replace: true,
      });
    }
  }, [isSuccess, data, navigate]);
  if (!data) return null;
  return <>{children}</>;
}

/** Inline wrapper for small Predict pieces on other screens. */
export function IfPredict({ children }: { children: ReactNode }) {
  return usePredictEnabled() ? <>{children}</> : null;
}

/** Site-admin toggle in Admin settings. */
export function PredictTogglePanel() {
  const on = usePredictEnabled();
  const save = useServerFn(setPredictEnabled);
  const qc = useQueryClient();
  return (
    <div className="panel space-y-2 p-4">
      <h2 className="text-sm font-bold">Predict (hidden)</h2>
      <p className="text-xs text-muted-foreground">
        Predict, picks, live props and pick games are hidden for everyone. Turning this on brings them all
        back. Keep it off while the app is listed without simulated gambling.
      </p>
      <Button
        size="sm"
        variant={on ? "default" : "outline"}
        onClick={async () => {
          try {
            await save({ data: { enabled: !on } });
            await qc.invalidateQueries({ queryKey: ["site-settings"] });
            toast.success(!on ? "Predict is back on." : "Predict hidden.");
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not save.");
          }
        }}
      >
        {on ? "On — tap to hide" : "Off — tap to turn on"}
      </Button>
    </div>
  );
}
