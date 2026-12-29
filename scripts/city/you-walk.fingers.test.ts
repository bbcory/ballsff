import { expect, it, vi } from "vitest";

/** The thumb on the street, whatever number the phone gives a finger (an iPhone's can be below zero: he stood still, the camera turned). */
it("walks and looks with any finger, and lets go of one lifted elsewhere", async () => {
  type F = (e: Record<string, unknown>) => void;
  const on: Record<string, F[]> = {}, win: Record<string, F[]> = {};
  const el = () => ({ style: {} as Record<string, string>, append() {} });
  vi.stubGlobal("document", { createElement: el, body: { append() {} } });
  vi.stubGlobal("window", { innerWidth: 400, addEventListener: (k: string, f: F) => void (win[k] ??= []).push(f) });
  const cv = { style: {}, addEventListener: (k: string, f: F) => void (on[k] ??= []).push(f), setPointerCapture() {} };
  const { youWalk } = await import("./you-walk");
  const you = youWalk(cv as unknown as HTMLElement);
  const go = (k: string, e: Record<string, unknown>) => on[k]?.forEach((f) => f(e));
  for (const pointerId of [1, 0, -1, -1482736651]) {
    go("pointerdown", { pointerId, clientX: 80, clientY: 600 });
    go("pointermove", { pointerId, clientX: 80, clientY: 540 });
    expect(you.push().much).toBeGreaterThan(0.5);
    // Lifted over a sheet that opened: only the window hears it.
    win["pointerup"]!.forEach((f) => f({ pointerId }));
    expect(you.push().much).toBe(0);
    const was = you.view(5).yaw;
    go("pointerdown", { pointerId, clientX: 300, clientY: 600 });
    for (const clientX of [340, 390]) go("pointermove", { pointerId, clientX, clientY: 600 });
    expect(Math.abs(you.view(5).yaw - was)).toBeGreaterThan(0.05);
    go("pointerup", { pointerId });
  }
  // A thumb that starts on a speech bubble over the street: the canvas never hears it, he walks all the same.
  const bubble = { closest: () => true };
  win["pointerdown"]!.forEach((f) => f({ pointerId: 5, clientX: 80, clientY: 600, target: bubble }));
  win["pointermove"]!.forEach((f) => f({ pointerId: 5, clientX: 80, clientY: 540, target: bubble }));
  expect(you.push().much).toBeGreaterThan(0.5);
  win["pointerup"]!.forEach((f) => f({ pointerId: 5 }));
  expect(you.push().much).toBe(0);
  vi.unstubAllGlobals();
});
