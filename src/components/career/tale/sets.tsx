/**
 * Career story · places that fit the words: a hotel room, the kitchen at home, the car. Arcade look only. Drawn as shapes, so nothing is downloaded.
 * Each is layers: the far wall (a little out of focus), the furniture, and for some a piece in front of the people. One light per place, from one
 * side, and the same light lies on whoever stands there (tale.css, `data-light`).
 */
export interface Set3 {
  key: "hotel" | "kitchen" | "car";
  /** The side the light comes from. */
  light: "left" | "right";
}

const SETS: Readonly<Record<string, Set3>> = {
  "nfl.call.room-614": { key: "hotel", light: "left" },
  "nfl.call.days": { key: "kitchen", light: "left" },
  "nfl.call.drive": { key: "car", light: "right" },
};
export const setFor = (id: string): Set3 | null => SETS[id] ?? null;

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const Art = ({ layer, children }: { layer: "far" | "mid" | "front"; children: React.ReactNode }) => (
  <svg className={`ct-set3 ct-${layer}`} viewBox="0 0 390 640" preserveAspectRatio={layer === "front" ? "xMidYMax slice" : "xMidYMin slice"} aria-hidden>
    {children}
  </svg>
);

const Hotel = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="h-wall" />
      {range(14).map((i) => <rect key={i} x={i * 31 - 12} y={-20} width={13} height={440} className="h-stripe" />)}
      {/* The window: the city at night, curtains drawn back. */}
      <rect x={22} y={60} width={128} height={190} className="night3" />
      {range(26).map((i) => <rect key={i} x={30 + ((i * 37) % 106)} y={160 + ((i * 23) % 80)} width={6} height={8} className="lit3" />)}
      <path d="M86 60v190M22 150h128" className="frame3" />
      <path d="M6 44h34q-6 110 8 220H6zM166 44h-34q6 110-8 220h42z" className="curtain3" />
      <rect x={0} y={36} width={172} height={14} rx={4} className="wood-d" />
      {/* A hotel picture, bolted on. */}
      <rect x={214} y={96} width={118} height={86} rx={4} className="wood-d" />
      <rect x={222} y={104} width={102} height={70} className="paper3" />
      <path d="M222 156q26-32 52-8t50-22v48H222z" className="hill3" />
      <circle cx={296} cy={124} r={10} className="sun3" />
      <rect x={-20} y={418} width={430} height={242} className="carpet3" />
      <rect x={-20} y={412} width={430} height={10} className="wood-d" />
    </Art>
    <Art layer="mid">
      {/* The bed, pushed to the wall. */}
      <rect x={224} y={150} width={190} height={262} rx={14} className="wood-d" />
      <rect x={236} y={180} width={74} height={44} rx={16} className="linen3" />
      <rect x={318} y={176} width={74} height={46} rx={16} className="linen3" />
      <rect x={212} y={216} width={204} height={212} rx={16} className="linen3" />
      <path d="M212 248h204v194q-102 14-204 0z" className="duvet3" />
      <path d="M212 248h204v18H212z" className="duvet-hi" />
      {/* The lamp that lights the room. */}
      <radialGradient id="h-glow"><stop offset="0" className="s-glow" stopOpacity={0.55} /><stop offset="1" className="s-glow" stopOpacity={0} /></radialGradient>
      <circle cx={180} cy={258} r={150} fill="url(#h-glow)" />
      <rect x={154} y={350} width={56} height={78} rx={4} className="wood-d" />
      <path d="M182 350v-62" className="pole3" />
      <path d="M156 296l12-50h28l12 50z" className="shade3" />
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);

