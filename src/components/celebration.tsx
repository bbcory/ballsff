/**
 * Full-screen celebration for the moments worth a screenshot: a new Player
 * Card, a claimed Moment Card, a level-up, a badge. Gold burst, the thing
 * rising into place, then Save and Done. Opened from anywhere with
 * celebrate(); mounted once in the root layout.
 */
import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Download, Send, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { haptic } from "@/lib/haptics";
import { shareImage } from "@/lib/story-card";
import { useDesignMode } from "@/components/design-mode";
import { openShare } from "@/components/chat/share-button";
import type { ShareInput } from "@/lib/chat-share";

export interface Celebration {
  kicker: string;
  title: string;
  sub?: string;
  /** The hero: a card, a moment, a badge. */
  hero: ReactNode;
  /** Builds an image for Save; omit to hide Save. */
  image?: (() => Promise<Blob | null>) | undefined;
  filename?: string;
  onClose?: (() => void) | undefined;
  /** Adds "Send" to share this moment into a chat. */
  share?: ShareInput | undefined;
}

const EVENT = "bb:celebrate";

export function celebrate(c: Celebration) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<Celebration>(EVENT, { detail: c }));
}

export function CelebrationHost() {
  const premium = useDesignMode() === "premium";
  const [queue, setQueue] = useState<Celebration[]>([]);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const on = (e: Event) => setQueue((q) => [...q, (e as CustomEvent<Celebration>).detail]);
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  const current = queue[0];
  useEffect(() => { if (current) haptic("success"); }, [current]);
  if (!premium || !current) return null;
  const close = () => { current.onClose?.(); setQueue((q) => q.slice(1)); };
  const save = async () => {
    if (!current.image || saving) return;
    setSaving(true);
    try {
      const blob = await current.image();
      if (!blob) throw new Error("no image");
      await shareImage(blob, current.filename ?? "bb-sports.png", current.title);
    } catch { toast.error("Couldn't save that image."); }
    finally { setSaving(false); }
  };
  return createPortal(
    <div className="bb-celebrate fixed inset-0 z-[150] flex flex-col items-center justify-center overflow-hidden bg-background/92 px-6 backdrop-blur-md" role="dialog" aria-modal="true" aria-label={current.title}>
      <div aria-hidden className="bb-celebrate-rays pointer-events-none absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2" />
      <div aria-hidden className="bb-celebrate-glow pointer-events-none absolute left-1/2 top-[42%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full" />
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} aria-hidden className="bb-spark pointer-events-none absolute left-1/2 top-[42%] h-1.5 w-1.5 rounded-full" style={{ "--a": `${(i / 14) * 360}deg`, "--d": `${120 + (i % 4) * 36}px`, animationDelay: `${0.25 + (i % 5) * 0.05}s` } as React.CSSProperties} />
      ))}
      <button type="button" onClick={close} aria-label="Close" className="absolute right-4 top-[max(1rem,var(--safe-top))] flex h-10 w-10 items-center justify-center rounded-full border border-border bg-surface-2/80 text-muted-foreground"><X className="h-5 w-5" /></button>
      <div className="relative flex w-full max-w-sm flex-col items-center text-center">
        <p className="bb-celebrate-kicker text-[11px] font-extrabold uppercase tracking-[0.3em] text-primary">{current.kicker}</p>
        <div className="bb-celebrate-hero mt-5 w-full">{current.hero}</div>
        <h2 className="bb-celebrate-title mt-6 font-display text-[40px] uppercase leading-[0.95]">{current.title}</h2>
        {current.sub ? <p className="bb-celebrate-sub mt-2 text-[14px] text-muted-foreground">{current.sub}</p> : null}
        <div className="bb-celebrate-actions mt-7 flex w-full gap-2">
          {current.image ? <Button type="button" variant="outline" className="h-12 flex-1 rounded-xl text-[14px] font-bold" disabled={saving} onClick={() => void save()}><Download className="h-4 w-4" />{saving ? "Saving…" : "Save"}</Button> : null}
          {current.share ? (
            <Button
              type="button"
              variant="outline"
              className="h-12 flex-1 rounded-xl text-[14px] font-bold"
              onClick={() => {
                const req = { share: current.share!, image: current.image, filename: current.filename };
                close();
                openShare(req);
              }}
            >
              <Send className="h-4 w-4" />Send
            </Button>
          ) : null}
          <Button type="button" className="h-12 flex-1 rounded-xl text-[14px] font-bold" onClick={close}>Done</Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
