/**
 * Console → output link. The console sends every frame (and answers "hello"
 * when an output joins) on a realtime channel named after the pairing key,
 * plus a same-device BroadcastChannel so a pop-out window works offline.
 * Only someone with the key can see or send on the channel.
 */
import { useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { channelFor, readModel, type OnAirModel } from "@/lib/stream-console";

type Chan = ReturnType<typeof supabase.channel>;

export function useOnAirSender(key: string | null, model: OnAirModel) {
  const latest = useRef(model);
  latest.current = model;
  const chan = useRef<Chan | null>(null);
  const local = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (!key) return;
    const send = () => {
      void chan.current?.send({ type: "broadcast", event: "frame", payload: latest.current });
      local.current?.postMessage({ t: "frame", m: latest.current });
    };
    const c = supabase.channel(channelFor(key), { config: { broadcast: { self: false } } });
    c.on("broadcast", { event: "hello" }, () => send()).subscribe((status) => { if (status === "SUBSCRIBED") send(); });
    chan.current = c;
    if (typeof BroadcastChannel !== "undefined") {
      local.current = new BroadcastChannel(channelFor(key));
      local.current.onmessage = (e) => { if ((e.data as { t?: string })?.t === "hello") send(); };
    }
    // Heartbeat: an output that missed a frame catches up within a few seconds.
    const beat = window.setInterval(send, 4000);
    return () => { window.clearInterval(beat); void supabase.removeChannel(c); chan.current = null; local.current?.close(); local.current = null; };
  }, [key]);
  useEffect(() => {
    void chan.current?.send({ type: "broadcast", event: "frame", payload: model });
    local.current?.postMessage({ t: "frame", m: model });
  }, [model]);
}

export function useOnAirReceiver(key: string | null) {
  const [model, setModel] = useState<OnAirModel | null>(null);
  const [seen, setSeen] = useState<number>(0);
  useEffect(() => {
    if (!key) return;
    const take = (v: unknown) => { const m = readModel(v); if (m) { setModel(m); setSeen(Date.now()); } };
    const c = supabase.channel(channelFor(key), { config: { broadcast: { self: false } } });
    c.on("broadcast", { event: "frame" }, ({ payload }) => take(payload)).subscribe((status) => { if (status === "SUBSCRIBED") void c.send({ type: "broadcast", event: "hello", payload: {} }); });
    let local: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      local = new BroadcastChannel(channelFor(key));
      local.onmessage = (e) => { const d = e.data as { t?: string; m?: unknown }; if (d?.t === "frame") take(d.m); };
      local.postMessage({ t: "hello" });
    }
    return () => { void supabase.removeChannel(c); local?.close(); };
  }, [key]);
  return { model, seen };
}
