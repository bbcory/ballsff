import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, Copy, Download, ExternalLink, ImagePlus, X } from "lucide-react";
import { toast } from "sonner";

import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { shareImage } from "@/lib/story-card";
import { HEADER_PANEL_ID, SEARCH_PANEL_IDS, STORE_CREATIVE, STORE_LIMITS, STORE_LISTING, STORE_PANELS, STORE_SIZES, creativeFileName, listingOverruns, storeFileName, type StoreCreative, type StoreSize, type StoreSizeId } from "@/lib/store-kit";

export const Route = createFileRoute("/_league/admin_/store")({
  head: () => ({
    meta: [
      { title: "App Store Kit — BB Sports Admin" },
      { name: "description", content: "Build App Store screenshots and copy the listing text." },
    ],
  }),
  component: StoreKit,
});

type Shots = Record<string, Blob | undefined>;

function StoreKit() {
  const [sizeId, setSizeId] = useState<StoreSizeId>("iphone69");
  const [shots, setShots] = useState<Shots>({});
  const [busy, setBusy] = useState<string | null>(null);
  const size = STORE_SIZES.find((s) => s.id === sizeId) ?? STORE_SIZES[0];
  const ready = STORE_PANELS.filter((p) => shots[p.id]).length;

  async function render(panelId: string) {
    const panel = STORE_PANELS.find((p) => p.id === panelId)!;
    const { renderStorePanel } = await import("@/lib/store-kit-canvas");
    return renderStorePanel(panel, size, shots[panelId] ?? null);
  }

  async function saveOne(panelId: string) {
    setBusy(panelId);
    try {
      const i = STORE_PANELS.findIndex((p) => p.id === panelId);
      const panel = STORE_PANELS[i];
      if (!panel) return;
      const blob = await render(panelId);
      await shareImage(blob, storeFileName(panel, size, i), `BB Sports App Store ${i + 1}`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't build the image."); }
    finally { setBusy(null); }
  }

  async function saveAll() {
    for (const p of STORE_PANELS) {
      if (!shots[p.id]) continue;
      await saveOne(p.id);
    }
    toast.success(`Saved ${ready} screenshot${ready === 1 ? "" : "s"}`);
  }

  return (
    <AdminShell title="App Store Kit" description="Take a raw screenshot of each screen in the app, drop it in here, and get the finished App Store image back at the exact size Apple wants. Listing text is below.">
      <div className="space-y-4">
        <section className="panel space-y-3 p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">How it works</p>
          <ol className="list-decimal space-y-1 pl-5 text-[13px] text-muted-foreground">
            <li>Open the screen named on each card (the Open link), get it looking right, and take a normal phone screenshot.</li>
            <li>Come back here and tap <b>Add screenshot</b> on that card and pick it from Photos.</li>
            <li>Tap <b>Save</b> on each card (or <b>Save all</b>). Each finished image lands in Photos at {size.w} × {size.h}.</li>
            <li>In App Store Connect, upload them in this order. Switch to <b>iPad 13"</b> and save again for the iPad set (same screenshots, no phone frame).</li>
            <li>The <b>Search results</b> and <b>Header</b> images below build themselves from the same screenshots.</li>
          </ol>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap rounded-lg bg-surface-2 p-1">
              {STORE_SIZES.map((s) => (
                <button key={s.id} type="button" onClick={() => setSizeId(s.id)} aria-pressed={sizeId === s.id}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${sizeId === s.id ? "bg-background text-foreground shadow-sm" : "text-muted-foreground"}`}>
                  {s.label}
                </button>
              ))}
            </div>
            <span className="text-xs text-muted-foreground">{size.hint}</span>
            <Button size="sm" className="ml-auto" disabled={!ready || busy != null} onClick={() => void saveAll()}>
              <Download className="mr-1.5 h-4 w-4" />Save all ({ready}/{STORE_PANELS.length})
            </Button>
          </div>
        </section>

        <section className="space-y-3">
          {STORE_PANELS.map((p, i) => (
            <PanelCard key={p.id} index={i} panel={p} size={size} shot={shots[p.id]} busy={busy === p.id}
              onShot={(b) => setShots((s) => ({ ...s, [p.id]: b }))}
              onSave={() => void saveOne(p.id)} />
          ))}
        </section>

        <section className="space-y-3">
          <div>
            <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Search results and header</h2>
            <p className="mt-1 text-[12px] text-muted-foreground">App Store Connect → the version → Header and Search Results. Both are optional and built to look different: search shows what the app is with three screens, the header is one idea. Everything important sits inside Apple's safe area.</p>
          </div>
          {STORE_CREATIVE.map((c) => {
            const ids = c.id === "search" ? [...SEARCH_PANEL_IDS] : [HEADER_PANEL_ID];
            return <CreativeCard key={c.id} creative={c} shots={ids.map((id) => shots[id] ?? null)} labels={ids.map((id) => STORE_PANELS.find((p) => p.id === id)?.headline ?? id)} />;
          })}
        </section>

        <PreviewVideo />

        <ListingCopy />
      </div>
    </AdminShell>
  );
}

function PanelCard({ index, panel, size, shot, busy, onShot, onSave }: {
  index: number; panel: (typeof STORE_PANELS)[number]; size: StoreSize; shot: Blob | undefined; busy: boolean;
  onShot: (b: Blob | undefined) => void; onSave: () => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const [preview, setPreview] = useState<string | null>(null);

  // Live preview of the finished panel, re-drawn when the screenshot or size changes.
  useEffect(() => {
    let url: string | null = null, cancelled = false;
    (async () => {
      try {
        const { renderStorePanel } = await import("@/lib/store-kit-canvas");
        const blob = await renderStorePanel(panel, size, shot ?? null);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      } catch { if (!cancelled) setPreview(null); }
    })();
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [panel, size, shot]);

  return (
    <article className="panel flex gap-3 p-3">
      <div className="w-[34%] shrink-0">
        <div className="relative overflow-hidden rounded-lg border border-border bg-surface-2" style={{ aspectRatio: `${size.w} / ${size.h}` }}>
          {preview ? <img loading="lazy" decoding="async" src={preview} alt="" className="h-full w-full object-cover" /> : null}
          <span className="absolute left-1.5 top-1.5 rounded-md bg-background/80 px-1.5 py-0.5 text-[10px] font-bold">{index + 1}</span>
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="font-display text-2xl leading-none">{panel.headline}</p>
          <p className="mt-1 text-[12px] leading-snug text-muted-foreground">{panel.sub}</p>
        </div>
        <p className="text-[12px] leading-snug"><b>Shot:</b> {panel.shot}</p>
        <div className="flex flex-wrap items-center gap-1.5">
          <button type="button" onClick={() => void navigate({ href: panel.route })} className="inline-flex min-h-9 items-center gap-1 rounded-full border border-border bg-surface-2 px-3 text-xs font-semibold">
            <ExternalLink className="h-3.5 w-3.5" />Open {panel.route}
          </button>
          <input ref={fileRef} type="file" accept="image/*" className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) onShot(f); e.target.value = ""; }} />
          <Button size="sm" variant={shot ? "secondary" : "default"} onClick={() => fileRef.current?.click()}>
            {shot ? <Check className="mr-1 h-3.5 w-3.5" /> : <ImagePlus className="mr-1 h-3.5 w-3.5" />}{shot ? "Replace" : "Add screenshot"}
          </Button>
          {shot ? (
            <>
              <Button size="sm" disabled={busy} onClick={onSave}><Download className="mr-1 h-3.5 w-3.5" />{busy ? "Building…" : "Save"}</Button>
              <button type="button" aria-label="Remove screenshot" onClick={() => onShot(undefined)} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted-foreground"><X className="h-4 w-4" /></button>
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function CreativeCard({ creative, shots, labels }: { creative: StoreCreative; shots: Array<Blob | null>; labels: string[] }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const missing = labels.filter((_, i) => !shots[i]);
  useEffect(() => {
    let url: string | null = null, cancelled = false;
    (async () => {
      try {
        const { renderCreative } = await import("@/lib/store-kit-canvas");
        const blob = await renderCreative(creative, shots, labels);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setPreview(url);
      } catch { if (!cancelled) setPreview(null); }
    })();
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [creative, ...shots]); // eslint-disable-line react-hooks/exhaustive-deps
  async function save() {
    setBusy(true);
    try {
      const { renderCreative } = await import("@/lib/store-kit-canvas");
      await shareImage(await renderCreative(creative, shots, labels), creativeFileName(creative), `BB Sports ${creative.label}`);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't build the image."); }
    finally { setBusy(false); }
  }
  const s = creative.safe;
  return (
    <article className="panel space-y-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{creative.label} <span className="text-xs font-normal text-muted-foreground">{creative.hint}</span></p>
          <p className="text-[11px] leading-snug text-muted-foreground">
            {missing.length ? `Uses your screenshot${labels.length === 1 ? "" : "s"} for: ${labels.join(", ")}. Still missing: ${missing.join(", ")}.` : `Built from: ${labels.join(", ")}.`}
          </p>
        </div>
        <Button size="sm" disabled={busy || missing.length > 0} onClick={() => void save()}><Download className="mr-1 h-3.5 w-3.5" />{busy ? "Building…" : "Save"}</Button>
      </div>
      <div className="relative overflow-hidden rounded-lg border border-border bg-surface-2" style={{ aspectRatio: `${creative.w} / ${creative.h}` }}>
        {preview ? <img loading="lazy" decoding="async" src={preview} alt="" className="h-full w-full object-cover" /> : null}
        {/* Apple's safe area: what survives every crop. */}
        <div aria-hidden className="pointer-events-none absolute border border-dashed border-white/50" style={{ left: `${(s.x / creative.w) * 100}%`, top: `${(s.y / creative.h) * 100}%`, width: `${(s.w / creative.w) * 100}%`, height: `${(s.h / creative.h) * 100}%` }} />
      </div>
      <p className="text-[11px] text-muted-foreground">The dashed box is the safe area and isn't in the saved image.</p>
    </article>
  );
}

const PREVIEW_BEATS: Array<[string, string, string]> = [
  ["0–4 s", "/live", "A live game: a play card arriving and the win chance moving."],
  ["4–9 s", "/matchups", "Your matchup with projections, then tap a player to open his card."],
  ["9–19 s", "/cards?view=packs", "Open a pack: pull the rip slowly, let the cards rise, tap through to the best card."],
  ["19–24 s", "/cards?view=trades", "Trade Center: open the builder and pick a card on each side."],
  ["24–28 s", "/lab/trade", "Trade Calculator: drop two players in, Value Grade lands."],
  ["28–30 s", "/start", "End on the Fantasy / Live start screen with the logo."],
];

function PreviewVideo() {
  return (
    <section className="panel space-y-2 p-4">
      <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">App preview video</h2>
      <p className="text-[12px] text-muted-foreground">Apple needs 15–30 seconds of real app footage: 886 × 1920, 30 frames a second, H.264 with a stereo AAC sound track. Screen-record these clips on your phone (Do Not Disturb on, full battery, good signal), then send them to Claude to cut to the exact format. For iPad the same cut is exported at 1200 × 1600.</p>
      <ol className="space-y-1.5">
        {PREVIEW_BEATS.map(([t, route, what]) => (
          <li key={t} className="flex gap-2 text-[12px]">
            <span className="w-14 shrink-0 font-semibold tabular-nums">{t}</span>
            <span className="min-w-0"><b>{route}</b> — {what}</span>
          </li>
        ))}
      </ol>
      <p className="text-[11px] text-muted-foreground">Record each clip a few seconds longer than listed. The poster frame is taken at 5 seconds, so the matchup screen is what people see before it plays.</p>
    </section>
  );
}

function ListingCopy() {
  const over = listingOverruns();
  const fields: { key: keyof typeof STORE_LISTING; label: string; hint: string }[] = [
    { key: "name", label: "Name", hint: "App Store Connect → App Information" },
    { key: "subtitle", label: "Subtitle", hint: "Under the name in the store" },
    { key: "promo", label: "Promotional text", hint: "Editable any time without a new build — swap it when something big ships" },
    { key: "keywords", label: "Keywords", hint: "Comma-separated, no spaces; words in the name and subtitle are already counted" },
    { key: "description", label: "Description", hint: "First two lines show before “more” — they carry the pitch" },
    { key: "whatsNew", label: "What's New", hint: "Paste into the version's release notes" },
  ];
  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted-foreground">Listing text</h2>
        {over.length ? <span className="text-xs text-destructive">Over limit: {over.join(", ")}</span> : <span className="text-xs text-muted-foreground">All within Apple's limits</span>}
      </div>
      {fields.map((f) => (
        <CopyField key={f.key} label={f.label} hint={f.hint} value={STORE_LISTING[f.key]} max={STORE_LIMITS[f.key]} />
      ))}
    </section>
  );
}

function CopyField({ label, hint, value, max }: { label: string; hint: string; value: string; max: number }) {
  const [open, setOpen] = useState(value.length <= 170);
  async function copy() {
    try { await navigator.clipboard.writeText(value); toast.success(`${label} copied`); }
    catch { toast.error("Couldn't copy — long-press the text instead."); }
  }
  return (
    <article className="panel space-y-2 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-semibold">{label} <span className={`text-xs font-normal ${value.length > max ? "text-destructive" : "text-muted-foreground"}`}>{value.length}/{max}</span></p>
          <p className="text-[11px] leading-snug text-muted-foreground">{hint}</p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => void copy()}><Copy className="mr-1 h-3.5 w-3.5" />Copy</Button>
      </div>
      <pre className={`whitespace-pre-wrap break-words rounded-lg bg-surface-2 p-2.5 font-sans text-[13px] leading-snug ${open ? "" : "max-h-24 overflow-hidden"}`}>{value}</pre>
      {value.length > 170 ? (
        <button type="button" onClick={() => setOpen((o) => !o)} className="text-xs font-semibold text-primary">{open ? "Show less" : "Show all"}</button>
      ) : null}
    </article>
  );
}
