import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LATE_EVENTS } from "@/lib/late-events";

/** The names are repeated in late-events.ts so it stays tiny; this keeps them honest. */
describe("late events", () => {
  const sources: Record<string, string> = {
    "bb:celebrate": "src/components/celebration.tsx",
    "bb:share-to-chat": "src/components/chat/share-button.tsx",
    "bb-launch-open": "src/components/launch/launch-popup.tsx",
    "bb:cards-intro": "src/components/cards/cards-intro-gate.tsx",
    "bb-admin-intent": "src/lib/admin-intent.ts",
  };
  it("every held event name is still the one its screen listens for", () => {
    expect([...LATE_EVENTS].sort()).toEqual(Object.keys(sources).sort());
    for (const [name, file] of Object.entries(sources)) expect(readFileSync(file, "utf8")).toContain(`"${name}"`);
  });
  it("the startup file does not import the late parts directly", () => {
    const root = readFileSync("src/routes/__root.tsx", "utf8");
    for (const heavy of ["gift-box-popup", "launch-popup", "share-sheet", "whats-new-popup", "celebration\"", "admin-find"]) expect(root).not.toContain(heavy);
    expect(root).toContain('lazy(() => import("@/components/root-late"))');
  });
  it("the late file loads card screens only through a check", () => {
    const late = readFileSync("src/components/root-late.tsx", "utf8");
    expect(late).not.toMatch(/^import \{[^}]*\} from "@\/components\/cards\/(gift-box-popup|box-opening|live-box)"/m);
    expect(late).not.toMatch(/^import \{[^}]*\} from "@\/components\/chat\/share-sheet"/m);
  });
});
