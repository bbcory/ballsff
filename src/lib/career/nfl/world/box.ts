/**
 * Career · Football world — the box score of a simmed game (Dec 25, 2026).
 *
 * The engine plays the game with everyone in it, so every teammate and opponent already has a true line. His own
 * line is then changed for the level and for how far he stands out (sim.ts), which would leave a box score that
 * doesn't add up: a receiver with 140 yards and a quarterback who threw for 95. So after his line goes in, the
 * lines it touches are moved to agree with it: passes thrown and caught on his side, sacks and interceptions
 * against the other, and touchdowns as near the real score as they can be kept.
 */
import type { Player, StatLine } from "@/lib/rebuild/types";
import { footballBox, type Named } from "../../box";
import type { BoxLine, BoxScore } from "../../contract";

const v = (l: BoxLine | undefined, k: string) => l?.stats[k] ?? 0;
const sum = (ls: BoxLine[], k: string) => ls.reduce((t, l) => t + v(l, k), 0);
const set = (l: BoxLine, k: string, x: number) => {
  if (x) l.stats[k] = x;
  else delete l.stats[k];
};
const add = (l: BoxLine, k: string, by: number) => set(l, k, v(l, k) + by);
const most = (ls: BoxLine[], k: string) => ls.reduce<BoxLine | undefined>((b, l) => (!b || v(l, k) > v(b, k) ? l : b), undefined);

