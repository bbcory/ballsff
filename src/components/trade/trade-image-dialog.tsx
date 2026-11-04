import { useEffect, useState } from "react";
import { Download, ImageIcon, Loader2 } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { tradeCardBlob, type TradeCardSpec } from "@/lib/trade-card";

export type ImageOption = { key: string; label: string; on: boolean };

/** Preview + toggles + save for the trade share image. `build` maps toggles to a card. */
export function TradeImageDialog({ open, onOpenChange, options, build, filename = "bb-trade.png" }: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  options: ImageOption[];
  build: (on: Record<string, boolean>, format: "post" | "story") => TradeCardSpec;
  filename?: string;
}) {
  const [on, setOn] = useState<Record<string, boolean>>(() => Object.fromEntries(options.map((o) => [o.key, o.on])));
  const [format, setFormat] = useState<"post" | "story">("post");
  const [url, setUrl] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true; setBusy(true); setBlob(null);
    void tradeCardBlob(build(on, format)).then((b) => {
      if (!alive) return;
      setBlob(b); setBusy(false);
      setUrl((old) => { if (old) URL.revokeObjectURL(old); return b ? URL.createObjectURL(b) : null; });
    }).catch(() => { if (alive) { setBlob(null); setUrl(null); setBusy(false); } });
    return () => { alive = false; };
  }, [open, on, format]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async () => {
    if (!blob) return;
    const { shareImage } = await import("@/lib/story-card");
    await shareImage(blob, format === "story" ? filename.replace(".png", "-story.png") : filename, "Trade check");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto p-4">
        <DialogHeader><DialogTitle className="flex items-center gap-2"><ImageIcon className="h-4 w-4" /> Save trade image</DialogTitle></DialogHeader>
        <div className="flex gap-1 rounded-xl bg-surface-2 p-1 text-xs font-semibold">
          {(["post", "story"] as const).map((f) => (
            <Button key={f} type="button" variant={format === f ? "secondary" : "ghost"} onClick={() => setFormat(f)} className="flex-1">{f === "post" ? "Post (4:5)" : "Story (9:16)"}</Button>
          ))}
        </div>
        <div className="relative mx-auto w-full max-w-[300px] overflow-hidden rounded-xl border border-border bg-surface-2" style={{ aspectRatio: format === "story" ? "9/16" : "4/5" }}>
          {url && <img src={url} alt="Trade image preview" className="h-full w-full object-contain" />}
          {busy && <div className="absolute inset-0 flex items-center justify-center bg-background/40"><Loader2 className="h-5 w-5 animate-spin" /></div>}
        </div>
        {options.length > 0 && (
          <div className="divide-y divide-border rounded-xl border border-border">
            {options.map((o) => (
              <label key={o.key} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                <span>{o.label}</span>
                <Switch checked={!!on[o.key]} onCheckedChange={(v) => setOn((s) => ({ ...s, [o.key]: v }))} />
              </label>
            ))}
          </div>
        )}
        <Button type="button" disabled={!blob || busy} onClick={() => void save()} className="h-11 w-full font-bold">
          <Download className="h-4 w-4" /> Save image
        </Button>
      </DialogContent>
    </Dialog>
  );
}
