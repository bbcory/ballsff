import { describe, expect, it } from "vitest";
import { gamedayCore } from "./core.server";
import { memoryStore, newMemory } from "./memory-store";

const T0 = Date.parse("2027-02-10T18:00:00Z");
const world = () => gamedayCore(memoryStore(newMemory(), () => T0), () => T0);

describe("the passing rule online: on only when both phones said they play by it", () => {
  for (const [host, guest] of [[true, true], [true, false], [false, true], [false, false]] as const) {
    const said = (on: boolean) => (on ? ["pass"] : []);
    it(`Play Now: ${host ? "new" : "old"} waits, ${guest ? "new" : "old"} arrives`, async () => {
      const core = world();
      await core.find("a", "nba", "casual", 1, said(host));
      const room = await core.find("b", "nba", "casual", 2, said(guest));
      expect(room.status).toBe("active");
      expect(room.pass === true).toBe(host && guest);
      expect("can" in room).toBe(false);
    });
    it(`a friend: ${host ? "new" : "old"} invites, ${guest ? "new" : "old"} joins`, async () => {
      const core = world();
      const made = await core.make("a", "nba", 1, said(host));
      await core.settings("a", made.id, { quarter: 5 });
      const room = await core.join("b", made.code, 2, said(guest));
      expect(room.pass === true).toBe(host && guest);
      expect(room.quarter).toBe(5);
    });
  }
});
