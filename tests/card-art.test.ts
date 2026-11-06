import { describe, expect, it } from "vitest";
import { heroText, vividColor } from "@/lib/card-art";

describe("card art", () => {
  it("shows the jersey number as the hero, else the player's last name", () => {
    expect(heroText({ jersey: "1", name: "Ja'Marr Chase" })).toBe("1");
    expect(heroText({ jersey: "#23", name: "LeBron James" })).toBe("23");
    expect(heroText({ jersey: "", name: "Ja'Marr Chase" })).toBe("CHASE");
    expect(heroText({ jersey: "", name: "Nene" })).toBe("NENE");
    expect(heroText({ jersey: "", name: "Marvin Harrison Jr." })).toBe("HARRISON");
    expect(heroText({ jersey: "", name: "" })).toBe("BB");
  });

  it("brightens dark team colors so they can glow", () => {
    const navy = vividColor("#0b162a");
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(navy.slice(i, i + 2), 16));
    expect(Math.max(r!, g!, b!)).toBeGreaterThan(120);
    expect(vividColor("#000000")).toMatch(/^#[0-9a-f]{6}$/);
  });
});
