import { describe, expect, it } from "vitest";
import { healthyIrMessage, healthyOnIr, irEligible, irRuleWords, normalizeIrRule, statusLevel } from "../src/lib/ir-rules";

describe("IR eligibility", () => {
  it("reads the statuses the app stores", () => {
    expect(statusLevel("IR")).toBe(0);
    expect(statusLevel("PUP")).toBe(0);
    expect(statusLevel("Suspended")).toBe(0);
    expect(statusLevel("O")).toBe(1);
    expect(statusLevel("Out")).toBe(1);
    expect(statusLevel("D")).toBe(2);
    expect(statusLevel("Questionable")).toBe(3);
    expect(statusLevel("Day-To-Day")).toBe(3);
    expect(statusLevel("IL15")).toBe(0);
    expect(statusLevel(null)).toBeNull();
    expect(statusLevel("Active")).toBeNull();
  });
  it("the default matches the old rule exactly: Out, IR, PUP, suspended", () => {
    for (const s of ["IR", "O", "OUT", "PUP", "SUS", "SUSPENDED"]) expect(irEligible(s)).toBe(true);
    for (const s of ["D", "Q", "", null]) expect(irEligible(s)).toBe(false);
  });
  it("each setting lets in one more level", () => {
    expect(irEligible("O", "ir_only")).toBe(false);
    expect(irEligible("IR", "ir_only")).toBe(true);
    expect(irEligible("D", "doubtful")).toBe(true);
    expect(irEligible("Q", "doubtful")).toBe(false);
    expect(irEligible("Q", "questionable")).toBe(true);
    expect(irEligible(null, "questionable")).toBe(false);
    expect(normalizeIrRule("junk")).toBe("out");
  });
});

describe("healthy players on IR", () => {
  it("finds players who no longer qualify and says what to do", () => {
    const onIr = [{ id: "a", name: "Gibbs", status: "Q" }, { id: "b", name: "Lamar", status: "IR" }, { id: "c", name: "Nacua", status: null }];
    expect(healthyOnIr(onIr, "out").map((p) => p.id)).toEqual(["a", "c"]);
    expect(healthyOnIr(onIr, "questionable").map((p) => p.id)).toEqual(["c"]);
    expect(healthyIrMessage(["Gibbs"], "out")).toBe("Gibbs is on IR but no longer qualifies (players on IR have to be listed Out, IR, PUP or suspended). Move him off IR or drop him before adding a player.");
    expect(healthyIrMessage(["Gibbs", "Nacua"], "out")).toContain("Gibbs and Nacua are on IR");
    expect(irRuleWords("ir_only")).toBe("on IR, PUP, NFI or suspended");
  });
});
