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
export function kickUnit(kind: "fg" | "punt" | "ko", yl: number, who?: { off: Lineup; def: Lineup } | undefined, /** A kickoff meant to be won back: everybody close. */ onside = false) {
  const ko = kind === "ko";
  const far = 110 - yl;
  const used = new Set<string>();
  const men: Record<string, (Player | undefined)[]> = {};
  if (who) {
    const { off: o, def: d } = who;
    men["K"] = kind === "punt" ? [o.P] : [o.K];
    // The punter holds for the kicker, as nearly every team does it.
    men["H"] = [o.P, o.QB];
    [o.TE[0], o.OT[0], o.IOL[0], o.IOL[1], o.IOL[2], o.OT[1], o.TE[1]].forEach((p, i) => (men[`OL${i}`] = [p]));
    [d.EDGE[0], d.IDL[0], d.IDL[1], d.LB[0], d.LB[1], d.EDGE[1], d.S[0]].forEach((p, i) => (men[`DL${i}`] = [p]));
    men["R"] = [d.CB[2], d.CB[1]];
    if (ko) {
      [o.CB[1], o.S[1], o.LB[1], o.LB[2], o.S[0], o.LB[0], o.CB[2], o.TE[1], o.CB[0], o.WR[3]].forEach((p, i) => (men[`KC${i}`] = [p]));
      [d.TE[1], d.LB[1], d.LB[2], d.TE[0], d.S[1], d.LB[0], d.S[0], d.RB[1], d.CB[0]].forEach((p, i) => (men[`KR${i}`] = [p]));
    }
  }
  const real = (id: string): Player | undefined => {
    const p = men[id]?.find((x) => x && !used.has(x.id));
    if (p) used.add(p.id);
    return p;
  };
    const mk = (id: string, role: string, side: "o" | "d", x: number, y: number, j: string) => ({ id, role, side, x, y, vx: 0, vy: 0, dir: side === "o" ? 0 : Math.PI, pose: "set", p: real(id) ?? { n: id, j }, ab: null, sx: x, sy: y });
    // (As the pros line up since 2024: the kicker alone, his ten 25 yards on, theirs just behind, and nobody moves until it comes down.)
    const [line, front] = onside ? [-1, 11] : [25, 31];
    const ents = ko ? [
      mk("K", "K", "o", 19.2, -7.5, "3"),
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => mk(`KC${i}`, "S1", "o", 2.5 + i * 3.9, line, String(20 + i * 3))),
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => mk(`KR${i}`, "S1", "d", 4 + i * 4, front + (i % 2) * 4, String(40 + i * 2))),
      mk("R", "CB1", "d", 21, onside ? 26 : 63, "11"),
    ] : [
      mk("K", "K", "o", kind === "fg" ? 19.8 : 19.85, kind === "fg" ? -8.5 : -14.4, kind === "fg" ? "3" : "8"),
      ...(kind === "fg" ? [mk("H", "QB", "o", 20.6, -7, "9")] : []),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => mk(`OL${i}`, `OL${i}`, "o", 14 + i * 2, -0.7, String(60 + i * 3))),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => mk(`DL${i}`, `DL${i}`, "d", 14 + i * 2, 0.9, String(90 + i))),
      ...(kind === "punt" ? [mk("R", "CB1", "d", 20, Math.min(far - 12, 44), "11")] : []),
    ];
    const ball = { x: 20, y: ko ? 0 : kind === "fg" ? -7 : -13, z: 0, held: null as string | null, air: null as null | { x0: number; y0: number; x1: number; y1: number; t: number; dur: number; peak: number; to: string; kind: "lob" } };
    const fake = { o: { los: yl, look: "man", play: { read: "" } }, ents, byId: new Map(ents.map((e) => [e.id, e])), ball, /** Seconds since the snap: the line rocks by it, and without one its men are nowhere. */ t: 0, phase: "pre", result: null, userDef: null, targets: [], rings: {}, skill: [], qb: ents[0], runner: null, mover: null, motion: null, pressure: 0, carrier: () => undefined, runPath: () => [], routePath: () => [], routes: {} };
    const sim = fake as unknown as PlaySim;
  return { fake, ball, sim };
}
