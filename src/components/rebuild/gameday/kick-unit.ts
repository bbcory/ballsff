import type { Lineup } from "@/lib/rebuild/depth";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";

/**
 * A field-goal or punt unit lined up at a spot: stand-ins the 3D stage can pose, not a real down. Used by the kick
 * itself and by the fourth-down screen behind its buttons.
 *
 * `who` (arcade look only): the two teams' real lineups, so the kicker, the holder and the line are the men they are. The
 * spots keep their own ids ("K", "H"), which is how the stage poses them; the player is in `p`. Anybody missing, or already
 * on the field, stays a stand-in.
 */
export function kickUnit(kind: "fg" | "punt", yl: number, who?: { off: Lineup; def: Lineup } | undefined) {
  const far = 110 - yl;
  const used = new Set<string>();
  const men: Record<string, (Player | undefined)[]> = {};
  if (who) {
    const { off: o, def: d } = who;
    men["K"] = kind === "fg" ? [o.K] : [o.P];
    // The punter holds for the kicker, as nearly every team does it.
    men["H"] = [o.P, o.QB];
    [o.TE[0], o.OT[0], o.IOL[0], o.IOL[1], o.IOL[2], o.OT[1], o.TE[1]].forEach((p, i) => (men[`OL${i}`] = [p]));
    [d.EDGE[0], d.IDL[0], d.IDL[1], d.LB[0], d.LB[1], d.EDGE[1], d.S[0]].forEach((p, i) => (men[`DL${i}`] = [p]));
    men["R"] = [d.CB[2], d.CB[1]];
  }
  const real = (id: string): Player | undefined => {
    const p = men[id]?.find((x) => x && !used.has(x.id));
    if (p) used.add(p.id);
    return p;
  };
    const mk = (id: string, role: string, side: "o" | "d", x: number, y: number, j: string) => ({ id, role, side, x, y, vx: 0, vy: 0, dir: side === "o" ? 0 : Math.PI, pose: "set", p: real(id) ?? { n: id, j }, ab: null, sx: x, sy: y });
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
