/**
 * Park online: a pretend line for tests and measurements. No service, no browser. Every phone gets a Wire; messages
 * take time, arrive unevenly (so sometimes out of order) and some never arrive. It also counts messages the way the
 * realtime service does: one for the sender and one for every phone joined to that channel.
 */
import type { Rng } from "@/lib/games/rng";
import type { Wire } from "./types";

export interface LineOptions {
  /** Delay from one phone to another, each way, in milliseconds. A fifth of it is uneven. */
  ms: number;
  /** The share of messages that never arrive (0 to 1). */
  lost: number;
  /** How long joining a channel takes before anything is heard on it. */
  joinMs?: number;
}

export class PretendLine {
  private now = 0;
  private readonly joined = new Map<
    string,
    Map<number, { hear: (m: unknown) => void; from: number }>
  >();
  private queue: { at: number; to: number; channel: string; text: string }[] = [];
  private readonly off = new Set<number>();
  /** Messages sent, and messages as the service counts them (sent + one per listener). */
  sent = 0;
  counted = 0;
  bytes = 0;
  readonly byKind: Record<string, number> = {};

  constructor(
    private readonly rng: Rng,
    readonly o: LineOptions,
  ) {}

  /** One phone's connection. `id` is anything that tells phones apart (the seat). */
  wire(id: number): Wire {
    return {
      join: (channel, hear) => {
        let c = this.joined.get(channel);
        if (!c) this.joined.set(channel, (c = new Map()));
        c.set(id, { hear, from: this.now + (this.o.joinMs ?? 250) });
      },
      leave: (channel) => void this.joined.get(channel)?.delete(id),
      send: (channel, message) => this.send(id, channel, message),
    };
  }

  /** A phone whose connection is down hears nothing and reaches nobody, but doesn't know it. */
  cut(id: number, down: boolean) {
    if (down) this.off.add(id);
    else this.off.delete(id);
  }
  /** A phone that closed the app: gone from every channel. */
  gone(id: number) {
    for (const c of this.joined.values()) c.delete(id);
    this.queue = this.queue.filter((q) => q.to !== id);
  }

  private send(from: number, channel: string, message: unknown) {
    const c = this.joined.get(channel);
    const me = c?.get(from);
    // Not joined yet (or cut off): it goes nowhere.
    if (!c || !me || me.from > this.now || this.off.has(from)) return;
    const text = JSON.stringify(message);
    const kind = (message as { y?: string } | null)?.y ?? "?";
    this.sent++;
    this.counted++;
    this.byKind[kind] = (this.byKind[kind] ?? 0) + 1;
    // Half of what is lost is lost on the way up (nobody gets it), half on the way down to one phone.
    const up = this.rng.next() < this.o.lost / 2;
    for (const [to, l] of c) {
      if (to === from || l.from > this.now) continue;
      this.counted++;
      this.byKind[kind] = (this.byKind[kind] ?? 0) + 1;
      this.bytes += text.length;
      if (up || this.rng.next() < this.o.lost / 2) continue;
      this.queue.push({
        at: this.now + this.o.ms * (0.8 + this.rng.next() * 0.4),
        to,
        channel,
        text,
      });
    }
  }

  /** Move time on and hand over everything that has arrived by then. */
  advance(now: number) {
    this.now = now;
    if (!this.queue.length) return;
    const due = this.queue.filter((q) => q.at <= now).sort((a, b) => a.at - b.at);
    if (!due.length) return;
    this.queue = this.queue.filter((q) => q.at > now);
    for (const q of due) {
      if (this.off.has(q.to)) continue;
      this.joined.get(q.channel)?.get(q.to)?.hear(JSON.parse(q.text));
    }
  }
}
