/**
 * Lazy entry for the Card Room: client only, three.js loads on demand, and any
 * failure (no WebGL, a crash while building) falls back to the list home.
 */
import { Component, lazy, Suspense, type ReactNode } from "react";
import { ClientOnly } from "@tanstack/react-router";

import type { RoomData, Station } from "./room-hub";
import type { RoomAction } from "./room-view";

const CardRoom = lazy(() => import("./room-view"));

class Boundary extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override componentDidCatch() { this.props.onFail(); }
  override render() { return this.state.failed ? null : this.props.children; }
}

/** A WebGL2 check before downloading anything. */
export function roomSupported(): boolean {
  if (typeof document === "undefined") return false;
  try { const c = document.createElement("canvas"); const ok = !!c.getContext("webgl2"); return ok; } catch { return false; }
}

function Loading() {
  return (
    <div className="absolute inset-0 flex items-center justify-center" style={{ background: "radial-gradient(70% 50% at 50% 35%, #2a1d14, #07080c 75%)" }}>
      <span className="bb-pulse text-[12px] font-bold uppercase tracking-[0.25em] text-white/60">Walking in…</span>
    </div>
  );
}

/** Fetch the room's code ahead of time (Cards screens call this while idle). */
export function preloadRoom() { void import("./room-view"); }

export function CardRoomLazy(props: { data: RoomData; action: (s: Station) => RoomAction; onFail: () => void; reduced?: boolean; roomKey?: string }) {
  return (
    <ClientOnly fallback={<Loading />}>
      <Boundary onFail={props.onFail}>
        <Suspense fallback={<Loading />}>
          <CardRoom {...props} />
        </Suspense>
      </Boundary>
    </ClientOnly>
  );
}
