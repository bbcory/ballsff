import { describe, expect, it } from "vitest";
import { savedDayRows } from "@/lib/daily-engine";

const rows = [
  { lineup_date: "2026-11-17", slot: "PG", slot_index: 0, player_id: "dropped" },
  { lineup_date: "2026-11-17", slot: "SG", slot_index: 0, player_id: "kept" },
  { lineup_date: "2026-11-16", slot: "PG", slot_index: 0, player_id: "older" },
];
const roster = new Set(["kept", "picked-up"]);

describe("savedDayRows", () => {
  it("counts a past day's own saved lineup exactly as saved, even for players since dropped", () => {
    expect(savedDayRows(rows, "2026-11-17", "2026-11-17", roster, true).map((r) => r.player_id)).toEqual(["dropped", "kept"]);
  });
  it("carries an earlier lineup forward only with players still on the roster", () => {
    expect(savedDayRows(rows, "2026-11-17", "2026-11-18", roster, true).map((r) => r.player_id)).toEqual(["kept"]);
  });
  it("keeps today's and future lineups to the current roster", () => {
    expect(savedDayRows(rows, "2026-11-17", "2026-11-17", roster, false).map((r) => r.player_id)).toEqual(["kept"]);
  });
});
