import { describe, expect, it } from "vitest";
import { LIVE_POLL_MS, LIVE_POLL_PUSHED_MS, PUSH_PROOF_MS, livePollMs, notePush, notePushConnected, pushProven, warmGapMs } from "@/lib/fantasy-push";

describe("live fantasy fallback re-check", () => {
  it("stays at 6 seconds until the push is proven", () => {
    notePushConnected(false);
    expect(livePollMs(1_000_000)).toBe(LIVE_POLL_MS);
    // Connected but nothing has arrived: not proof.
    notePushConnected(true);
    expect(pushProven(1_000_000)).toBe(false);
    expect(livePollMs(1_000_000)).toBe(LIVE_POLL_MS);
  });
  it("slows down while pushes keep arriving, and speeds back up when they stop", () => {
    notePushConnected(true);
    notePush(1_000_000);
    expect(livePollMs(1_000_000 + 30_000)).toBe(LIVE_POLL_PUSHED_MS);
    expect(livePollMs(1_000_000 + PUSH_PROOF_MS - 1)).toBe(LIVE_POLL_PUSHED_MS);
    expect(livePollMs(1_000_000 + PUSH_PROOF_MS + 1)).toBe(LIVE_POLL_MS);
  });
  it("a dropped connection goes straight back to 6 seconds, and a reconnect needs fresh proof", () => {
    notePushConnected(true);
    notePush(2_000_000);
    notePushConnected(false);
    expect(livePollMs(2_000_001)).toBe(LIVE_POLL_MS);
    notePushConnected(true);
    expect(livePollMs(2_000_002)).toBe(LIVE_POLL_MS);
    notePush(2_000_003);
    expect(livePollMs(2_000_004)).toBe(LIVE_POLL_PUSHED_MS);
  });
  it("the background warm-up is frequent on fantasy screens and rare elsewhere", () => {
    expect(warmGapMs(true)).toBe(15_000);
    expect(warmGapMs(false)).toBe(90_000);
  });
});

import { pulsePingMs, signalWaitMs } from "@/lib/fantasy-push";

describe("faster live updates (fastLive switch)", () => {
  it("re-reads sooner after the server's signal only with the switch on", () => {
    expect(signalWaitMs(false)).toBe(1_500);
    expect(signalWaitMs(true)).toBe(400);
  });
  it("pings faster only on fantasy screens, and never faster than the server's own floor allows a pull", () => {
    expect(pulsePingMs(false, true)).toBe(8_000);
    expect(pulsePingMs(true, false)).toBe(8_000);
    expect(pulsePingMs(true, true)).toBe(6_000);
  });
});

