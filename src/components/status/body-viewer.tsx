import { Component, lazy, Suspense, useState, type ReactNode } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { Info, RotateCcw } from "lucide-react";

import type { Body3DProps } from "./body-3d";

const Body3D = lazy(() => import("./body-3d"));

function Fallback({ h }: { h: string }) {
  return <div className={`${h} flex items-center justify-center rounded-xl bg-surface-2 text-[12px] text-muted-foreground`}>Loading body view…</div>;
}

class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** Lazy 3D body with front/back/side shortcuts (the camera glides between them) and a reset. */
export function BodyViewer({ height = "h-80", initialView = "front", ...props }: Omit<Body3DProps, "view" | "className"> & { height?: string; initialView?: NonNullable<Body3DProps["view"]> }) {
  const [view, setView] = useState<NonNullable<Body3DProps["view"]>>(initialView);
  const [nonce, setNonce] = useState(0);
  const [credit, setCredit] = useState(false);
  return (
    <div className="relative overflow-hidden rounded-xl border border-border">
      <ClientOnly fallback={<Fallback h={height} />}>
        <ModelBoundary key={nonce} fallback={<div className={`${height} flex items-center justify-center rounded-xl bg-surface-2 text-[12px] text-muted-foreground`}>Body view couldn't load. Tap reset to retry.</div>}>
          <Suspense fallback={<Fallback h={height} />}>
            <Body3D key={nonce} {...props} view={view} className={`${height} w-full touch-none`} />
          </Suspense>
        </ModelBoundary>
      </ClientOnly>
      <div className="absolute left-2 top-2 flex gap-1">
        {(["front", "back", "side"] as const).map((v) => (
          <button key={v} type="button" onClick={() => setView(v)} className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${view === v ? "bg-primary text-primary-foreground" : "bg-background/70 text-muted-foreground"}`}>
            {v}
          </button>
        ))}
      </div>
      <button type="button" aria-label="Reset view" onClick={() => setNonce((n) => n + 1)} className="absolute right-2 top-2 rounded-md bg-background/70 p-1 text-muted-foreground">
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
      <button type="button" aria-label="About this model" onClick={() => setCredit((c) => !c)} className="absolute bottom-1 right-1.5 z-10 rounded-full p-1 text-muted-foreground/60 hover:text-muted-foreground">
        <Info className="h-3 w-3" />
      </button>
      {credit && (
        <div className="absolute bottom-6 right-1.5 z-10 max-w-[220px] rounded-lg border border-border/60 bg-background/90 px-2.5 py-1.5 text-[10px] leading-snug text-muted-foreground backdrop-blur">
          Anatomy model by <a href="https://www.z-anatomy.com" target="_blank" rel="noopener noreferrer" className="text-foreground">Z-Anatomy</a> (CC BY-SA 4.0), based on BodyParts3D (CC BY 4.0). Simplified for the app.
        </div>
      )}
      <p className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center text-[10px] text-muted-foreground">Drag to turn · pinch to zoom · tap a body part</p>
    </div>
  );
}
