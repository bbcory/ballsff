import { useEffect, useState } from "react";
import { ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, Radio } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { creatorGuide, type GuideTab } from "@/lib/creator-guide";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const seenKey = (id: string) => `bb-creator-guide-seen:${id}`;

/** Walkthrough of every Creator Center desk; opens once per account, reopenable from the Guide button. */
export function CreatorGuide({ onTab }: { onTab: (tab: GuideTab) => void }) {
  const { user, isSiteAdmin } = useAuth();
  const pages = creatorGuide(isSiteAdmin);
  const [open, setOpen] = useState(false);
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!user) return;
    try {
      if (localStorage.getItem(seenKey(user.id))) return;
      localStorage.setItem(seenKey(user.id), "seen");
    } catch { return; }
    setOpen(true);
  }, [user]);
  const page = pages[Math.min(i, pages.length - 1)]!;
  const last = i >= pages.length - 1;
  return <>
    <Button variant="outline" onClick={() => { setI(0); setOpen(true); }}><BookOpen className="h-4 w-4" />Guide</Button>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="creator-hub w-[calc(100%_-_2rem)] max-w-sm max-h-[calc(100dvh_-_4rem)] overflow-y-auto rounded-lg border-lab/40">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase text-lab"><Radio className="h-3.5 w-3.5" />Creator guide · {i + 1} of {pages.length}</div>
        <DialogTitle className="text-2xl leading-tight">{page.title}</DialogTitle>
        <DialogDescription className="text-sm text-foreground">{page.lead}</DialogDescription>
        <ul className="space-y-2">
          {page.points.map((p) => <li key={p} className="flex gap-2 text-sm text-muted-foreground"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-lab" />{p}</li>)}
        </ul>
        {page.tab && <Button variant="ghost" className="justify-start text-lab" onClick={() => { onTab(page.tab!); setOpen(false); }}>Take me there<ArrowUpRight className="h-4 w-4" /></Button>}
        <div className="flex justify-center gap-1.5">{pages.map((_, n) => <button key={n} type="button" aria-label={`Step ${n + 1}`} onClick={() => setI(n)} className={`h-1.5 rounded-full ${n === i ? "w-4 bg-lab" : "w-1.5 bg-border"}`} />)}</div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" disabled={i === 0} onClick={() => setI(i - 1)}><ChevronLeft />Back</Button>
          {last ? <Button onClick={() => setOpen(false)}>Done</Button> : <Button onClick={() => setI(i + 1)}>Next<ChevronRight /></Button>}
        </div>
      </DialogContent>
    </Dialog>
  </>;
}
