import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Sparkles } from "lucide-react";

import { getCardAdminStats } from "@/lib/cards.functions";
import { explainerImage } from "@/lib/card-art";
import { SaveImageButton } from "./card-sheet";
import { openCardsIntro } from "./cards-intro";
import { Button } from "@/components/ui/button";

/** Site Admin: the shareable Player Cards explainer image, the walkthrough, and totals. */
export function AdminCardsTools() {
  const stats = useQuery({ queryKey: ["cards", "admin-stats"], queryFn: () => getCardAdminStats(), staleTime: 60_000 });
  const [url, setUrl] = useState<string | null>(null);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (!show) return;
    let alive = true;
    let made: string | null = null;
    void explainerImage().then((b) => {
      if (!alive || !b) return;
      made = URL.createObjectURL(b);
      setUrl(made);
    });
    return () => { alive = false; if (made) URL.revokeObjectURL(made); };
  }, [show]);

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4.5 w-4.5 text-primary" />
        <p className="font-bold">Player Cards</p>
      </div>
      {stats.data && (() => {
        const broken = stats.data.health.filter((h) => !h.ok);
        return broken.length === 0 ? (
          <p className="rounded-lg bg-surface-2 p-2.5 text-[12px] font-semibold text-success">Card database: every table and function is in place.</p>
        ) : (
          <div className="rounded-lg border border-destructive/60 bg-destructive/10 p-2.5 text-[12px]">
            <p className="font-semibold text-destructive">Card database isn't fully set up — {broken.length} missing piece{broken.length === 1 ? "" : "s"}</p>
            <p className="mt-1 text-muted-foreground">The newest card database update hasn't been applied yet (Publish doesn't apply database updates on its own). In Lovable's chat, say "apply pending database migrations", wait for it to finish, then reload this page.</p>
            <ul className="mt-1.5 space-y-0.5 font-mono text-[11px]">
              {broken.map((h) => <li key={h.name}><strong>{h.name}</strong>: {h.detail}</li>)}
            </ul>
          </div>
        );
      })()}
      {stats.data && (
        <div className="grid grid-cols-4 gap-2 text-center">
          {[
            ["Cards", stats.data.cards],
            ["Collectors", stats.data.collectors],
            ["Moment Cards", stats.data.moments],
            ["Claimed", stats.data.claims],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-lg bg-surface-2 p-2">
              <p className="font-display text-xl">{Number(value).toLocaleString()}</p>
              <p className="text-[10px] uppercase text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      )}
      <p className="text-xs text-muted-foreground">A tall image that explains the whole card system — Player Cards, packs, Set Cards, Multipliers, tiers and Moment Cards. Save it and send it to people.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <SaveImageButton make={explainerImage} filename="bb-sports-player-cards.png" title="BB Sports Player Cards" label="Save explainer image" />
        <Button type="button" variant="secondary" onClick={() => setShow((v) => !v)}>{show ? "Hide preview" : "Preview image"}</Button>
        <Button type="button" variant="secondary" onClick={openCardsIntro}>Open the walkthrough</Button>
      </div>
      {show && (
        <div className="mx-auto max-w-xs overflow-hidden rounded-xl border border-border">
          {url ? <img decoding="async" src={url} alt="Player Cards explainer" className="w-full" /> : <div className="flex h-40 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin" /></div>}
        </div>
      )}
    </div>
  );
}
