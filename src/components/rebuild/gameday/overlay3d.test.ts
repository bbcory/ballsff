import { describe, expect, it } from "vitest";
import { clearOfThumbs } from "./overlay3d";

describe("where the throw goes, said on the field", () => {
  const [w, h] = [844, 390];
  it("never lies on the buttons or the stick: there it goes up above them", () => {
    for (const x of [60, 150, w - 280, w - 60]) for (const y of [200, 300, 340, 600]) expect(clearOfThumbs(x, y, w, h) + 9).toBeLessThan(h - 130);
  });
  it("everywhere else it stays where he aims, inside the picture", () => {
    expect(clearOfThumbs(420, 330, w, h)).toBe(330);
    expect(clearOfThumbs(w - 60, 120, w, h)).toBe(120);
    expect(clearOfThumbs(420, 500, w, h)).toBeLessThan(h);
  });
});
