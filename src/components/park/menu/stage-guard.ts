/**
 * The squad's pictures are never worth a screen: whatever throws while they are built or drawn is caught here, said once, and
 * whoever asked is told, so the card around them stands with its words and buttons.
 */
export function stageGuard(stop: () => void) {
  let broken = false;
  let told: (() => void) | undefined;
  /** Frames in a row that threw: one bad one is not the end of the stage. */
  let bad = 0;
  const fail = (e: unknown) => {
    if (broken) return;
    broken = true;
    console.error("squad stage", e);
    stop();
    told?.();
  };
  return {
    fail,
    run(draw: () => void) {
      if (broken) return;
      try {
        draw();
        bad = 0;
      } catch (e) {
        if (++bad >= 5) fail(e);
      }
    },
    broke(on: () => void) {
      told = on;
      if (broken) on();
    },
  };
}
