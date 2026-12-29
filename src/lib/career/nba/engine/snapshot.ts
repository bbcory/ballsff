/**
 * Career · Basketball — a whole game written down as it is, floor and all, so a reload only plays again what was
 * pressed since (game.ts `mark`). It is the objects themselves: who points at whom stays so, the same classes come
 * back, and a random stream goes on from the draw it was at. Only for the build that wrote it (night.ts).
 */
import { makeRng, type Rng } from "@/lib/games/rng";

/** A value: itself (a string, a plain number, true, false, null), or [what, which]. */
type Val = string | number | boolean | null | [0 | 1 | 2 | 3 | 4, (number | string)?];
const REF = 0, MISSING = 1, NUMBER = 2, OUTSIDE = 3, RANDOM = 4;
export interface Snap {
  /** The names of each kind of object, once: [class (-1: none), ...keys]. */
  shapes: [number, ...string[]][];
  /** [shape (>= 0), ...values]; -1 a list, -2 a map (key, value, …), -3 a set. */
  nodes: [number, ...Val[]][];
  root: Val;
}
type Ctor = abstract new (...args: never[]) => object;

/**
 * `classes`: every class there may be one of. `outside`: objects that are not part of the game (the people in it, as
 * the floor draws them), by name: they are pointed at, not copied. `seen` may hold a random stream under a `next`.
 */
export function write(root: unknown, classes: readonly Ctor[], outside: ReadonlyMap<object, string>): Snap {
  const shapes: Snap["shapes"] = [];
  const nodes: Snap["nodes"] = [];
  const ids = new Map<object, number>();
  const shapeIds = new Map<string, number>();
  const protos = new Map(classes.map((c, i) => [c.prototype as object, i]));
  const put = (v: unknown, at: string): Val => {
    if (v === null || typeof v === "string" || typeof v === "boolean") return v;
    if (v === undefined) return [MISSING];
    if (typeof v === "number") return Number.isFinite(v) && !Object.is(v, -0) ? v : [NUMBER, Object.is(v, -0) ? "-0" : String(v)];
    if (typeof v !== "object") throw new Error(`cannot write down a ${typeof v} at ${at}`);
    const known = ids.get(v);
    if (known !== undefined) return [REF, known];
    const out = outside.get(v);
    if (out !== undefined) return [OUTSIDE, out];
    const rng = v as Partial<Rng>;
    if (rng.next && rng.normal && rng.shuffle) {
      if (!rng.at) throw new Error(`a random stream that cannot say where it is, at ${at}`);
      return [RANDOM, rng.at()];
    }
    const id = nodes.length;
    ids.set(v, id);
    const node = [-1] as Snap["nodes"][number];
    nodes.push(node);
    if (Array.isArray(v)) for (let i = 0; i < v.length; i++) node.push(put(v[i], at));
    else if (v instanceof Map) {
      node[0] = -2;
      for (const [k, x] of v) node.push(put(k, at), put(x, at));
    } else if (v instanceof Set) {
      node[0] = -3;
      for (const x of v) node.push(put(x, at));
    } else {
      const proto = Object.getPrototypeOf(v) as object;
      const cls = proto === Object.prototype ? -1 : protos.get(proto);
      if (cls === undefined) throw new Error(`cannot write down a ${proto.constructor?.name} at ${at}`);
      const keys = Object.keys(v);
      const name = `${cls}|${keys.join()}`;
      let shape = shapeIds.get(name);
      if (shape === undefined) {
        shapeIds.set(name, (shape = shapes.length));
        shapes.push([cls, ...keys]);
      }
      node[0] = shape;
      for (const k of keys) node.push(put((v as Record<string, unknown>)[k], `${at}.${k}`));
    }
    return [REF, id];
  };
  return { shapes, nodes, root: put(root, "") };
}

export function read(snap: Snap, classes: readonly Ctor[], outside: ReadonlyMap<string, object>): unknown {
  const made: unknown[] = snap.nodes.map((n) => {
    if (n[0] === -1) return [];
    if (n[0] === -2) return new Map();
    if (n[0] === -3) return new Set();
    const cls = snap.shapes[n[0]]![0];
    return cls < 0 ? {} : (Object.create(classes[cls]!.prototype as object) as object);
  });
  const get = (v: Val): unknown => {
    if (v === null || typeof v !== "object") return v;
    if (v[0] === REF) return made[v[1] as number];
    if (v[0] === MISSING) return undefined;
    if (v[0] === NUMBER) return Number(v[1]);
    if (v[0] === RANDOM) return makeRng(v[1] as number);
    const o = outside.get(v[1] as string);
    if (!o) throw new Error(`${String(v[1])} is not in this game`);
    return o;
  };
  snap.nodes.forEach((n, i) => {
    const t = made[i];
    if (n[0] === -1) for (let k = 1; k < n.length; k++) (t as unknown[]).push(get(n[k] as Val));
    else if (n[0] === -2) for (let k = 1; k < n.length; k += 2) (t as Map<unknown, unknown>).set(get(n[k] as Val), get(n[k + 1] as Val));
    else if (n[0] === -3) for (let k = 1; k < n.length; k++) (t as Set<unknown>).add(get(n[k] as Val));
    else {
      const [, ...keys] = snap.shapes[n[0]]!;
      keys.forEach((key, k) => ((t as Record<string, unknown>)[key] = get(n[k + 1] as Val)));
    }
  });
  return get(snap.root);
}
