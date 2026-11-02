import { describe, expect, it } from "vitest";
import { dynastyWindow } from "../src/components/creator/outlook-model";

describe("dynasty window label", () => {
  it("labels young risers ascending", () => expect(dynastyWindow(1.2)).toBe("Ascending"));
  it("labels mid-prime players prime window", () => expect(dynastyWindow(1)).toBe("Prime window"));
  it("labels aging players cliff watch", () => expect(dynastyWindow(0.5)).toBe("Cliff watch"));
});
