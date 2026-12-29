/**
 * Jump In — chalk drawings of plays, coverages and single routes. They are drawn from the same data the field uses
 * (design.ts), so what's on the card is what the players run. Depth past ten yards is squeezed so a go route and a
 * hitch both fit; everything short of that is to scale.
 */
import type { DefForm } from "@/lib/rebuild/formations";
import { ALIGN, FIELD_W, formOf, LOOKS, MID, OL_X, SLOTS, spotsOf, ZONES, type DefLook, type Formation, type Play, type Route, type Slot } from "@/lib/rebuild/play/design";

const TOP = 15.5;
const BACK = 7.8;
const deep = (y: number) => (y <= 10 ? y : 10 + (y - 10) * 0.34);
const Y = (y: number) => TOP - Math.max(-BACK, Math.min(TOP - 0.7, deep(y)));
type Pt = [number, number];
const line = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${Y(y).toFixed(1)}`).join(" ");

/** Field points of a route, laid out the way the sim does it ("in" is toward the middle of the field). */
function routePts(from: Pt, route: Route): Pt[] {
  const inward = from[0] < MID ? 1 : -1;
  return [from, ...route.pts.map(([i, u]) => [Math.max(1.2, Math.min(FIELD_W - 1.2, from[0] + i * inward)), from[1] + u] as Pt)];
}

/** An arrowhead (or a stop, for a route that sits down) at the end of a path, in drawing units. */
function Tip({ pts, stop, first }: { pts: Pt[]; stop?: boolean; first?: boolean }) {
  const b = pts[pts.length - 1] as Pt;
  const cls = first ? "jp-first" : "jp-line";
  const [bx, by] = [b[0], Y(b[1])];
  if (stop) return <circle cx={bx} cy={by} r={first ? 1.05 : 0.8} className={`${cls} jp-fill`} />;
  let a = pts[pts.length - 2] as Pt;
  for (let i = pts.length - 2; i >= 0; i--) {
    a = pts[i] as Pt;
    if (Math.hypot(a[0] - bx, Y(a[1]) - by) > 0.6) break;
  }
  const ang = (Math.atan2(by - Y(a[1]), bx - a[0]) * 180) / Math.PI;
  const k = first ? 1.25 : 1;
  return <path d={`M${1.5 * k} 0 L${-0.9 * k} ${1.15 * k} L${-0.9 * k} ${-1.15 * k} Z`} transform={`translate(${bx} ${by}) rotate(${ang})`} className={`${cls} jp-fill`} />;
}

const Grass = () => (
  <>
    {[5, 10, 20].map((y) => (
      <line key={y} x1={-60} x2={FIELD_W + 60} y1={Y(y)} y2={Y(y)} className="jp-yard" />
    ))}
    {[2, 4, 6, 8].map((y) => (
      <path key={y} d={`M15 ${Y(y)}h1.2M23.8 ${Y(y)}h1.2`} className="jp-yard" />
    ))}
    <line x1={-60} x2={FIELD_W + 60} y1={Y(0)} y2={Y(0)} className="jp-los" />
  </>
);
const VB = `0 0 ${FIELD_W} ${TOP + BACK}`;

/** The play on a chalkboard: formation, routes, the run, who blocks. `routes` overrides the play's own (after hot routes). */
export function PlayArt({ play, routes, className = "" }: { play: Play; routes?: Partial<Record<Slot, Route>> | undefined; className?: string }) {
  const at = spotsOf(play);
  const run = play.run;
  const rts = routes ?? play.routes;
  const spot = (s: Slot): Pt => (run?.start && run.carrier === s ? run.start : at[s]);
  const from = (s: Slot): Pt => (play.motion?.slot === s ? play.motion.to : spot(s));
  const runPts: Pt[] | null = run ? [run.carrier === "QB" ? at.QB : from(run.carrier), ...(run.via ? [run.via] : []), ...(run.carrier === "QB" ? [] : [run.mesh]), run.aim, [run.aim[0] + (run.aim[0] - run.mesh[0]) * 0.12, 7]] : null;
  const under = !!formOf(play).under;
  return (
    <svg viewBox={VB} preserveAspectRatio="xMidYMid meet" className={className} aria-hidden>
      <Grass />
      {/* Everyone who's blocking first, so the routes sit on top. */}
      {OL_X.map((x) => (
        <rect key={x} x={x - 0.72} y={Y(-0.6) - 0.72} width="1.44" height="1.44" className="jp-man" />
      ))}
      {SLOTS.map((s) => {
        if (rts[s] || run?.carrier === s) return null;
        const [x, y] = from(s);
        return <path key={s} d={`M${x} ${Y(y)}V${Y(y + 2)}M${x - 0.9} ${Y(y + 2)}h1.8`} className="jp-line jp-stroke" strokeWidth="0.55" />;
      })}
      {play.pa && <path d={line([at.RB, [MID + (play.flip ? -1.2 : 1.2), -3.4], [MID + (play.flip ? -1.8 : 1.8), 1.6]])} className="jp-line jp-stroke" strokeWidth="0.55" strokeDasharray="0.9 0.9" />}
      {play.motion && <path d={line([spot(play.motion.slot), play.motion.to])} className="jp-motion jp-stroke" strokeWidth="0.6" strokeDasharray="0.6 1" />}
      {SLOTS.filter((s) => rts[s] && run?.carrier !== s)
        .sort((a, b) => Number(a === play.read) - Number(b === play.read))
        .map((s) => {
          const pts = routePts(from(s), rts[s] as Route);
          const first = s === play.read;
          return (
            <g key={s}>
              <path d={line(pts)} className={`${first ? "jp-first" : "jp-line"} jp-stroke`} strokeWidth={first ? 1.15 : 0.7} />
              <Tip pts={pts} stop={rts[s]?.end === "sit"} first={first} />
            </g>
          );
        })}
      {runPts && (
        <>
          <path d={line(runPts)} className="jp-first jp-stroke" strokeWidth="1.5" />
          <Tip pts={runPts} first />
        </>
      )}
      {SLOTS.map((s) => {
        const [x, y] = spot(s);
        return <circle key={s} cx={x} cy={Y(y)} r="1.05" className={s === play.read || run?.carrier === s ? "jp-first jp-fill" : "jp-man"} />;
      })}
      <circle cx={at.QB[0]} cy={Y(under ? -1.9 : at.QB[1])} r="1.05" className={run?.carrier === "QB" ? "jp-first jp-fill" : "jp-man"} />
    </svg>
  );
}

/** Just where everyone stands. */
export function FormArt({ form, className = "" }: { form: Formation; className?: string }) {
  return (
    <svg viewBox={VB} preserveAspectRatio="xMidYMid meet" className={className} aria-hidden>
      <Grass />
      {OL_X.map((x) => (
        <rect key={x} x={x - 0.72} y={Y(-0.6) - 0.72} width="1.44" height="1.44" className="jp-man" />
      ))}
      {SLOTS.map((s) => (
        <circle key={s} cx={form.at[s][0]} cy={Y(form.at[s][1])} r="1.3" className="jp-first jp-fill" />
      ))}
      <circle cx={MID} cy={Y(form.under ? -1.9 : form.at.QB[1])} r="1.3" className="jp-man" />
    </svg>
  );
}

/** A coverage: who drops where, who has a man, who's coming. */
/** `front`: the men stand where that front puts them (play/sim.ts frontSpots); the man it brings in has a ring. */
export function LookArt({ look, front, className = "" }: { look: DefLook; front?: DefForm | undefined; className?: string }) {
  const L = LOOKS[look];
  const z = ZONES[look] ?? {};
  const spots: Record<string, Pt> = { CB1: [4.5, L.press ? 2.4 : 6], CB2: [35.5, L.press ? 2.4 : 6], CB3: [30, L.press ? 2.8 : 5], LB1: [16.5, 4], LB2: [24, 4], S1: [L.S1[0], Math.min(13, L.S1[1])], S2: [L.S2[0], L.S2[1]] };
  // Who the front brings in: 4-3 and 3-4 in the third corner's job (3-4: stood up on the end, or the man who comes), dime for the second linebacker.
  let extra = "";
  if (front === "dime") {
    extra = "LB2";
    spots["LB1"] = [17.5, 4];
  } else if (front === "43" || front === "34") {
    extra = "CB3";
    spots["CB3"] = [28, 3.8];
    spots["LB1"] = [18.5, 4];
    if (front === "34") {
      spots["CB3"] = [27, 1.4];
      for (const [role, x] of [["LB1", 13.4], ["LB2", 26.6]] as const) if (L.rush.includes(role)) spots[role] = [x, 1.3];
      const comes = L.rush.find((r) => r === "LB1" || r === "LB2");
      if (comes) extra = comes;
      if (L.rush.length) spots["CB3"] = [25.5, 4.5];
    }
  }
  const manOf: Record<string, Pt> = L.man ? { CB1: ALIGN.WR1, CB2: ALIGN.WR2, CB3: ALIGN.SLOT, LB2: ALIGN.TE, [look === "allout" ? "S1" : L.rush.includes("LB1") ? "S2" : "LB1"]: ALIGN.RB } : {};
  return (
    <svg viewBox={VB} preserveAspectRatio="xMidYMid meet" className={className} aria-hidden>
      <Grass />
      {Object.entries(z).map(([role, [x, y, isDeep]]) => (
        <ellipse key={role} cx={x} cy={isDeep ? 2.6 : Y(y)} rx={isDeep ? (look === "deep" ? 4.8 : 6) : 3.7} ry={isDeep ? 2.3 : 2.1} className={isDeep ? "jp-deep" : "jp-under"} />
      ))}
      {[16.4, 18.8, 21.2, 23.6].map((x) => (
        <path key={x} d={`M${x} ${Y(1.2)}L${MID + (x - MID) * 0.5} ${Y(-3.6)}`} className="jp-rush jp-stroke" strokeWidth="0.6" />
      ))}
      {L.rush.map((role) => {
        const a = spots[role] as Pt;
        const pts: Pt[] = [a, [MID + (a[0] - MID) * 0.7, -0.5], [MID + (a[0] - MID) * 0.2, -4.2]];
        return <path key={role} d={line(pts)} className="jp-rush jp-stroke" strokeWidth="1.3" />;
      })}
      {Object.entries(manOf).map(([role, to]) => (L.rush.includes(role) ? null : <path key={role} d={line([spots[role] as Pt, to])} className="jp-line jp-stroke" strokeWidth="0.6" strokeDasharray="0.8 0.8" />))}
      {Object.values(ALIGN).map(([x, y]) => (
        <circle key={`${x},${y}`} cx={x} cy={Y(y)} r="0.7" className="jp-ghost" />
      ))}
      {[16.4, 18.8, 21.2, 23.6].map((x) => (
        <circle key={x} cx={x} cy={Y(1.2)} r="0.95" className="jp-man" />
      ))}
      {Object.entries(spots).map(([role, [x, y]]) => (
        <circle key={role} cx={x} cy={Y(y)} r="1.05" className={L.rush.includes(role) ? "jp-hot jp-fill" : "jp-first jp-fill"} />
      ))}
      {extra && <circle cx={(spots[extra] as Pt)[0]} cy={Y((spots[extra] as Pt)[1])} r="1.9" className="jp-line jp-stroke" strokeWidth="0.45" />}
    </svg>
  );
}

/** One route by itself, for the hot route buttons. Null = stay in and block. */
export function RouteGlyph({ route, left, className = "" }: { route: Route | null; left: boolean; className?: string }) {
  if (!route)
    return (
      <svg viewBox="0 0 24 24" className={className} aria-hidden>
        <path d="M12 20V8M6 8h12" className="jp-first jp-stroke" strokeWidth="2.4" />
      </svg>
    );
  const s = left ? 1 : -1;
  const pts: Pt[] = [[0, 0], ...route.pts.map(([i, u]) => [i * s, deep(Math.min(u, 22))] as Pt)];
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const k = Math.min(16 / Math.max(3, x1 - x0), 17 / Math.max(6, y1 - y0));
  const px = (p: Pt): Pt => [12 + (p[0] - (x0 + x1) / 2) * k, 12 - (p[1] - (y0 + y1) / 2) * k];
  const q = pts.map(px);
  const [a, b] = [q[q.length - 2] as Pt, q[q.length - 1] as Pt];
  const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d={q.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("")} className="jp-first jp-stroke" strokeWidth="2" />
      {route.end === "sit" ? <circle cx={b[0]} cy={b[1]} r="2.2" className="jp-first jp-fill" /> : <path d="M3.2 0L-1.6 2.7V-2.7Z" transform={`translate(${b[0]} ${b[1]}) rotate(${ang})`} className="jp-first jp-fill" />}
    </svg>
  );
}
