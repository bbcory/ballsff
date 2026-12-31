import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { clearName, isFamous, pickName } from "./famous";

describe("famous names", () => {
  it("moves a famous pairing on to the next surname, past taken ones", () => {
    const lasts = ["Bryant", "Banks", "Stone"];
    expect(isFamous("Kobe Bryant Jr.")).toBe(true);
    expect(clearName("Kobe", "Bryant", lasts)).toBe("Kobe Banks");
    expect(clearName("Kobe", "Bryant", lasts, (n) => n === "Kobe Banks")).toBe("Kobe Stone");
    expect(clearName("Kobe", "Stone", lasts)).toBe("Kobe Stone");
    expect(clearName("Kobe", "Bryant", lasts, () => true)).toBe("Kobe Bryant");
  });
  it("throws the same dice as before", () => {
    const a = makeRng(7), b = makeRng(7);
    for (let i = 0; i < 200; i++) {
      const f = a.pick(["Kobe", "Sam"]), l = a.pick(["Bryant", "Stone"]);
      const n = pickName(b, ["Kobe", "Sam"], ["Bryant", "Stone"]);
      expect(n).toBe(f === "Kobe" && l === "Bryant" ? "Kobe Stone" : `${f} ${l}`);
    }
    expect(a.next()).toBe(b.next());
  });
});
