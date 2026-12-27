import { describe, expect, it } from "vitest";
import { boardAt, boardSwing, hardness, LET, offBoard } from "./off-board";

const board = [1.5, 11.5, 4.39] as const, to = [1.2, 10.3, 8.6] as const;
const far = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!);
describe("a ball off the backboard", () => {
  // Every length of it the game knows, and from how far out.
  for (const [all, out] of [[27, 9], [33, 11], [40, 14], [46, 16], [52, 16]] as const)
    it(`${all} steps: is on the board, is his when the game says, and never hangs in the air`, () => {
      const from = [1.5, 5.5, board[2] + out] as const, T = boardAt(all, 12), at = (n: number) => offBoard(n, all, 12, from, board, to);
      expect(far(at(T), board)).toBeLessThan(0.001);
      expect(far(at(all), to)).toBeLessThan(0.001);
      expect(far(at(LET), from)).toBeLessThan(0.001);
      const v = (n: number) => far(at(n), at(n - 1)) * 60;
      for (let n = LET + 1; n <= all; n++) {
        expect(v(n)).toBeGreaterThan(12);
        expect(v(n)).toBeLessThan(60);
        expect(at(n)[1]).toBeLessThan(13);
      }
      // Off it slower than onto it, and no feather.
      expect(v(T + 1)).toBeLessThan(v(T));
      expect(v(T + 1)).toBeGreaterThan(v(T) * 0.33);
      // Never behind the glass.
      for (let n = LET; n <= all; n++) expect(at(n)[2]).toBeGreaterThanOrEqual(board[2] - 1e-6);
    });
  it("is on the board before it is his, however short it is", () => {
    for (let all = 20; all < 70; all++) expect(boardAt(all, 12)).toBeLessThan(all - 5);
  });
  it("shakes the board by how hard it came, and the board is soon still", () => {
    expect(hardness(60)).toBeGreaterThan(hardness(20));
    const most = (h: number) => Math.max(...Array.from({ length: 30 }, (_, i) => Math.abs(boardSwing(i / 60, h))));
    expect(most(hardness(50))).toBeGreaterThan(most(hardness(15)) * 2);
    expect(boardSwing(0.5, 1)).toBe(0);
    expect(boardSwing(9, 1)).toBe(0);
  });
});
