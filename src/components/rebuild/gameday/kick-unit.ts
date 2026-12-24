import type { PlaySim } from "@/lib/rebuild/play/sim";

/**
 * A field-goal or punt unit lined up at a spot: stand-ins the 3D stage can pose, not a real down. Used by the kick
 * itself and by the fourth-down screen behind its buttons.
 */
export function kickUnit(kind: "fg" | "punt", yl: number) {
  const far = 110 - yl;
    const mk = (id: string, role: string, side: "o" | "d", x: number, y: number, j: string) => ({ id, role, side, x, y, vx: 0, vy: 0, dir: side === "o" ? 0 : Math.PI, pose: "set", p: { n: id, j }, ab: null, sx: x, sy: y });
    const ents = [
      mk("K", "K", "o", kind === "fg" ? 19.8 : 19.85, kind === "fg" ? -8.5 : -14.4, kind === "fg" ? "3" : "8"),
      ...(kind === "fg" ? [mk("H", "QB", "o", 20.6, -7, "9")] : []),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => mk(`OL${i}`, `OL${i}`, "o", 14 + i * 2, -0.7, String(60 + i * 3))),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => mk(`DL${i}`, `DL${i}`, "d", 14 + i * 2, 0.9, String(90 + i))),
      ...(kind === "punt" ? [mk("R", "CB1", "d", 20, Math.min(far - 12, 44), "11")] : []),
    ];
    const ball = { x: 20, y: kind === "fg" ? -7 : -13, z: 0, held: null as string | null, air: null as null | { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; peak: number; to: string; kind: "lob" } };
    const fake = { o: { los: yl, look: "man", play: { read: "" } }, ents, byId: new Map(ents.map((e) => [e.id, e])), ball, phase: "pre", result: null, userDef: null, targets: [], rings: {}, skill: [], qb: ents[0], runner: null, mover: null, motion: null, pressure: 0, carrier: () => undefined, runPath: () => [], routePath: () => [], routes: {} };
    const sim = fake as unknown as PlaySim;
  return { fake, ball, sim };
}
