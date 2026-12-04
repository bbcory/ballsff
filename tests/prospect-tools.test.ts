import { describe, expect, it } from "vitest";
import { alertMessage, changeOver, cleanUser, compareStats, lowerBest, myBoardRows, seedBoard, setBoard, setWatch, stockView, watchAlerts, type Standing } from "../src/lib/prospect-tools";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

describe("prospect tools", () => {
  it("keeps a clean watchlist and board", () => {
    let u = cleanUser({ watch: [id(1), "junk", id(1)], boards: { "nfl:2027": [id(2), "x"], bad: [id(3)] }, seen: { [id(1)]: { rank: 4, pick: "x" }, [id(9)]: { rank: 1 } } });
    expect(u).toEqual({ watch: [id(1)], boards: { "nfl:2027": [id(2)] }, seen: { [id(1)]: { rank: 4, pick: null } } });
    u = setWatch(u, id(5), true);
    expect(u.watch).toEqual([id(5), id(1)]);
    u = setWatch(u, id(1), false);
    expect(u.watch).toEqual([id(5)]);
    expect(u.seen).toEqual({});
    expect(setWatch(u, "nope", true)).toBe(u);
    expect(setBoard(u, "nfl:2027", []).boards).toEqual({});
    expect(cleanUser(null)).toEqual({ watch: [], boards: {}, seen: {} });
  });

  it("alerts only on moves worth a buzz, and remembers what it told him", () => {
    const now = (o: Record<number, Partial<Standing>>) => new Map(Object.entries(o).map(([k, v]) => [id(Number(k)), { name: `P${k}`, pos: "WR", rank: null, pick: null, ...v }]));
    let u = cleanUser({ watch: [id(1), id(2), id(3), id(4)] });
    // First sight: written down, nobody is buzzed.
    let r = watchAlerts(u, now({ 1: { rank: 20, pick: 30 }, 2: { rank: 8, pick: 9 }, 3: { rank: 60, pick: 40 }, 4: {} }));
    expect(r.alerts).toEqual([]);
    u = { ...u, seen: r.seen };
    r = watchAlerts(u, now({ 1: { rank: 17, pick: 34 }, 2: { rank: 5, pick: 7 }, 3: { rank: 57, pick: 38 }, 4: { rank: 90 } }));
    expect(r.alerts.map((a) => a.text)).toEqual([
      "P1 (WR): mocked out of round one, pick 30 to 34.",
      "P2 (WR): up 3 on the board, #8 to #5.",
      "P4 (WR): now #90 on the board.",
    ]);
    // P1's board drift (3) wasn't told, so the saved rank stays and the next 2 spots complete the 5.
    expect(r.seen[id(1)]).toEqual({ rank: 20, pick: 34 });
    u = { ...u, seen: r.seen };
    r = watchAlerts(u, now({ 1: { rank: 15, pick: 34 }, 2: { rank: 5, pick: 7 }, 3: { rank: 57, pick: 38 } }));
    expect(r.alerts.map((a) => a.text)).toEqual(["P1 (WR): up 5 on the board, #20 to #15."]);
    // A player missing from the class today keeps his saved standing.
    expect(r.seen[id(4)]).toEqual({ rank: 90, pick: null });
    expect(alertMessage(r.alerts)).toEqual({ title: "Watchlist: a prospect moved", body: "P1 (WR): up 5 on the board, #20 to #15.", path: `/prospects?p=${id(1)}` });
    expect(alertMessage([])).toBeNull();
    expect(alertMessage([{ id: "a", text: "A." }, { id: "b", text: "B." }, { id: "c", text: "C." }, { id: "d", text: "D." }])).toEqual({ title: "Watchlist: 4 prospects moved", body: "A. B. C. And 1 more.", path: "/prospects?tab=mine" });
  });

  it("stock: week and month movers from saved ranks", () => {
    const h = (a: [string, number | null, number | null][]) => a.map(([day, rank, pick]) => ({ day, rank, pick }));
    expect(changeOver(h([["2026-11-27", 12, 20], ["2026-12-04", 8, 22]]), "2026-12-04", 7, "rank")).toEqual({ from: 12, to: 8, change: 4 });
    expect(changeOver(h([["2026-12-03", 12, 20], ["2026-12-04", 8, 22]]), "2026-12-04", 7, "rank")).toBeNull();
    expect(changeOver(h([["2026-11-04", 30, null], ["2026-12-04", 8, 22]]), "2026-12-04", 30, "pick")).toBeNull();
    const v = stockView([
      { id: "a", name: "A", pos: "QB", school: "U", history: h([["2026-11-03", 40, 40], ["2026-11-27", 12, 20], ["2026-12-04", 8, 22]]) },
      { id: "b", name: "B", pos: "WR", school: "U", history: h([["2026-11-27", 5, 6], ["2026-12-04", 9, 6]]) },
      { id: "c", name: "C", pos: "RB", school: "U", history: h([["2026-12-04", 3, 3]]) },
    ], "2026-12-04");
    expect(v.firstDay).toBe("2026-11-03");
    expect(v.days).toBe(3);
    expect(v.week.risers.map((m) => [m.name, m.change])).toEqual([["A", 4]]);
    expect(v.week.fallers.map((m) => [m.name, m.change])).toEqual([["B", -4]]);
    expect(v.week.mockFallers.map((m) => m.name)).toEqual(["A"]);
    expect(v.month.risers[0]).toMatchObject({ name: "A", from: 40, to: 8, change: 32 });
    expect(v.month.mockRisers[0]).toMatchObject({ name: "A", change: 18 });
  });

  it("my board: a starting order, and how far each spot is from ours", () => {
    const rows = [{ id: "a", rank: 2, order: 2, grade: { rank: 1 } }, { id: "b", rank: 1, order: 1, grade: { rank: 3 } }, { id: "c", rank: null, order: 1005 }, { id: "d", rank: 3, order: 3, grade: { rank: 2 } }];
    expect(seedBoard(rows, "bb")).toEqual(["a", "d", "b"]);
    expect(seedBoard(rows, "outside", 2)).toEqual(["b", "a"]);
    expect(myBoardRows(["b", "gone", "c", "a"], rows).map((r) => [r.row.id, r.mine, r.vsBb, r.vsOutside])).toEqual([["b", 1, 2, 0], ["c", 2, null, null], ["a", 3, -2, -1]]);
  });

  it("compare: season lines side by side with the better number marked", () => {
    const wr = { title: "", seasonLabel: "2026", labels: ["REC", "YDS", "AVG", "TD", "LNG", "CAR", "YDS", "AVG", "TD", "LNG", "FUM", "LST"], values: ["94", "1,572", "16.7", "20", "72", "2", "7", "3.5", "0", "5", "1", "0"] };
    const wr2 = { title: "", seasonLabel: "2026", labels: ["REC", "YDS", "AVG", "TD", "LNG", "FUM", "LST"], values: ["70", "1,100", "15.7", "20", "80", "0", "0"] };
    const g = compareStats([wr, wr2]);
    expect(g.map((x) => x.title)).toEqual(["Receiving", "Fumbles"]);
    expect(g[0]!.rows).toEqual([
      { label: "REC", values: ["94", "70"], best: 0 }, { label: "YDS", values: ["1,572", "1,100"], best: 0 }, { label: "AVG", values: ["16.7", "15.7"], best: 0 },
      { label: "TD", values: ["20", "20"], best: null }, { label: "LNG", values: ["72", "80"], best: null },
    ]);
    // Fewer fumbles is better.
    expect(g[1]!.rows[0]).toEqual({ label: "FUM", values: ["1", "0"], best: 1 });
    expect(compareStats([wr, null])).toEqual([]);
    expect(lowerBest([4, 9])).toBe(0);
    expect(lowerBest([null, 9])).toBeNull();
    expect(lowerBest([3, 3])).toBeNull();
  });
});
