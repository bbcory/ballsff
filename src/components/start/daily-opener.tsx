import { useEffect, useMemo, useState } from "react";
import { X } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { StartRecap } from "@/lib/start-home.functions";
import type { Lane } from "@/lib/start-home";
import { cn } from "@/lib/utils";
import { prefersReducedMotion } from "@/components/start/start-heroes";

/**
 * Optional once-a-day opener: up to 3 full-screen slides (last result, your
 * week, what needs you). Off by default — Settings → When the app opens.
 * Shows only when there's something to say, once per New York day.
 */

const ON_KEY = "bb-daily-opener";
const DAY_KEY = "bb-daily-opener-day";

function todayKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date());
}

export function openerEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try { return window.localStorage.getItem(ON_KEY) === "1"; } catch { return false; }
}

export function setOpenerEnabled(on: boolean) {
  try {
    if (on) window.localStorage.setItem(ON_KEY, "1");
    else window.localStorage.removeItem(ON_KEY);
  } catch { /* storage unavailable */ }
}

export function openerDue(): boolean {
  if (!openerEnabled()) return false;
  try { return window.localStorage.getItem(DAY_KEY) !== todayKey(); } catch { return false; }
}

type Slide = { eyebrow: string; big: string; tone: string; title: string; body: string };

export function DailyOpener({ lanes, recaps, trades, fixes, packReady, record, onClose }: {
  lanes: Lane[];
  recaps: StartRecap[];
  trades: number;
  fixes: number;
  packReady: boolean;
  record: string;
  onClose: () => void;
}) {
  const slides = useMemo(() => {
    const out: Slide[] = [];
    const r = recaps[0];
    if (r) {
      out.push({
        eyebrow: `Week ${r.week} final · ${r.leagueName}`,
        big: r.won === null ? "T" : r.won ? "W" : "L",
        tone: r.won ? "text-success" : r.won === false ? "text-destructive" : "text-primary",
        title: `${r.mine.toFixed(1)} – ${r.them.toFixed(1)}`,
        body: r.mvp ? `${r.mvp.name} led you with ${r.mvp.points.toFixed(1)} against ${r.opponent}.` : `Against ${r.opponent}.`,
      });
    }
    const lead = lanes[0];
    if (lead) {
      out.push({
        eyebrow: `This week · ${lanes.length} ${lanes.length === 1 ? "league" : "leagues"}`,
        big: `${Math.round(lead.chance)}%`,
        tone: lead.chance >= 50 ? "text-success" : "text-destructive",
        title: `${lead.leagueName} vs ${lead.them.name}`,
        body: record ? `You're ahead in ${record.split("–")[0]} of your matchups (${record}).` : lead.note,
      });
    }
    const todo = [fixes ? `${fixes} lineup ${fixes === 1 ? "problem" : "problems"}` : "", trades ? `${trades} ${trades === 1 ? "trade" : "trades"} waiting` : "", packReady ? "a free pack" : ""].filter(Boolean);
    if (todo.length) {
      out.push({ eyebrow: "Waiting on you", big: String(todo.length), tone: "text-primary", title: todo.length === 1 ? "One thing today" : `${todo.length} things today`, body: todo.join(" · ") });
    }
    return out;
  }, [lanes, recaps, trades, fixes, packReady, record]);

  const [i, setI] = useState(0);
  const close = () => {
    try { window.localStorage.setItem(DAY_KEY, todayKey()); } catch { /* storage unavailable */ }
    onClose();
  };
  useEffect(() => {
    if (!slides.length) { close(); return; }
    if (prefersReducedMotion()) return;
    const t = setTimeout(() => (i + 1 < slides.length ? setI(i + 1) : close()), 5000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [i, slides.length]);
  const s = slides[i];
  if (!s) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-background px-5 pb-[max(1.5rem,var(--safe-bottom))] pt-[calc(var(--safe-top,0px)+0.75rem)]" role="dialog" aria-label="Your day">
      <div className="start-opener-glow pointer-events-none absolute inset-0" aria-hidden />
      <div className="relative flex gap-1">
        {slides.map((_, n) => (
          <span key={n} className="h-[3px] flex-1 overflow-hidden rounded-full bg-foreground/20">
            <span className={cn("block h-full bg-foreground", n < i ? "w-full" : n === i ? "start-opener-bar" : "w-0")} />
          </span>
        ))}
      </div>
      <div className="relative mt-3 flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Your day · {i + 1} of {slides.length}</p>
        <button type="button" aria-label="Skip" onClick={close} className="flex h-8 w-8 items-center justify-center rounded-full bg-foreground/5"><X className="h-4 w-4" /></button>
      </div>
      <button type="button" className="relative flex flex-1 flex-col items-center justify-center text-center" onClick={() => (i + 1 < slides.length ? setI(i + 1) : close())} aria-label="Next">
        <p key={`e${i}`} className="start-fade text-[11px] font-extrabold uppercase tracking-[0.22em] text-primary">{s.eyebrow}</p>
        <p key={`b${i}`} className={cn("start-fade font-display text-[9rem] leading-[0.9]", s.tone)}>{s.big}</p>
        <p key={`t${i}`} className="start-fade font-display text-4xl leading-none">{s.title}</p>
        <p key={`d${i}`} className="start-fade mt-3 max-w-xs text-[15px] leading-snug text-muted-foreground">{s.body}</p>
      </button>
      <Button className="start-gold relative h-12 w-full" onClick={close}>Into the app</Button>
      <p className="relative mt-2 text-center text-[11px] text-muted-foreground">Once a day. Turn it off in Settings.</p>
    </div>
  );
}
