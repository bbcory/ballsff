import { describe, expect, it } from "vitest";
import { playerForGraphic, type GraphicTable } from "@/lib/box-score-graphic";

const row = (values: string[]) => ({ athleteId: "1", name: "Jeremiah Smith", detail: "WR", headshot: "", values });

describe("player share graphic", () => {
  it("leads a receiver with receiving yards, labelled by category", () => {
    const tables: GraphicTable[] = [
      { team: "OSU", title: "Ohio State Rushing", columns: ["CAR", "YDS", "AVG", "TD", "LONG"], rows: [row(["1", "2", "2.0", "0", "2"])] },
      { team: "OSU", title: "Ohio State Receiving", columns: ["REC", "YDS", "AVG", "TD", "LONG"], rows: [row(["4", "69", "17.3", "1", "40"])] },
    ];
    const stats = playerForGraphic("ncaaf", tables, "1")!.stats;
    expect(stats[0]).toMatchObject({ label: "REC YDS", value: "69" });
    expect(stats.find((s) => s.label === "RUSH YDS")?.value).toBe("2");
  });
});
