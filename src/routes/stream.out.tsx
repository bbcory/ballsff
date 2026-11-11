import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Radio } from "lucide-react";
import { OnAirFrame } from "@/components/stream/on-air";
import { useOnAirReceiver } from "@/components/stream/stream-sync";
import { isPairingKey } from "@/lib/stream-console";

/**
 * The on-air output: only the broadcast frame, full screen, following the
 * console it's paired with (?k=). Open it in the window or phone you share to
 * TikTok LIVE / OBS. No sign-in, no data of its own.
 */
export const Route = createFileRoute("/stream/out")({
  validateSearch: (s: Record<string, unknown>): { k?: string | undefined } => ({ k: isPairingKey(s["k"]) ? s["k"] : undefined }),
  head: () => ({ meta: [{ title: "BB Sports — On air" }, { name: "robots", content: "noindex, nofollow" }] }),
  component: StreamOut,
});

function StreamOut() {
  const { k } = Route.useSearch();
  const { model, seen } = useOnAirReceiver(k ?? null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 2000); return () => window.clearInterval(t); }, []);
  // Keep a phone's screen on while it's the stream output.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
    void nav.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => {});
    return () => { void lock?.release(); };
  }, []);
  const waiting = !model;
  const lost = model && now - seen > 15_000;
  return <div style={{ position: "fixed", inset: 0, background: "#000" }}>
    {model && <OnAirFrame model={model} className="sc-here-frame" />}
    {(waiting || !k) && <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#ddd", textAlign: "center", padding: 24, fontFamily: "Barlow, sans-serif" }}>
      <div><Radio style={{ margin: "0 auto", width: 40, height: 40, color: "#e5c06a" }} /><p style={{ marginTop: 12, fontSize: 20, fontWeight: 700 }}>{k ? "Waiting for your console…" : "Open this from your console's “Show on another device” link."}</p><p style={{ marginTop: 6, fontSize: 14, opacity: 0.7 }}>Creator → Live desk</p></div>
    </div>}
    {lost && <span style={{ position: "absolute", right: 8, top: 8, padding: "4px 8px", borderRadius: 6, background: "rgba(0,0,0,.6)", color: "#e5c06a", fontSize: 11, fontWeight: 700, opacity: 0.6 }}>reconnecting…</span>}
  </div>;
}
