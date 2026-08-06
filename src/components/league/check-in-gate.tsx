import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";

import { espnLeagueQuery } from "@/lib/espn-queries";
import { recordCheckIn } from "@/lib/league.functions";
import { setMyTeamId, getMyTeamId } from "@/lib/my-team";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SESSION_KEY = "league-checked-in";
const NAME_KEY = "league-my-name";

/** Asks each visitor who they are + which team is theirs, once per browser session. */
export function CheckInGate() {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [teamId, setTeamId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const { data: espn } = useQuery(espnLeagueQuery);
  const checkIn = useServerFn(recordCheckIn);

  const teams = espn?.teams ?? [];

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.sessionStorage.getItem(SESSION_KEY)) return;
    setName(window.localStorage.getItem(NAME_KEY) ?? "");
    setTeamId(getMyTeamId());
    setOpen(true);
  }, []);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    const team = teams.find((t) => t.id === teamId) ?? null;
    try {
      await checkIn({
        data: { name: trimmed, espnTeamId: teamId, teamName: team?.name ?? "" },
      });
    } catch {
      toast.error("Couldn't log your check-in, but you're good to browse.");
    }
    window.localStorage.setItem(NAME_KEY, trimmed);
    window.sessionStorage.setItem(SESSION_KEY, "1");
    setMyTeamId(teamId);
    setSaving(false);
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        className="max-w-sm [&>button]:hidden"
        onEscapeKeyDown={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="uppercase tracking-tight">Check in</DialogTitle>
          <DialogDescription>
            Tell us who's here and pick your team — we'll remember it for this visit.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="checkin-name" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Your name
            </label>
            <Input
              id="checkin-name"
              value={name}
              maxLength={60}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Tyler"
              onKeyDown={(e) => {
                if (e.key === "Enter") void submit();
              }}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="checkin-team" className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Your team
            </label>
            <select
              id="checkin-team"
              value={teamId ?? ""}
              onChange={(e) => setTeamId(e.target.value ? Number(e.target.value) : null)}
              className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm"
            >
              <option value="">
                {teams.length === 0 ? "Loading teams…" : "Pick your team…"}
              </option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <Button className="w-full" disabled={!name.trim() || saving} onClick={() => void submit()}>
            {saving ? "Checking in…" : "Enter the league"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
