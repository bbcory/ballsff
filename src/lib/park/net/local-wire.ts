/**
 * Park online: a stand-in wire for trying the whole thing on one computer. Pages of the same site opened side by side
 * (tabs, windows, frames) hear each other through the browser itself; nothing leaves the machine. It behaves like the
 * real one where it matters: a page never hears itself, nothing is kept, and messages can be late or lost on request.
 * Test pages only (scripts/park/friends.tsx); the app uses supabase-wire.ts.
 */
import type { Wire } from "./types";

export function localWire(o: { ms?: number; lost?: number } = {}): Wire & { close: () => void } {
  const open = new Map<string, BroadcastChannel>();
  const ms = o.ms ?? 0;
  const lost = o.lost ?? 0;
  return {
    join(channel, hear) {
      if (open.has(channel)) return;
      const ch = new BroadcastChannel(`bb-${channel}`);
      ch.onmessage = (e) => hear(e.data);
      open.set(channel, ch);
    },
    leave(channel) {
      open.get(channel)?.close();
      open.delete(channel);
    },
    send(channel, message) {
      const ch = open.get(channel);
      if (!ch || (lost > 0 && Math.random() < lost)) return;
      // As plain text and back, as over the real wire: nothing that isn't plain data gets through.
      const text = JSON.stringify(message);
      const go = () => open.get(channel) === ch && ch.postMessage(JSON.parse(text));
      if (ms > 0) setTimeout(go, ms * (0.8 + Math.random() * 0.4));
      else go();
    },
    close() {
      for (const ch of open.values()) ch.close();
      open.clear();
    },
  };
}
