import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useActiveLeague } from "@/lib/active-league";
import { draftRecapQuery } from "@/lib/engine-queries";

const RECENT_MS = 7 * 24 * 3600_000;

function tone(score: number) {
  if (score >= 87) return "text-success";
  if (score >= 75) return "text-primary";
  if (score >= 67) return "text-foreground";
  return "text-destructive";
}

/** One-time, dismissible draft grade summary shown on the team page right after a draft. */
export function DraftGradePopup() {
  const { activeLeagueId } = useActiveLeague();
  const recap = useQuery(draftRecapQuery(activeLeagueId));
  const [open, setOpen] = useState(false);
  const key = activeLeagueId ? `bb-draft-grade-seen:${activeLeagueId}` : null;
  const mine = recap.data?.ready ? recap.data.teams.find((t) => t.isMine) ?? null : null;

  useEffect(() => {
    if (!key || !mine || !recap.data?.ready) return;
    const done = recap.data.completedAt ? Date.parse(recap.data.completedAt) : 0;
    if (!done || Date.now() - done > RECENT_MS) return;
    try {
      if (localStorage.getItem(key)) return;
    } catch {
      /* storage unavailable */
    }
    setOpen(true);
  }, [key, mine, recap.data]);

  const close = () => {
    setOpen(false);
    try {
      if (key) localStorage.setItem(key, "1");
    } catch {
      /* ignore */
    }
  };

  if (!mine) return null;

  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-w-sm gap-3 p-4 [&>button]:hidden">
        <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 text-muted-foreground">
          <X className="h-4 w-4" />
        </button>
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-primary">
          <Sparkles className="h-3.5 w-3.5" /> Draft complete
        </div>
        <div className="flex items-center gap-4">
          <div className="text-center">
            <p className={`num text-5xl font-extrabold ${tone(mine.score)}`}>{mine.grade}</p>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Your grade</p>
          </div>
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate text-base">{mine.name}</DialogTitle>
            <DialogDescription className="text-xs">
              {mine.picks.length} picks · {mine.projectedStarterPoints} projected starter pts
            </DialogDescription>
          </div>
        </div>
        {mine.bestPick && (
          <p className="text-xs text-muted-foreground">
            Best value: <span className="font-semibold text-foreground">{mine.bestPick.name}</span> (round {mine.bestPick.round})
          </p>
        )}
        {mine.reach && (
          <p className="text-xs text-muted-foreground">
            Biggest reach: <span className="font-semibold text-foreground">{mine.reach.name}</span> (round {mine.reach.round})
          </p>
        )}
        <p className="text-xs leading-relaxed text-muted-foreground">{mine.summary}</p>
        <p className="text-[11px] text-muted-foreground">Your best projected lineup is already set.</p>
        <div className="flex gap-2">
          <Button variant="secondary" className="flex-1" asChild onClick={close}>
            <Link to="/draft-recap" search={{ player: undefined }}>All grades</Link>
          </Button>
          <Button className="flex-1" onClick={close}>Let's go</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