/** `total` shared out in whole numbers in proportion to `weights` (largest remainders first). */
export function shareOut(total: number, weights: number[]): number[] {
  const w = weights.map((x) => Math.max(0, x));
  const all = w.reduce((a, b) => a + b, 0);
  if (!w.length) return [];
  if (total <= 0 || all <= 0) return w.map((_, i) => (i === 0 ? total : 0));
  const exact = w.map((x) => (total * x) / all);
  const out = exact.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((x, i) => [x - Math.floor(x), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (const [, i] of order) {
    if (left <= 0) break;
    out[i] = (out[i] ?? 0) + 1;
    left--;
  }
  return out;
}

/** Move `lines` until `k` adds up to `target`: one at a time, onto the likeliest man or off the man with the most. */
function settle(lines: BoxLine[], k: string, target: number, likely: (l: BoxLine) => number) {
  let gap = Math.round(target - sum(lines, k));
  if (!lines.length) return;
  const order = [...lines].sort((a, b) => likely(b) - likely(a));
  for (let i = 0; gap > 0; i++, gap--) add(order[i % order.length] as BoxLine, k, 1);
  for (; gap < 0; gap++) {
    const from = most(lines, k);
    if (!from || v(from, k) <= 0) break;
    add(from, k, -1);
  }
}

const CATCHES = (l: BoxLine) => v(l, "tgt") > 0 || v(l, "rec") > 0;

/**
 * The box score of a simmed game with his own line as the career counts it. `raw` is what the engine gave him before
 * it was changed; `mine` is the line that goes in his book.
 */
export function simBox(res: { players: Record<string, StatLine>; side: Record<string, 0 | 1> }, ours: 0 | 1, us: Player[], them: Player[], me: Player, mine: Record<string, number>): BoxScore {
  const names = new Map<string, Named>();
  for (const p of [...us, ...them]) names.set(p.id, { id: p.id, n: p.n, p: p.p, j: p.j });
  const side = { ...res.side, [me.id]: ours };
  const box = footballBox(res.players, side, ours, (id) => names.get(id), me.id);
  const rawLine = box.us.find((l) => l.id === me.id);
  const raw = { ...(rawLine?.stats ?? {}) };
  const stats = Object.fromEntries(Object.entries(mine).filter(([, x]) => x));
  let meLine = rawLine;
  if (meLine) meLine.stats = stats;
  else if (Object.keys(stats).length) box.us.push((meLine = { id: me.id, name: me.n, pos: me.p, num: me.j, me: true, stats }));
  if (!meLine) return box;
  const d = (k: string) => (mine[k] ?? 0) - (raw[k] ?? 0);
  const others = box.us.filter((l) => l.id !== me.id);
  const qb = me.p === "QB";

  // Touchdowns first, kept as close to the scoreboard as they can be: one more for him is one fewer for someone else.
  const take = (ks: string[]): boolean => {
    for (const k of ks) {
      const from = most(others, k);
      if (from && v(from, k) > 0) return add(from, k, -1), true;
    }
    return false;
  };
  const give = (k: string, to: BoxLine | undefined) => (to ? (add(to, k, 1), true) : false);
  const topCatcher = () => most(others.filter((l) => v(l, "rec") > 0), "recyd");
  const topRunner = () => most(others.filter((l) => v(l, "car") > 0 && l.pos !== "QB"), "car") ?? most(others.filter((l) => v(l, "car") > 0), "car");
  if (!qb) {
    for (let n = d("rectd"); n > 0; n--) if (!take(["rectd", "rtd"])) break;
    for (let n = d("rectd"); n < 0; n++) if (!give("rectd", topCatcher())) break;
    for (let n = d("rtd"); n > 0; n--) if (!take(["rtd", "rectd"])) break;
    for (let n = d("rtd"); n < 0; n++) if (!give("rtd", topRunner()) && !give("rectd", topCatcher())) break;
  } else {
    for (let n = d("ptd"); n > 0; n--) if (!take(["rtd"])) break;
    for (let n = d("ptd"); n < 0; n++) if (!give("rtd", topRunner())) break;
  }

  // Passes thrown and passes caught on his side.
  const passers = box.us.filter((l) => v(l, "att") > 0);
  if (qb) {
    const cmp = sum(passers, "cmp");
    const att = sum(passers, "att");
    const yds = sum(passers, "pyd");
    const tds = sum(passers, "ptd");
    const catchers = others.filter(CATCHES).sort((a, b) => v(b, "recyd") - v(a, "recyd"));
    if (catchers.length) {
      const was = catchers.map((l) => ({ rec: v(l, "rec"), tgt: v(l, "tgt"), yd: v(l, "recyd"), td: v(l, "rectd") }));
      const rec = shareOut(cmp, was.map((x) => x.rec || x.tgt * 0.5 || 0.1));
      const miss = shareOut(Math.max(0, Math.round((att - cmp) * 0.92)), was.map((x) => Math.max(0, x.tgt - x.rec) + 0.3));
      const yd = shareOut(yds, was.map((x, i) => ((rec[i] ?? 0) > 0 ? Math.max(1, (x.rec > 0 ? x.yd / x.rec : 9) * (rec[i] ?? 0)) : 0)));
      const td = shareOut(Math.min(tds, cmp), was.map((x, i) => ((rec[i] ?? 0) > 0 ? x.td + (yd[i] ?? 0) / 400 : 0)));
      catchers.forEach((l, i) => {
        set(l, "rec", rec[i] ?? 0);
        set(l, "tgt", (rec[i] ?? 0) + (miss[i] ?? 0));
        set(l, "recyd", yd[i] ?? 0);
        set(l, "rectd", td[i] ?? 0);
      });
    }
  } else {
    const main = most(passers.filter((l) => l.id !== me.id), "att");
    if (main) {
      const catchers = box.us.filter(CATCHES);
      set(main, "cmp", Math.max(0, v(main, "cmp") + sum(catchers, "rec") - sum(passers, "cmp")));
      set(main, "pyd", v(main, "pyd") + sum(catchers, "recyd") - sum(passers, "pyd"));
      set(main, "ptd", Math.max(0, v(main, "ptd") + sum(catchers, "rectd") - sum(passers, "ptd")));
      set(main, "att", Math.max(v(main, "cmp"), v(main, "att") + d("tgt")));
    }
  }

  // Across the line: his sacks and interceptions are the other quarterback's, and the other way round.
  const back = (l: BoxLine) => (l.pos === "CB" || l.pos === "S" ? 2 : l.pos === "LB" ? 1 : 0) * 100 + v(l, "pd") * 10 + v(l, "tkl");
  const rusher = (l: BoxLine) => (l.pos === "EDGE" ? 2 : l.pos === "IDL" ? 1.5 : l.pos === "LB" ? 1 : 0) * 100 + v(l, "tfl") * 10 + v(l, "tkl");
  const defenders = (ls: BoxLine[]) => ls.filter((l) => ["EDGE", "IDL", "LB", "CB", "S"].includes(l.pos));
  if (qb) {
    settle(defenders(box.them), "dint", sum(box.us, "int"), back);
    settle(defenders(box.them), "sack", sum(box.us, "sck"), rusher);
  } else if (d("dint") || d("sack")) {
    const their = most(box.them.filter((l) => v(l, "att") > 0), "att");
    if (their) {
      set(their, "int", Math.max(0, v(their, "int") + sum(box.us, "dint") - sum(box.them, "int")));
      set(their, "sck", Math.max(0, v(their, "sck") + Math.round(sum(box.us, "sack") - sum(box.them, "sck"))));
    }
  }
  return box;
}
