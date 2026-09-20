/** Small Drive entry point that sits on a pregame live screen. */

import { Link } from "@tanstack/react-router";
import { Gamepad2 } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { PREDICT_SPORTS } from "@/lib/predict-config";
import type { SportKey } from "@/lib/sports-config";

export function DriveHook({ sport }: { sport: SportKey }) {
  const { user } = useAuth();
  if (!user || !PREDICT_SPORTS.includes(sport)) return null;

  return (
    <Link
      to="/predict/mini/$game"
      params={{ game: "drive" }}
      search={{ sport }}
      className="mt-1.5 flex items-center gap-2 rounded-xl border border-primary/40 bg-primary/10 px-3 py-2"
    >
      <Gamepad2 className="h-4 w-4 shrink-0 text-primary" />
      <span className="min-w-0 flex-1 text-[12px] leading-tight">
        <span className="font-semibold">Run a Drive on this one.</span>{" "}
        <span className="text-muted-foreground">Three calls before kickoff. Free to play.</span>
      </span>
      <span className="text-[12px] font-semibold text-primary">Play</span>
    </Link>
  );
}
