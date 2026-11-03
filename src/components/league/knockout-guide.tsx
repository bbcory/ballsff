import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Axe, BookOpen, ChevronLeft, ChevronRight } from "lucide-react";

import { useActiveLeague } from "@/lib/active-league";
import { knockoutBoardQuery } from "@/lib/knockout-queries";
import { DEFAULT_KNOCKOUT } from "@/lib/knockout";
import { knockoutGuide } from "@/lib/knockout-guide";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

function GuideDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { activeLeagueId } = useActiveLeague();
  const board = useQuery({ ...knockoutBoardQuery(activeLeagueId), refetchInterval: false });
  const d = board.data;
  const pages = knockoutGuide(d?.rules ?? DEFAULT_KNOCKOUT, { teamCount: d?.teamCount ?? 12, faab: d?.faab ?? 1000, bench: d?.bench ?? 3 });
  const [i, setI] = useState(0);
  useEffect(() => { if (open) setI(0); }, [open]);
  const page = pages[i]!;
  const last = i === pages.length - 1;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm border-destructive/40">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase text-destructive">
          <Axe className="h-3.5 w-3.5" /> Knockout guide · {i + 1} of {pages.length}
        </div>
        <DialogTitle className="font-display text-2xl uppercase leading-tight">{page.title}</DialogTitle>
        <DialogDescription className="text-sm text-foreground">{page.lead}</DialogDescription>
        <ul className="space-y-2">
          {page.points.map((p) => (
            <li key={p} className="flex gap-2 text-sm text-muted-foreground"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-destructive" />{p}</li>
          ))}
        </ul>
        <div className="flex justify-center gap-1.5 pt-1">
          {pages.map((_, n) => <span key={n} className={`h-1.5 rounded-full ${n === i ? "w-4 bg-destructive" : "w-1.5 bg-border"}`} />)}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft />Back</Button>
          {last ? <Button onClick={() => onOpenChange(false)}>Got it</Button> : <Button onClick={() => setI(i + 1)}>Next<ChevronRight /></Button>}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Opens the guide anytime (Chopping Block, Rules). */
export function KnockoutGuideButton({ className = "" }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="outline" className={`border-destructive/40 text-destructive ${className}`} onClick={() => setOpen(true)}>
        <BookOpen />Knockout guide
      </Button>
      <GuideDialog open={open} onOpenChange={setOpen} />
    </>
  );
}

const SEEN = "bb-knockout-guide-seen";

/** Mounted in the league shell: shows the guide the first time you open each knockout league. */
export function KnockoutGuideAuto() {
  const { activeLeague, activeLeagueId } = useActiveLeague();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!activeLeagueId || !activeLeague?.isKnockout) return;
    let seen: string[] = [];
    try { seen = JSON.parse(localStorage.getItem(SEEN) ?? "[]") as string[]; } catch { /* ignore */ }
    if (seen.includes(activeLeagueId)) return;
    localStorage.setItem(SEEN, JSON.stringify([...seen, activeLeagueId].slice(-50)));
    setOpen(true);
  }, [activeLeagueId, activeLeague?.isKnockout]);
  if (!open) return null;
  return <GuideDialog open={open} onOpenChange={setOpen} />;
}
