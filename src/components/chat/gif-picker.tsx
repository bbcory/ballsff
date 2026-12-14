import { useEffect, useState } from "react";

import { searchGifs, type GifResult } from "@/lib/gif.functions";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { LoadingLine } from "@/components/loading";

export function GifPicker({
  open,
  onOpenChange,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (gif: GifResult) => void;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<GifResult[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      void searchGifs({ data: { q } }).then((res) => {
        if (!active) return;
        setConfigured(res.configured);
        setResults(res.results);
        setLoading(false);
      });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, open]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="h-[70vh] bg-background pb-[max(1rem,var(--safe-bottom))]"
      >
        <SheetHeader>
          <SheetTitle className="uppercase tracking-tight">GIFs</SheetTitle>
        </SheetHeader>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search GIFs…"
          className="mt-3 h-11 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm outline-none"
        />
        <div className="mt-3 h-[calc(70vh-9rem)] overflow-y-auto">
          {!configured ? (
            <p className="p-4 text-sm text-muted-foreground">
              GIF search needs a free GIPHY key before it can turn on. Ask for it to be added and

              this opens right up.
            </p>
          ) : loading && results.length === 0 ? (
            <LoadingLine className="p-4 text-sm text-muted-foreground">Loading…</LoadingLine>
          ) : results.length === 0 ? (
            <p className="p-4 text-sm text-muted-foreground">Nothing matched that.</p>
          ) : (
            <div className="columns-2 gap-2 [column-fill:_balance]">
              {results.map((gif) => (
                <button
                  key={gif.id}
                  type="button"
                  onClick={() => {
                    onPick(gif);
                    onOpenChange(false);
                  }}
                  className="mb-2 block w-full overflow-hidden rounded-xl border border-border"
                >
                  <img decoding="async" src={gif.preview} alt="" loading="lazy" className="w-full" />
                </button>
              ))}
            </div>
          )}
          {configured && (
            <p className="py-2 text-center text-[11px] uppercase tracking-widest text-muted-foreground">Powered by GIPHY</p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
