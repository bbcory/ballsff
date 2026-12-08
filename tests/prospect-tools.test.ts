import { describe, expect, it } from "vitest";
import { leagueFit, myLeaguePicks, alertMessage, changeOver, cleanUser, compareStats, lowerBest, myBoardRows, seedBoard, setBoard, setWatch, stockView, watchAlerts, type Standing } from "../src/lib/prospect-tools";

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

  it("your league: where its rookie mock takes him and whether he reaches you", () => {
    const pk = (label: string, team: string, mine: boolean, id: string | null, pos = "WR") => ({ label, round: Number(label[0]), teamName: team, mine, final: true, fillsNeed: mine, rookie: id ? { id, name: `P${id}`, pos } : null });
    const picks = [pk("1.01", "A", false, "10"), pk("1.02", "Me", true, "11", "RB"), pk("1.03", "B", false, "12"), pk("1.04", "C", false, "13"), pk("2.02", "Me", true, "14", "TE")];
    expect(leagueFit(picks, "11", "RB", [])!.lines).toEqual(["Your league's rookie mock has him going 1.02, and that is your pick."]);
    expect(leagueFit(picks, "10", "WR", ["WR"])!.lines).toEqual(["Your league's rookie mock has him going 1.01 to A.", "Your next pick is 1.02, 1 pick too late. You would have to move up.", "You are thin at WR, so he fills a need."]);
    expect(leagueFit(picks, "13", "WR", [])!.lines).toEqual(["Your league's rookie mock has him going 1.04 to C.", "You pick before that at 1.02, so he is there if you want him."]);
    expect(leagueFit(picks, "99", "WR", [])).toEqual({ slot: null, mine: false, lines: ["He isn't in your league's 2-round rookie mock right now."] });
    expect(leagueFit(picks, "99", "EDGE", [])!.lines[0]).toMatch(/covers quarterbacks/);
    expect(leagueFit(picks, undefined, "WR", [])!.slot).toBeNull();
    expect(leagueFit([], "10", "WR", [])).toBeNull();
    expect(leagueFit(picks.filter((p) => !p.mine), "12", "WR", [])!.lines[1]).toBe("You don't hold a pick in this rookie draft, so it would take a trade.");
    expect(leagueFit([{ ...picks[0]!, final: false }], "10", "WR", [])!.lines.pop()).toMatch(/projected/);
    expect(myLeaguePicks(picks)).toEqual([{ label: "1.02", name: "P11", pos: "RB", espnId: "11", fillsNeed: true }, { label: "2.02", name: "P14", pos: "TE", espnId: "14", fillsNeed: true }]);
  });
});

import { boardTiers, cleanUser as clean2, queueOrder, setAvoid, setBoard as setBoard2, setNote, setTiers, NOTE_MAX } from "../src/lib/prospect-tools";
describe("my board: notes, do not draft, tiers", () => {
  const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222", C = "33333333-3333-4333-8333-333333333333";
  const base = setBoard2(clean2({}), "nfl:2027", [A, B, C]);
  it("keeps a trimmed note and removes an empty one", () => {
    const u = setNote(base, A, `  fast   but small ${"x".repeat(300)}`);
    expect(u.notes![A]!.startsWith("fast but small")).toBe(true);
    expect(u.notes![A]!.length).toBe(NOTE_MAX);
    expect(setNote(u, A, "  ").notes![A]).toBeUndefined();
    expect(setNote(base, "nope", "x")).toBe(base);
  });
  it("marks and unmarks do not draft", () => {
    const u = setAvoid(base, B, true);
    expect(u.avoid).toEqual([B]);
    expect(setAvoid(u, B, false).avoid ?? []).toEqual([]);
  });
  it("tier breaks only stick to board players other than the first", () => {
    const u = setTiers(base, "nfl:2027", [A, C, "nope"]);
    expect(u.tiers!["nfl:2027"]).toEqual([C]);
    expect(boardTiers([A, B, C], [C])).toEqual([1, 1, 2]);
  });
  it("a break follows its player and goes when he leaves or becomes first", () => {
    const u = setTiers(base, "nfl:2027", [B, C]);
    expect(setBoard2(u, "nfl:2027", [A, C]).tiers!["nfl:2027"]).toEqual([C]);
    expect(setBoard2(u, "nfl:2027", [B, A, C]).tiers!["nfl:2027"]).toEqual([C]);
    expect(setBoard2(u, "nfl:2027", []).tiers?.["nfl:2027"]).toBeUndefined();
  });
  it("survives a save and a read", () => {
    const u = setTiers(setAvoid(setNote(base, A, "note"), B, true), "nfl:2027", [C]);
    const back = clean2(JSON.parse(JSON.stringify(u)));
    expect(back.notes).toEqual({ [A]: "note" });
    expect(back.avoid).toEqual([B]);
    expect(back.tiers).toEqual({ "nfl:2027": [C] });
  });
  it("the draft queue skips do-not-draft players", () => {
    expect(queueOrder([A, B, C], [B])).toEqual([A, C]);
  });
});
