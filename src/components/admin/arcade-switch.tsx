import { useEffect, useState } from "react";
import { Gamepad2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { arcadeFor, arcadeOn, setArcade } from "@/lib/rebuild/arcade";

/** In the root: only the site admin can have the arcade look, and only while signed in. */
export function ArcadeGate() {
  const { ready, user, profile, isSiteAdmin } = useAuth();
  const sure = !user || !!profile;
  useEffect(() => {
    if (ready) arcadeFor(isSiteAdmin, sure);
  }, [ready, isSiteAdmin, sure]);
  return null;
}

/** Site Admin: the new arcade players, courts, moves and gameplay, for you alone, on this device. */
export function ArcadeSwitch() {
  const { isSiteAdmin } = useAuth();
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => setOn(arcadeOn()), []);
  if (!isSiteAdmin) return null;
  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2"><Gamepad2 className="h-4.5 w-4.5 text-primary" /><p className="font-bold">Arcade look and gameplay (only you)</p></div>
      <p className="text-xs text-muted-foreground">
        {on
          ? "On for you, on this device: the new players, courts, field, moves and arcade gameplay in Gameday, franchise and career."
          : "Off: you see the same games as everybody else. Turn it on to try the new ones."}
      </p>
      <p className="text-[11px] text-muted-foreground">Nobody else can see it or turn it on. Online matches keep today's rules.</p>
      <Button
        type="button"
        variant={on ? "outline" : "default"}
        aria-pressed={!!on}
        disabled={on === null}
        onClick={() => {
          arcadeFor(isSiteAdmin);
          setArcade(!on);
          window.location.reload();
        }}
      >
        {on ? "Turn off" : "Turn on"}
      </Button>
    </div>
  );
}
