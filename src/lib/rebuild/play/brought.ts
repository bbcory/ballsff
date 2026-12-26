/**
 * How far a man is brought to the ball, so that the hands of a drawing are where it is (BB Players/CATCH.md). Rules only: out of the two contacts and nothing else. The picture
 * reads the game and never writes into it: it is told where he ends up and takes a move that fits. The same down ends the same with a stage, without one, and on two phones.
 */
import type { Contact } from "./contact";

/** Two men up for one ball, middle to middle in heights: side by side, and one behind the other. */
export const PAIR = { beside: 0.28, behind: 0.26 } as const;
/** Where hands are, in heights: ahead of him (from, to) and to a side at most. `over`: over his head, a little behind it and to one side. `laid`: from his spot, laid out. */
export const SPOTS = { front: { ahead: [0.16, 0.34], side: 0.16 }, over: { ahead: -0.13, side: 0.16 }, laid: 0.67 } as const;

/** Where a hand can be, [ahead of him, to a side], in heights: on his feet; a defender's in a jump that knocks it away, and his hands that take it; and his hand on the grass. The nearest one counts. */
const AT: Readonly<Record<"feet" | "knock" | "pick" | "swat", readonly (readonly [number, number])[]>> = {
  feet: [[0.32, 0], [0.27, 0.22], [0.18, 0.36], [0.02, 0.29], [0.01, 0.66], [-0.35, 0.29], [0.6, 0]],
  knock: [[0.21, 0.03], [0.14, 0.31], [-0.38, 0.06]],
  pick: [[0.04, 0], [-0.02, 0.47]],
  swat: [[0.34, 0.24], [0.44, 0.09], [0.49, 0.16]],
};

/** Which way a ball over his head in a jump is taken. Null: every other one. */
export type Spot = "over" | "front" | null;
type Asked = Pick<Contact, "who" | "t" | "stance" | "ends" | "at3" | "hands" | "ball" | "body" | "foe">;

/** Could he take it over his head? A jump of his own, both hands, high enough. */
export const canOver = (c: Asked, tall: number, most: number) =>
  c.stance === "jump" && c.ends === "caught" && c.hands === "both" && c.at3.high >= 1 && Math.abs(c.at3.right) <= 0.3 && Math.hypot(c.at3.ahead - SPOTS.over.ahead, Math.abs(c.at3.right) - SPOTS.over.side) * tall <= most;

/** Two men up beside each other or one behind the other, one of them with it or knocking it away: they are put so that they touch. Yards for him (`c`); null: not such a pair. */
export function together(c: Asked, f: Asked, tall: number, most: number): [number, number] | null {
  const got = (e: Asked) => (e.ends === "caught" ? 2 : e.ends === "knocked" ? 1 : 0), wins = got(c) > got(f) || (got(c) === got(f) && c.who < f.who), [win, lose] = wins ? [c, f] : [f, c];
  if (!got(win) || got(lose) || win.stance !== "jump" || lose.stance !== "jump") return null;
  if (win.foe?.id !== lose.who || lose.foe?.id !== win.who || Math.abs(win.t - lose.t) > 0.12) return null;
  const [dx, dy] = [lose.body.x - win.body.x, lose.body.y - win.body.y], [s, k] = [Math.sin(win.body.dir), Math.cos(win.body.dir)], across = dx * k - dy * s, on = dx * s + dy * k;
  const over = Math.cos(lose.body.dir - win.body.dir) >= 0 && on > Math.abs(across), side = (across >= 0 ? 1 : -1) * PAIR.beside * tall;
  const [x, y] = over ? [s * PAIR.behind * tall - dx, k * PAIR.behind * tall - dy] : [k * side - dx, -s * side - dy], far = Math.hypot(x, y);
  if (far > most * 2) return null;
  // The one who loses it goes most of the way, the other one the rest.
  const his = far > most ? most / far : 1;
  return wins ? [-x * (1 - his), -y * (1 - his)] : [x * his, y * his];
}

const nearest = (ahead: number, right: number, of: readonly (readonly [number, number])[]): [number, number] => {
  const side = right < 0 ? -1 : 1, all = of.map(([a, r]) => [ahead - a, right - side * r] as [number, number]);
  return all.reduce((p, q) => (Math.hypot(...q) < Math.hypot(...p) ? q : p));
};
const into = (v: number, [from, to]: readonly [number, number]) => (v < from ? v - from : v > to ? v - to : 0);
/** Yards his feet should be farther at the contact. `f` = the other man's part in it. */
export function wanted(c: Asked, f: Asked | null, spot: Spot, tall: number, most: number, defends = false): [number, number] {
  const pair = f && together(c, f, tall, most);
  if (pair) return pair;
  if (c.ends === "short") return [0, 0];
  const { ahead, right } = c.at3, [s, k] = [Math.sin(c.body.dir), Math.cos(c.body.dir)], by = (a: number, r: number): [number, number] => [(s * a + k * r) * tall, (k * a - s * r) * tall];
  if (c.stance === "dive" || c.stance === "stretch") {
    const [dx, dy] = [c.ball.x - c.body.x, c.ball.y - c.body.y], flat = Math.hypot(dx, dy) || 1, far = flat - SPOTS.laid * tall;
    return [(dx / flat) * far, (dy / flat) * far];
  }
  if (spot === "over") return by(ahead - SPOTS.over.ahead, right - (right < 0 ? -1 : 1) * SPOTS.over.side);
  if (c.stance !== "jump") return by(...nearest(ahead, right, defends && c.ends !== "caught" ? AT.swat : AT.feet));
  if (defends) return by(...nearest(ahead, right, c.ends === "caught" ? AT.pick : AT.knock));
  // (Another one up there right beside him and they are no pair: he stays where he is.)
  if (c.foe?.up && c.foe.far < 1.6) return [0, 0];
  const { front } = SPOTS;
  return by(into(ahead, front.ahead), right - Math.max(-front.side, Math.min(front.side, right)));
}
