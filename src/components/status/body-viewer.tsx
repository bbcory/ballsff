import { lazy, Suspense, useState } from "react";
import { ClientOnly } from "@tanstack/react-router";
import { RotateCcw } from "lucide-react";

import type { Body3DProps } from "./body-3d";

const Body3D = lazy(() => import("./body-3d"));

function Fallback({ h }: { h: string }) {
  return <div className={`${h} flex items-center justify-center rounded-xl bg-surface-2 text-[12px] text-muted-foreground`}>Loading body view…</div>;
}

/** Lazy 3D body with front/back/side shortcuts and a reset. */
export function BodyViewer({ height = "h-80", initialView = "front", ...props }: Omit<Body3DProps, "view" | "className"> & { height?: string; initialView?: NonNullable<Body3DProps["view"]> }) {
  const [view, setView] = useState<NonNullable<Body3DProps["view"]>>(initialView);
  const [nonce, setNonce] = useState(0);
  return (
    <div className="relative overflow-hidden rounded-xl border border-border">
      <ClientOnly fallback={<Fallback h={height} />}>
        <Suspense fallback={<Fallback h={height} />}>
          <Body3D key={`${view}-${nonce}`} {...props} view={view} className={`${height} w-full touch-none`} />
        </Suspense>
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
      <p className="pointer-events-none absolute bottom-1.5 left-0 right-0 text-center text-[10px] text-muted-foreground">Drag to turn · pinch to zoom · tap a body part</p>
    </div>
  );
}
