import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Image as ImageIcon, X } from "lucide-react";
import { toast } from "sonner";

import { draftStateQuery, teamOwnersQuery } from "@/lib/engine-queries";
import { buildRulesSheet } from "@/lib/league-rules-sheet";
import type { LeagueSettings } from "@/lib/league-settings";

/**
 * "League rules image" button + full-screen viewer. Each page is a phone-screen
 * image (9:16) sized to fit between the top and bottom bars, so nothing is cut off.
 */
export function LeagueRulesButton({ leagueId, leagueName, season, settings }: { leagueId: string; leagueName: string; season: number | null; settings: LeagueSettings }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-3 rounded-2xl border border-dynasty/40 bg-gradient-to-r from-dynasty/15 to-transparent px-4 py-3 text-left active:bg-dynasty/10"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-dynasty/40 bg-dynasty/10 text-dynasty">
          <ImageIcon className="h-5 w-5" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">League rules image</span>
          <span className="block text-[11px] text-muted-foreground">Roster, scoring, draft, playoffs and more as pictures to send your league.</span>
        </span>
      </button>
      {open && <RulesViewer leagueId={leagueId} leagueName={leagueName} season={season} settings={settings} onClose={() => setOpen(false)} />}
    </>
  );
}

function RulesViewer({ leagueId, leagueName, season, settings, onClose }: { leagueId: string; leagueName: string; season: number | null; settings: LeagueSettings; onClose: () => void }) {
  const owners = useQuery(teamOwnersQuery(leagueId));
  const draft = useQuery(draftStateQuery(leagueId));
  const [pages, setPages] = useState<{ blobs: Blob[]; urls: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [saving, setSaving] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  const ready = !owners.isLoading && !draft.isLoading;
  const sheet = useMemo(() => {
    if (!ready) return null;
    const teams = [...(owners.data?.teams ?? [])]
      .sort((a, b) => (a.slot ?? 99) - (b.slot ?? 99))
      .map((t) => ({ name: t.name ?? "Team", manager: t.ownerName ?? null }));
    const commissioners = (owners.data?.members ?? []).filter((m) => m.role === "commissioner" || m.role === "co_commissioner").map((m) => m.name);
    const d = draft.data?.draft as { status?: string; kind?: string | null; completed_at?: string | null; rounds?: number | null } | null | undefined;
    return buildRulesSheet({
      name: leagueName,
      season,
      settings,
      teams,
      commissioners,
      draft: d ? { status: d.status ?? null, kind: d.kind ?? null, completedAt: d.completed_at ?? null, rounds: d.rounds ?? null } : null,
    });
  }, [ready, owners.data, draft.data, leagueName, season, settings]);

  useEffect(() => {
    if (!sheet) return;
    let urls: string[] = [];
    let cancelled = false;
    (async () => {
      try {
        const { drawRulesPages } = await import("@/lib/league-rules-card");
        const blobs = await drawRulesPages(sheet);
        if (cancelled) return;
        urls = blobs.map((b) => URL.createObjectURL(b));
        setPages({ blobs, urls });
      } catch (e) {
        if (!cancelled) setError((e as Error).message || "Couldn't make the images.");
      }
    })();
    return () => { cancelled = true; urls.forEach((u) => URL.revokeObjectURL(u)); };
  }, [sheet]);

  // Lock the page behind the viewer.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, []);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    setIndex(Math.round(el.scrollTop / Math.max(1, el.clientHeight)));
  };

  const fileBase = leagueName.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "league";
  const save = async (which: "one" | "all") => {
    if (!pages) return;
    setSaving(true);
    try {
      const { saveRulesPages } = await import("@/lib/league-rules-card");
      const list = which === "all" ? pages.blobs : [pages.blobs[index]!];
      const how = await saveRulesPages(list, which === "all" ? `${fileBase}-rules` : `${fileBase}-rules-p${index + 1}`);
      if (how === "photos") toast.success(list.length > 1 ? `Saved ${list.length} pages to Photos` : "Saved to Photos");
      else if (how === "downloaded") toast.success(list.length > 1 ? `Downloaded ${list.length} images` : "Downloaded");
    } catch {
      toast.error("Couldn't save the images.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-black" role="dialog" aria-modal="true" aria-label="League rules">
      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 bg-black/80 px-3 pb-2 pt-[max(env(safe-area-inset-top),0.5rem)] backdrop-blur">
        <button type="button" onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full bg-surface-2 text-foreground">
          <X className="h-5 w-5" />
        </button>
        <span className="min-w-0 flex-1 truncate text-center text-sm font-semibold">{leagueName}</span>
        <span className="w-10 text-right text-xs tabular-nums text-muted-foreground">{pages ? `${index + 1}/${pages.urls.length}` : ""}</span>
      </div>

      <div ref={scroller} onScroll={onScroll} className="h-[100dvh] snap-y snap-mandatory overflow-y-auto overflow-x-hidden overscroll-contain">
        {!pages && !error && (
          <div className="flex h-[100dvh] items-center justify-center text-sm text-muted-foreground">Making your league's rules images…</div>
        )}
        {error && <div className="flex h-[100dvh] items-center justify-center px-6 text-center text-sm text-destructive">{error}</div>}
        {pages?.urls.map((u, i) => (
          <div
            key={u}
            className="flex h-[100dvh] snap-start snap-always items-center justify-center px-2 pb-[calc(max(env(safe-area-inset-bottom),0.5rem)+4.25rem)] pt-[calc(max(env(safe-area-inset-top),0.5rem)+3.25rem)]"
          >
            <img loading="lazy" decoding="async" src={u} alt={`League rules page ${i + 1}`} className="max-h-full max-w-full rounded-xl object-contain shadow-2xl" draggable={false} />
          </div>
        ))}
      </div>

      <div className="absolute inset-x-0 bottom-0 z-10 flex gap-2 bg-black/80 px-3 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2 backdrop-blur">
        <button type="button" disabled={!pages || saving} onClick={() => void save("one")} className="h-12 flex-1 rounded-xl border border-border bg-surface-2 text-sm font-bold disabled:opacity-50">
          Save this page
        </button>
        <button type="button" disabled={!pages || saving} onClick={() => void save("all")} className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-dynasty text-sm font-black uppercase text-background disabled:opacity-50">
          <Download className="h-4 w-4" /> Save all{pages ? ` ${pages.urls.length}` : ""}
        </button>
      </div>
    </div>
  );
}
