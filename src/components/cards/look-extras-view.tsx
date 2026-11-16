/**
 * React mounts for the Look Lab extras (look-extras.ts): the store shelf, the
 * binder and the Moments wall. Each builds its scene once into a div and tears
 * it down on unmount. Site admin only, made-up data, nothing is read or written.
 */
import { useEffect, useRef, useState } from "react";

import type { MomentArtSpec } from "@/lib/card-art";
import { binderSlots, BinderView, buildMomentsWall, paintShelf, type BinderSlot, type ShelfHit } from "./look-extras";

/** The store wall: tap a hanging pack to open one, or a box on the shelf to break it. */
export function ShelfMount({ onPick }: { onPick: (set: number, kind: "pack" | "box") => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const hits = useRef<ShelfHit[]>([]);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const r = c.getBoundingClientRect();
    hits.current = paintShelf(c, Math.max(280, r.width), Math.max(380, r.height));
    return () => { c.width = 1; c.height = 1; };
  }, []);
  return (
    <canvas
      ref={ref}
      className="block h-full w-full select-none"
      role="img"
      aria-label="Store shelf: packs and boxes for all six sets"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        const hit = [...hits.current].reverse().find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h);
        if (hit) onPick(hit.set, hit.kind);
      }}
    />
  );
}

export function BinderMount({ set, color, onOpen }: { set: number; color: string; onOpen: (slot: BinderSlot) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const viewRef = useRef<BinderView | null>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const v = new BinderView(root, binderSlots(set), color, (s) => openRef.current(s));
    viewRef.current = v;
    return () => { viewRef.current = null; v.destroy(); };
  }, [set, color]);
  return (
    <div className="relative h-full w-full">
      <div ref={ref} className="absolute inset-0 select-none" data-no-pull data-no-tab-swipe style={{ touchAction: "pan-y" }} />
      <div className="pointer-events-none absolute inset-x-0 bottom-9 flex justify-between px-3">
        <button type="button" onClick={() => viewRef.current?.turn(-1)} aria-label="Previous page" className="pointer-events-auto h-10 w-10 rounded-full bg-white/10 text-lg">‹</button>
        <button type="button" onClick={() => viewRef.current?.turn(1)} aria-label="Next page" className="pointer-events-auto h-10 w-10 rounded-full bg-white/10 text-lg">›</button>
      </div>
    </div>
  );
}

export function MomentsMount() {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<{ spec: MomentArtSpec; url: string } | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    return buildMomentsWall(root, (spec, c) => { let url = ""; try { url = c.toDataURL("image/png"); } catch { url = ""; } setZoom({ spec, url }); });
  }, []);
  return (
    <div className="relative h-full w-full">
      <div ref={ref} className="absolute inset-0 select-none" />
      {zoom && (
        <button type="button" onClick={() => setZoom(null)} className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/80 p-5" aria-label="Close Moment">
          {zoom.url && <img src={zoom.url} alt={`${zoom.spec.name}: ${zoom.spec.headline}`} className="w-full max-w-md rounded-xl shadow-2xl" draggable={false} />}
          <span className="font-display text-2xl uppercase leading-none text-white">{zoom.spec.headline}</span>
          <span className="text-[12px] text-white/70">{zoom.spec.name} · {zoom.spec.milestone} · {zoom.spec.copyNo}/{zoom.spec.copies}</span>
        </button>
      )}
    </div>
  );
}
