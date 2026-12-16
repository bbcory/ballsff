import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { APP_STORE_URL } from "@/lib/app-links";
import { RATE_EVENT, readRateState, writeRateState, type RateMoment } from "@/lib/rate-prompt";
import { noteRatingAskFn } from "@/lib/agent-hq.functions";

const LINE: Record<RateMoment, string> = {
  win: "Nice win.",
  big_pull: "Great pull.",
  trivia_win: "You ran the table.",
};

/** The Ratings Asker's sheet (rules in lib/rate-prompt.ts). Mounted once in __root. */
export function RatePromptHost() {
  const [moment, setMoment] = useState<RateMoment | null>(null);
  const note = useServerFn(noteRatingAskFn);
  useEffect(() => {
    const on = (e: Event) => {
      const m = (e as CustomEvent<{ moment?: RateMoment }>).detail?.moment;
      if (!m) return;
      setMoment(m);
      void note().catch(() => undefined);
    };
    window.addEventListener(RATE_EVENT, on);
    return () => window.removeEventListener(RATE_EVENT, on);
  }, [note]);
  const close = (done: boolean) => {
    if (done) writeRateState({ ...readRateState(), done: true });
    setMoment(null);
  };
  return (
    <Dialog open={moment !== null} onOpenChange={(o) => { if (!o) close(false); }}>
      <DialogContent className="max-w-sm">
        <div className="flex justify-center gap-1 text-primary" aria-hidden>{Array.from({ length: 5 }, (_, i) => <Star key={i} className="h-5 w-5 fill-current" />)}</div>
        <DialogTitle className="text-center">{moment ? LINE[moment] : ""} Enjoying BB Sports?</DialogTitle>
        <DialogDescription className="text-center">A quick App Store rating helps a lot. It takes ten seconds.</DialogDescription>
        <div className="mt-2 grid gap-2">
          <Button onClick={() => { window.open(`${APP_STORE_URL}?action=write-review`, "_blank"); close(true); }}>Rate BB Sports</Button>
          <Button variant="ghost" onClick={() => close(false)}>Not now</Button>
          <button type="button" className="text-xs text-muted-foreground" onClick={() => close(true)}>Don't ask again</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
