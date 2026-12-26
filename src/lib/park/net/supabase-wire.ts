/**
 * Park online: the real wire, over the app's realtime broadcast (the same service today's two-phone matches use).
 * Nothing sent on it is stored. One channel per name; a phone never hears its own messages.
 *
 * NOT YET RUN AGAINST THE SERVICE: written to the shape the tested link needs (types.ts Wire). The link has only been
 * proven on the pretend line (line.ts). First real use needs two or more phones and Cory.
 */
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Wire } from "./types";

export function supabaseWire(): Wire & { close: () => void } {
  const open = new Map<string, { ch: RealtimeChannel; ready: boolean }>();
  return {
    join(channel, hear) {
      if (open.has(channel)) return;
      const ch = supabase.channel(channel, { config: { broadcast: { self: false } } });
      const entry = { ch, ready: false };
      open.set(channel, entry);
      ch.on("broadcast", { event: "m" }, (m) =>
        hear((m as { payload?: unknown }).payload),
      ).subscribe((status) => {
        entry.ready = status === "SUBSCRIBED";
      });
    },
    leave(channel) {
      const e = open.get(channel);
      if (!e) return;
      open.delete(channel);
      void supabase.removeChannel(e.ch);
    },
    send(channel, message) {
      const e = open.get(channel);
      // Not joined yet: the link sends again by itself, so nothing is queued here.
      if (!e?.ready) return;
      void e.ch.send({ type: "broadcast", event: "m", payload: message });
    },
    close() {
      for (const e of open.values()) void supabase.removeChannel(e.ch);
      open.clear();
    },
  };
}
