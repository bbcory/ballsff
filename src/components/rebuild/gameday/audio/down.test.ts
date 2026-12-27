import { describe, expect, it } from "vitest";
import { FootEar } from "./foot";
import { everySound } from "./switches";
import type { PlaySim } from "@/lib/rebuild/play/sim";

describe("the man with the ball on the grass", () => {
  it("is heard once, when the picture has him down and not when the rules end the play", () => {
    everySound(true);
    const ear = new FootEar("lot", () => 0.5);
    const s = { result: null as object | null, ball: { held: "a", x: 20, y: 20 }, byId: new Map() };
    let h = 0.5;
    const at = (now: number) => (
      (ear.now = now),
      ear.down(s as unknown as PlaySim, () => h),
      ear.take().map((c) => c.id)
    );
    s.result = { kind: "run" };
    expect(at(1)).toEqual([]);
    h = 0.1;
    expect(at(1.3)).toEqual(["downStone"]);
    expect(at(1.4)).toEqual([]);
    everySound(false);
  });
});
