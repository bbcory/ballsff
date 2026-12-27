import { describe, expect, it } from "vitest";
import { Finish } from "./look3d";

describe("the field's finish, asked for at every game", () => {
  it("the same one again changes nothing, and going back and forth never grows the text", () => {
    let dropped = 0;
    const grade = {
      fragmentShader: "a\nvec2 q = vUv - 0.5;\nold\nc += ( fract( sin(1.0) ) );",
      dispose: () => void dropped++,
      needsUpdate: false,
    };
    const look = { grade, plain: "", finished: "" } as unknown as Finish;
    const ask = (s: string) => Finish.prototype.regrade.call(look, s);
    const night = "\nvec2 q = vUv - 0.5;\nnight",
      day = "\nvec2 q = vUv - 0.5;\nday";
    ask(night);
    const first = grade.fragmentShader;
    for (let k = 0; k < 8; k++) ask(night);
    expect(grade.fragmentShader).toBe(first);
    expect(dropped).toBe(1);
    for (let k = 0; k < 8; k++) (ask(day), ask(night));
    expect(grade.fragmentShader).toBe(first);
    // (And the program that is left behind is let go each time it changes.)
    expect(dropped).toBe(17);
  });
});
