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

/** A channel that has been down this long is hung up and joined afresh (a phone back from a minute asleep often needs it). */
export const REJOIN_AFTER = 3000;

export function supabaseWire(): Wire & { close: () => void } {
  type Entry = {
    ch: RealtimeChannel;
    ready: boolean;
    hear: (m: unknown) => void;
    timer: ReturnType<typeof setTimeout> | null;
  };
  const open = new Map<string, Entry>();
  const sub = (channel: string, entry: Entry) => {
    const ch = supabase.channel(channel, { config: { broadcast: { self: false } } });
    entry.ch = ch;
    entry.ready = false;
    ch.on("broadcast", { event: "m" }, (m) =>
      entry.hear((m as { payload?: unknown }).payload),
    ).subscribe((status) => {
      // (A channel this wire has already replaced or left has nothing more to say.)
      if (open.get(channel) !== entry || entry.ch !== ch) return;
      entry.ready = status === "SUBSCRIBED";
      if (entry.ready) {
        if (entry.timer) clearTimeout(entry.timer);
        entry.timer = null;
      } else if (!entry.timer)
        // Down. The service's own client usually joins it again; if it hasn't in a few seconds, start afresh.
        entry.timer = setTimeout(() => {
          entry.timer = null;
          if (open.get(channel) !== entry || entry.ready) return;
          void supabase.removeChannel(ch);
          sub(channel, entry);
        }, REJOIN_AFTER);
    });
  };
  return {
    join(channel, hear) {
      if (open.has(channel)) return;
      const entry: Entry = {
        ch: null as unknown as RealtimeChannel,
        ready: false,
        hear,
        timer: null,
      };
      open.set(channel, entry);
      sub(channel, entry);
    },
    leave(channel) {
      const e = open.get(channel);
      if (!e) return;
      open.delete(channel);
      if (e.timer) clearTimeout(e.timer);
      void supabase.removeChannel(e.ch);
    },
    send(channel, message) {
      const e = open.get(channel);
      // Not joined yet: the link sends again by itself, so nothing is queued here.
      if (!e?.ready) return;
      void e.ch.send({ type: "broadcast", event: "m", payload: message });
    },
    up(channel) {
      return open.get(channel)?.ready === true;
    },
    close() {
      for (const e of open.values()) {
        if (e.timer) clearTimeout(e.timer);
        void supabase.removeChannel(e.ch);
      }
      open.clear();
    },
  };
}
