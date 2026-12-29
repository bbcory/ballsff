import { useEffect, useState } from "react";
import { Gamepad2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { arcadeFor, arcadeGate, arcadeOn, setArcade } from "@/lib/rebuild/arcade";

/** In the root: only the tester list and the site admin (`isBeta`) can have the new version, and only while signed in. */
export function ArcadeGate() {
  const { ready, user, profile, isBeta } = useAuth();
  const sure = !user || !!profile;
  useEffect(() => {
    // Taken off the list (or signed out) with it showing: load again without it.
    if (ready && arcadeGate(isBeta, sure)) window.location.reload();
  }, [ready, isBeta, sure]);
  return null;
}

/** On their own account (and in Site Admin): the new version, for people on the tester list, off until turned on, on this device. */
export function ArcadeSwitch({ className = "" }: { className?: string }) {
  const { isBeta } = useAuth();
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => setOn(arcadeOn()), []);
  if (!isBeta) return null;
  return (
    <div className={`panel space-y-3 p-4 ${className}`}>
      <div className="flex items-center gap-2"><Gamepad2 className="h-4.5 w-4.5 text-primary" /><p className="font-bold">Try the new version</p></div>
      <p className="text-xs text-muted-foreground">
        {on
          ? "On, on this device: the new players, courts, field, moves and gameplay in Gameday, with City, Park and careers."
          : "Off: you see the same games as everybody else. Turn it on for the new look and gameplay, with City, Park and careers."}
      </p>
      <p className="text-[11px] text-muted-foreground">Only people on the tester list have this. Ranked keeps today's rules.</p>
      <Button
        type="button"
        variant={on ? "outline" : "default"}
        aria-pressed={!!on}
        disabled={on === null}
        onClick={() => {
          arcadeFor(isBeta);
          setArcade(!on);
          window.location.reload();
        }}
      >
        {on ? "Turn off" : "Turn on"}
      </Button>
    </div>
  );
}
