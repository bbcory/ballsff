import { beforeEach, describe, expect, it, vi } from "vitest";

// A stand-in for the realtime service, shaped like the part of supabase-js the wire uses. The real one is not touched.
type Status = "SUBSCRIBED" | "TIMED_OUT" | "CLOSED" | "CHANNEL_ERROR";
class FakeChannel {
  sent: unknown[] = [];
  hear: ((m: { payload?: unknown }) => void) | null = null;
  status: ((s: Status) => void) | null = null;
  constructor(
    readonly name: string,
    readonly opts: unknown,
  ) {}
  on(kind: string, filter: { event: string }, fn: (m: { payload?: unknown }) => void) {
    expect(kind).toBe("broadcast");
    expect(filter).toEqual({ event: "m" });
    this.hear = fn;
    return this;
  }
  subscribe(fn: (s: Status) => void) {
    this.status = fn;
    return this;
  }
  send(m: unknown) {
    this.sent.push(m);
    return Promise.resolve("ok");
  }
}
const made: FakeChannel[] = [];
const removed: FakeChannel[] = [];
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    channel: (name: string, opts: unknown) => {
      const c = new FakeChannel(name, opts);
      made.push(c);
      return c;
    },
    removeChannel: (c: FakeChannel) => {
      removed.push(c);
      return Promise.resolve("ok");
    },
  },
}));
const { supabaseWire, REJOIN_AFTER } = await import("./supabase-wire");

describe("the real wire, against a stand-in for the service", () => {
  beforeEach(() => {
    made.length = 0;
    removed.length = 0;
  });

  it("opens one channel a name, never hears itself, and sends nothing until the service says it is joined", () => {
    const w = supabaseWire();
    const got: unknown[] = [];
    w.join("park-x", (m) => got.push(m));
    w.join("park-x", () => got.push("twice"));
    expect(made.length).toBe(1);
    expect(made[0]!.name).toBe("park-x");
    expect(made[0]!.opts).toEqual({ config: { broadcast: { self: false } } });
    // Not joined yet: nothing goes out (it would otherwise go by another road and be counted and delayed).
    w.send("park-x", { a: 1 });
    expect(made[0]!.sent).toEqual([]);
    made[0]!.status!("SUBSCRIBED");
    w.send("park-x", { a: 2 });
    expect(made[0]!.sent).toEqual([{ type: "broadcast", event: "m", payload: { a: 2 } }]);
    made[0]!.hear!({ payload: { b: 3 } });
    expect(got).toEqual([{ b: 3 }]);
  });

  it("stops sending while the line is down and goes on when the service joins it again", () => {
    const w = supabaseWire();
    w.join("park-y", () => undefined);
    const c = made[0]!;
    c.status!("SUBSCRIBED");
    w.send("park-y", 1);
    for (const down of ["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"] as const) {
      c.status!(down);
      w.send("park-y", 2);
      expect(c.sent.length).toBe(1);
      c.status!("SUBSCRIBED");
    }
    w.send("park-y", 3);
    expect(c.sent.length).toBe(2);
  });

  it("a channel never joined sends nothing; leaving and closing hang up", () => {
    const w = supabaseWire();
    w.send("park-nobody", 1);
    expect(made.length).toBe(0);
    w.join("park-a", () => undefined);
    w.join("park-b", () => undefined);
    made[0]!.status!("SUBSCRIBED");
    w.leave("park-a");
    expect(removed).toEqual([made[0]]);
    w.send("park-a", 1);
    expect(made[0]!.sent).toEqual([]);
    // Joining again after leaving opens a new one.
    w.join("park-a", () => undefined);
    expect(made.length).toBe(3);
    w.close();
    expect(removed.length).toBe(3);
    w.leave("park-b");
    expect(removed.length).toBe(3);
  });

  it("a channel that stays down is hung up and joined afresh, and what is heard still reaches the same listener", () => {
    vi.useFakeTimers();
    try {
      const w = supabaseWire();
      const got: unknown[] = [];
      w.join("park-z", (m) => got.push(m));
      const first = made[0]!;
      first.status!("SUBSCRIBED");
      // Down, and back by itself in time: nothing new is opened.
      first.status!("CHANNEL_ERROR");
      vi.advanceTimersByTime(REJOIN_AFTER - 500);
      first.status!("SUBSCRIBED");
      vi.advanceTimersByTime(REJOIN_AFTER * 2);
      expect(made.length).toBe(1);
      // Down and staying down (a phone back from a minute asleep): a fresh one.
      first.status!("CLOSED");
      vi.advanceTimersByTime(REJOIN_AFTER + 10);
      expect(made.length).toBe(2);
      expect(removed).toEqual([first]);
      const second = made[1]!;
      expect(second.name).toBe("park-z");
      w.send("park-z", 1);
      expect(second.sent).toEqual([]);
      second.status!("SUBSCRIBED");
      w.send("park-z", 2);
      expect(second.sent.length).toBe(1);
      second.hear!({ payload: "hello" });
      expect(got).toEqual(["hello"]);
      // The old one saying something late changes nothing; a fresh one that fails too is tried again; leaving stops it.
      first.status!("CLOSED");
      w.send("park-z", 3);
      expect(second.sent.length).toBe(2);
      second.status!("TIMED_OUT");
      vi.advanceTimersByTime(REJOIN_AFTER + 10);
      expect(made.length).toBe(3);
      made[2]!.status!("TIMED_OUT");
      w.leave("park-z");
      vi.advanceTimersByTime(REJOIN_AFTER * 3);
      expect(made.length).toBe(3);
    } finally {
      vi.useRealTimers();
    }
  });
});