const Kitchen = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="k-wall" />
      {/* Morning at the window over the sink. */}
      <rect x={20} y={62} width={140} height={168} rx={4} className="sky3" />
      <path d="M20 190q40-30 70-6t70-18v64H20z" className="hill3" />
      <circle cx={58} cy={108} r={19} className="sun3" />
      <path d="M90 62v168M20 146h140" className="frame-w" />
      <rect x={14} y={56} width={152} height={180} rx={6} className="trim3" />
      {/* Cupboards, the fridge with its magnets. */}
      {[176, 234].map((x) => <g key={x}><rect x={x} y={44} width={54} height={136} rx={5} className="cup3" /><rect x={x + 7} y={53} width={40} height={118} rx={4} className="cup-in" /><circle cx={x + 42} cy={116} r={3.5} className="knob3" /></g>)}
      <rect x={306} y={40} width={110} height={390} rx={12} className="fridge3" />
      <path d="M306 164h110M320 76v62M320 192v92" className="handle3" />
      <rect x={340} y={200} width={34} height={42} rx={2} className="paper3" />
      <path d="M345 232l8-14 7 9 6-12 4 17z" className="hill3" />
      <circle cx={357} cy={198} r={5} className="sun3" />
      {range(8).flatMap((i) => range(3).map((r) => <rect key={`${i}-${r}`} x={-12 + i * 40 + (r % 2) * 20} y={240 + r * 22} width={37} height={19} rx={3} className="tile3" />))}
      <rect x={-20} y={430} width={430} height={230} className="floor-k" />
    </Art>
    <Art layer="mid">
      <rect x={-20} y={306} width={320} height={18} rx={4} className="counter3" />
      <rect x={-20} y={322} width={320} height={118} className="cup3" />
      {range(4).map((i) => <rect key={i} x={-6 + i * 78} y={336} width={68} height={94} rx={5} className="cup-in" />)}
      <path d="M44 306v-26q0-10 12-10h10" className="pole3" />
      {/* The kettle, the rice pot, a towel. */}
      <path d="M196 306v-34q0-16 22-16t22 16v34z" className="kettle3" />
      <path d="M240 276l16-8M204 262q14-24 28 0" className="pole3" />
      <rect x={106} y={272} width={56} height={34} rx={8} className="pot3" />
      <rect x={100} y={266} width={68} height={10} rx={5} className="pot-lid" />
      <path d="M20 62l180 420h-200z" className="beam3" />
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
    <Art layer="front">
      {/* The table, and the phone nobody may cover. */}
      <path d="M-30 586q225-34 450 0v80H-30z" className="table3" />
      <path d="M-30 586q225-34 450 0v10q-225-34-450 0z" className="table-hi" />
      <rect x={166} y={588} width={38} height={20} rx={5} transform="rotate(-8 185 598)" className="phone3" />
    </Art>
  </>
);

const Car = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="cabin3" />
      {/* Through the windshield: early sky, the road away. */}
      <path d="M26 64h338l30 262H-4z" className="sky-dawn" />
      <path d="M-4 250q70-34 130-8t120-22 148 10v96H-4z" className="hill3" />
      <path d="M150 326l34-96h22l50 96z" className="road3" />
      <path d="M195 240v14M195 268v20M195 302v24" className="lane3" />
      <circle cx={304} cy={148} r={24} className="sun3" />
    </Art>
    <Art layer="mid">
      <path d="M-20 -20h430v86q-215 30-430 0z" className="roof3" />
      <path d="M26 64L-4 326M364 64l30 262" className="pillar3" />
      {/* The mirror, and what hangs from it. */}
      <path d="M195 48v30" className="pole3" />
      <rect x={156} y={76} width={78} height={28} rx={11} className="trim-d" />
      <rect x={163} y={81} width={64} height={18} rx={7} className="glass3" />
      <path d="M214 104v26" className="string3" />
      <path d="M214 128l-12 24h24z" className="tree3" />
      {/* Two seat backs. */}
      {[44, 232].map((x) => <g key={x}><rect x={x + 30} y={236} width={54} height={56} rx={20} className="seat3" /><rect x={x} y={286} width={114} height={320} rx={38} className="seat3" /><path d={`M${x + 26} 316v220M${x + 88} 316v220`} className="seam3" /></g>)}
      <path d="M390 90l-150 420h180z" className="beam3" />
    </Art>
    <Art layer="front">
      {/* The dash and the wheel, in front of them. */}
      <path d="M-30 560q225-44 450 0v100H-30z" className="dash3" />
      <path d="M-30 560q225-44 450 0v12q-225-44-450 0z" className="dash-hi" />
      <circle cx={318} cy={636} r={66} className="wheel3" />
      <path d="M254 632h128" className="wheel3" />
      <rect x={60} y={590} width={60} height={34} rx={6} className="bag3" />
    </Art>
  </>
);

const DRAW = { hotel: Hotel, kitchen: Kitchen, car: Car };
export function Set3Art({ set }: { set: Set3 }) {
  const Draw = DRAW[set.key];
  return <Draw />;
}
