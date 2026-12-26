/**
 * A Park football play as a small field: five dots, where each goes, him in his own color, and a ball on the one who throws. Made to be read
 * at 145 by 70 points over the real field, so every line has a dark edge and nothing behind it is covered up more than it must be.
 */
import { playLines, type ManLine } from "@/lib/park/football/draw";
import type { Man, ParkPlay } from "@/lib/park/football/plays";

const [W, H] = [145, 70];
/** The field in the picture: all of its width, from behind the passer to where the deep routes are still going. */
const x = (v: number) => 4 + (v / 40) * (W - 8);
const [LOW, HIGH] = [-7, 14.6];
const y = (v: number) => H - 3 - ((v - LOW) / (HIGH - LOW)) * (H - 6);
const spot = ([a, b]: readonly [number, number]): [number, number] => [x(a), y(b)];

/** His way in the picture's own points, cut off where the picture ends. */
function way(m: ManLine): [number, number][] {
  const out: [number, number][] = [spot(m.at)];
  for (let i = 1; i < m.path.length; i++) {
    const [a, b] = [m.path[i - 1]!, m.path[i]!];
    if (b[1] <= HIGH) {
      out.push(spot(b));
      continue;
    }
    const k = (HIGH - a[1]) / (b[1] - a[1]);
    if (k > 0) out.push(spot([a[0] + (b[0] - a[0]) * k, HIGH]));
    break;
  }
  return out;
}
/** What the end of a way looks like: an arrow for one who keeps going, a bar across for one who stops. */
function endOf(p: readonly [number, number][], end: ManLine["end"], size: number): string {
  const [a, b] = [p.at(-2)!, p.at(-1)!];
  const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const [dx, dy] = [(b[0] - a[0]) / n, (b[1] - a[1]) / n];
  const at = (along: number, side: number) => `${(b[0] + dx * along - dy * side).toFixed(1)} ${(b[1] + dy * along + dx * side).toFixed(1)}`;
  return end === "sit" ? `M${at(0, -size)}L${at(0, size)}` : `M${at(-size, -size)}L${at(0, 0)}L${at(-size, size)}`;
}

export function PlayPic({ play, me, color, men = 5, className = "" }: {
  play: ParkPlay;
  /** Which man he is in this play. */
  me: Man;
  /** His outfit's color (`topA`). */
  color: string;
  men?: 5 | 6 | 7;
  className?: string;
}) {
  const { men: all, toss } = playLines(play, men);
  // (He is drawn last, over everybody.)
  const rows = [...all].sort((a, b) => Number(a.man === me) - Number(b.man === me));
  const ball = all.find((m) => m.end === "throw")!;
  const [bx, by] = spot(ball.at);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} aria-hidden focusable="false">
      <path d={`M2 ${y(0)}H${W - 2}`} stroke="#8fd3ff" strokeOpacity={0.75} strokeWidth={1.2} strokeDasharray="5 3" />
      {toss && <path d={`M${spot(toss[0]).join(" ")}L${spot(toss[1]).join(" ")}`} stroke="#ffd166" strokeWidth={2} strokeDasharray="2.5 2.5" fill="none" />}
      {rows.map((m) => {
        const his = m.man === me;
        const p = way(m);
        const [cx, cy] = p[0]!;
        const d = p.length > 1 ? `M${p.map((q) => q.map((v) => v.toFixed(1)).join(" ")).join("L")}` : "";
        const end = p.length > 1 ? endOf(p, m.end, his ? 4.6 : 3.4) : m.end === "block" ? `M${cx - 4} ${cy - 7}H${cx + 4}M${cx} ${cy - 7}V${cy}` : "";
        const dash = m.late ? "3 2.6" : undefined;
        const line = (stroke: string, width: number, dashed = false) => (
          <>
            {d && <path d={d} stroke={stroke} strokeWidth={width} strokeDasharray={dashed ? dash : undefined} />}
            {end && <path d={end} stroke={stroke} strokeWidth={width} />}
          </>
        );
        return (
          <g key={m.man} fill="none" strokeLinejoin="round" strokeLinecap="round">
            {line("#0b0f17", his ? 7 : 4.2)}
            {his ? (
              <>
                {line("#ffffff", 5)}
                {line(color, 3)}
              </>
            ) : (
              line("#dfe6f2", 1.9, true)
            )}
            <circle cx={cx} cy={cy} r={his ? 5.6 : 3.7} fill={his ? color : "#dfe6f2"} stroke={his ? "#ffffff" : "#0b0f17"} strokeWidth={his ? 1.8 : 1.2} />
            {his && <circle cx={cx} cy={cy} r={6.9} stroke="#0b0f17" strokeWidth={1} />}
          </g>
        );
      })}
      {/* The ball, beside the one who has it. */}
      <g transform={`translate(${bx - 11} ${by + 0.5}) rotate(-28)`}>
        <ellipse rx={5.4} ry={3.4} fill="#a5562a" stroke="#0b0f17" strokeWidth={1.2} />
        <path d="M-2.4 0H2.4M-1.2 -1.1V1.1M0 -1.1V1.1M1.2 -1.1V1.1" stroke="#ffffff" strokeWidth={0.8} />
      </g>
    </svg>
  );
}

/** Four plays in a row, each a button. `me`: which man he would be in each. The field shows through. */
export function PlayPicker({ plays, me, color, how, onPick }: {
  plays: readonly ParkPlay[];
  me: (play: ParkPlay) => Man;
  color: string;
  /** The play in a few words, for somebody who can't see it. */
  how?: Partial<Record<ParkPlay["id"], string>>;
  onPick: (play: ParkPlay["id"]) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Pick a play">
      {plays.map((p) => (
        <button key={p.id} type="button" onClick={() => onPick(p.id)} aria-label={how?.[p.id] ? `${p.name}. ${how[p.id]}` : p.name} className="relative h-[70px] min-w-0 overflow-hidden rounded-xl border border-foreground/40 bg-background/60 active:bg-background/80">
          <PlayPic play={p} me={me(p)} color={color} className="h-full w-full" />
          <b className="absolute bottom-0.5 left-1.5 font-display text-[19px] font-normal leading-none" style={{ textShadow: "0 0 3px #000, 0 1px 2px #000" }}>
            {p.name}
          </b>
        </button>
      ))}
    </div>
  );
}
