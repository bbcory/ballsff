/**
 * Career story · places that fit the words. Arcade look only. Drawn as shapes, so nothing is downloaded. Each is layers: the far wall (a little out
 * of focus), the furniture, and for some a piece in front of the people. One light per place, from one side, and the same light lies on whoever
 * stands there (tale.css, `data-light`). Day or evening by what the words say. Which place a scene gets is read from its own narration, so a new
 * scene gets the right one without a list (where.ts); Lou's stand, Fresh Cuts and Coral Street wear the City's colors.
 */
import type { Where } from "./where";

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
      <rect x={22} y={60} width={128} height={190} className="sky" />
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
      <rect x={20} y={62} width={140} height={168} rx={4} className="sky" />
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
      <path d="M26 64h338l30 262H-4z" className="sky" />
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
      {/* The back seat between, then the two in front, each where somebody sits. */}
      <rect x={140} y={262} width={110} height={220} rx={30} className="seat-d" />
      {[46, 236].map((x) => <g key={x}><rect x={x + 30} y={236} width={54} height={56} rx={20} className="seat3" /><rect x={x} y={286} width={114} height={320} rx={38} className="seat3" /><path d={`M${x + 26} 316v220M${x + 88} 316v220`} className="seam3" /></g>)}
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

/** A shop front of Coral Street: brick, a lit window, a striped awning. */
const Front = ({ x, w, wall, awn }: { x: number; w: number; wall: string; awn: string }) => (
  <g>
    <rect x={x} y={70} width={w} height={360} className={wall} />
    {[0, 1].map((i) => <rect key={i} x={x + 14 + i * (w / 2)} y={96} width={w / 2 - 28} height={56} rx={4} className="pane3" />)}
    <path d={`M${x + 8} 196h${w - 16}l10 34h-${w + 4}z`} className={awn} />
    {range(Math.floor(w / 28)).map((i) => <path key={i} d={`M${x + 14 + i * 28} 196h13l2 34h-13z`} className="stripe-w" />)}
    <rect x={x + 16} y={244} width={w - 32} height={150} rx={4} className="pane3" />
  </g>
);
const Palm = ({ x }: { x: number }) => (
  <g>
    <path d={`M${x} 430q8-160-4-300`} className="trunk3" />
    <path d={`M${x - 4} 130q-44-22-66 12 40-10 66-12 4-48 46-50-28 20-46 50 44-20 66 14-36-18-66-14 22 16 22 46-12-28-22-46z`} className="leaf3" />
  </g>
);
const Lights = ({ y }: { y: number }) => (
  <g>
    <path d={`M-10 ${y}q100 40 200 0t210 0`} className="wire3" />
    {range(11).map((i) => <circle key={i} cx={i * 40 - 4} cy={y + (i % 5 === 0 ? 2 : 18)} r={5} className="bulb3" />)}
  </g>
);
const Outside = () => (
  <>
    <rect x={-20} y={-20} width={430} height={450} className="sky" />
    <rect x={-20} y={426} width={430} height={240} className="pave3" />
    <rect x={-20} y={420} width={430} height={12} className="curb3" />
  </>
);

const Street = () => (
  <>
    <Art layer="far">
      <Outside />
      <Front x={-20} w={150} wall="brick3" awn="awn-teal" />
      <Front x={130} w={140} wall="plaster3" awn="awn-red" />
      <Front x={270} w={140} wall="brick-b" awn="awn-sun" />
      <rect x={146} y={164} width={108} height={28} rx={4} className="sign-pink" />
      <text x={200} y={183} textAnchor="middle" className="sign-t">FRESH CUTS</text>
    </Art>
    <Art layer="mid">
      <Lights y={52} />
      <Palm x={356} />
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const Lous = () => (
  <>
    <Art layer="far">
      <Outside />
      <Front x={-20} w={150} wall="brick3" awn="awn-teal" />
      <Front x={130} w={140} wall="plaster3" awn="awn-sun" />
      <Palm x={36} />
    </Art>
    <Art layer="mid">
      <Lights y={40} />
      {/* The stand: the red sign, the awning, Lou's board, the checked counter. */}
      <rect x={168} y={74} width={214} height={74} rx={12} className="sign-red" />
      <text x={275} y={127} textAnchor="middle" className="sign-big">LOU'S</text>
      <path d="M160 156h232l12 44H148z" className="awn-red" />
      {range(8).map((i) => <path key={i} d={`M${170 + i * 29} 156h13l2 44h-13z`} className="stripe-w" />)}
      <path d="M168 200v230M382 200v230" className="pole3" />
      <rect x={272} y={214} width={94} height={108} rx={6} className="chalk3" />
      {range(5).map((i) => <path key={i} d={`M284 ${234 + i * 18}h${44 + ((i * 13) % 28)}m8 0h10`} className="chalk-line" />)}
      <rect x={160} y={340} width={232} height={90} className="check-a" />
      {range(16).flatMap((i) => range(5).map((r) => (i + r) % 2 ? null : <rect key={`${i}-${r}`} x={160 + i * 14.5} y={340 + r * 18} width={14.5} height={18} className="check-b" />))}
      <rect x={154} y={330} width={244} height={14} rx={4} className="counter3" />
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const Barber = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="peach3" />
      <rect x={96} y={30} width={198} height={34} rx={6} className="sign-pink" />
      <text x={195} y={53} textAnchor="middle" className="sign-t">FRESH CUTS</text>
      {[26, 214].map((x) => <g key={x}><rect x={x} y={90} width={150} height={220} rx={70} className="gold3" /><rect x={x + 12} y={102} width={126} height={196} rx={60} className="mirror3" /><path d={`M${x + 34} 250l70-120M${x + 62} 262l52-90`} className="glint3" /></g>)}
      <rect x={-20} y={430} width={430} height={230} className="floor-k" />
    </Art>
    <Art layer="mid">
      {range(4).map((i) => <g key={i}><rect x={176} y={96 + i * 54} width={38} height={46} rx={3} className="paper3" /><circle cx={195} cy={122 + i * 54} r={11} className="skin3" /><path d={`M183 118q12-${18 + (i % 3) * 5} 24 0z`} className="hair3" /></g>)}
      <rect x={-20} y={318} width={430} height={16} rx={4} className="counter3" />
      <rect x={-20} y={334} width={430} height={100} className="cup3" />
      {[40, 66, 300, 328].map((x, i) => <rect key={x} x={x} y={280 - (i % 2) * 10} width={16} height={38 + (i % 2) * 10} rx={5} className={i % 2 ? "kettle3" : "kettle-b"} />)}
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const Booth = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="k-wall" />
      <rect x={24} y={60} width={342} height={180} rx={8} className="sky" />
      <path d="M24 190h60v-40h50v24h60v-52h56v36h50v-20h66v102H24z" className="city3" />
      <path d="M138 60v180M252 60v180" className="frame-w" />
      <rect x={18} y={54} width={354} height={192} rx={8} className="trim3" />
      {[90, 300].map((x) => <g key={x}><path d={`M${x} -20v40`} className="pole3" /><path d={`M${x - 24} 44q24-44 48 0z`} className="awn-red" /><circle cx={x} cy={48} r={8} className="bulb3" /></g>)}
    </Art>
    <Art layer="mid">
      <path d="M-30 300q0-30 30-30h390q30 0 30 30v300H-30z" className="vinyl3" />
      {range(9).map((i) => <path key={i} d={`M${18 + i * 45} 282v230`} className="seam-r" />)}
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
    <Art layer="front">
      <path d="M-30 582q225-26 450 0v80H-30z" className="table3" />
      <path d="M-30 582q225-26 450 0v10q-225-26-450 0z" className="table-hi" />
      <ellipse cx={90} cy={600} rx={42} ry={11} className="paper3" />
      <rect x={290} y={566} width={22} height={36} rx={5} className="glass3" />
    </Art>
  </>
);
const Plane = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="hull3" />
      <path d="M-20 -20h430v66q-215 40-430 0z" className="bin3" />
      {[22, 150, 278].map((x) => <g key={x}><rect x={x} y={104} width={90} height={136} rx={42} className="bin3" /><rect x={x + 10} y={114} width={70} height={116} rx={34} className="sky" /><path d={`M${x + 12} 196q18-18 38-6t30-4v30q-14 20-34 20t-34-18z`} className="cloud3" /></g>)}
    </Art>
    <Art layer="mid">
      {[24, 150, 276].map((x) => <g key={x}><rect x={x} y={280} width={90} height={360} rx={30} className="seat-b" /><rect x={x + 14} y={290} width={62} height={36} rx={12} className="linen3" /></g>)}
      <path d="M390 60l-160 460h190z" className="beam3" />
    </Art>
  </>
);
const Film = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="dark3" />
      {/* The screen, a play stopped on it, and the projector's light. */}
      <rect x={34} y={70} width={322} height={196} rx={6} className="screen3" />
      <path d="M195 82v172M60 220h270" className="chalk-line" />
      {range(9).map((i) => <circle key={i} cx={80 + ((i * 71) % 236)} cy={110 + ((i * 47) % 120)} r={7} className={i % 2 ? "dot-a" : "dot-b"} />)}
      <path d="M96 196q50-70 120-50" className="chalk-line" />
    </Art>
    <Art layer="mid">
      <path d="M195 -20L34 266h322z" className="beam3" />
      {[16, 118, 220, 322].map((x) => <g key={x}><rect x={x} y={330} width={66} height={80} rx={18} className="seat-d" /><rect x={x - 6} y={398} width={78} height={160} rx={14} className="seat-d" /></g>)}
    </Art>
  </>
);
const Laundry = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="k-wall" />
      {range(9).flatMap((i) => range(4).map((r) => <rect key={`${i}-${r}`} x={-8 + i * 46} y={-10 + r * 34} width={43} height={31} rx={3} className="tile3" />))}
      <rect x={-20} y={430} width={430} height={230} className="dark-floor" />
    </Art>
    <Art layer="mid">
      <rect x={-10} y={140} width={410} height={12} className="counter3" />
      {range(7).map((i) => <rect key={i} x={12 + i * 56} y={104 - (i % 3) * 8} width={44} height={36 + (i % 3) * 8} rx={8} className={i % 2 ? "linen3" : "duvet3"} />)}
      {[10, 137, 264].map((x) => <g key={x}><rect x={x} y={200} width={116} height={228} rx={10} className="fridge3" /><circle cx={x + 58} cy={326} r={42} className="handle3" /><circle cx={x + 58} cy={326} r={32} className="mirror3" /><path d={`M${x + 34} 336q24-20 48 0`} className="chalk-line" /><circle cx={x + 24} cy={230} r={8} className="knob3" /></g>)}
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const Cage = () => (
  <>
    <Art layer="far">
      <Outside />
      <Front x={-20} w={150} wall="brick-b" awn="awn-sun" />
      <Front x={260} w={150} wall="brick3" awn="awn-teal" />
      <Palm x={176} />
    </Art>
    <Art layer="mid">
      {range(16).map((i) => <path key={i} d={`M${-200 + i * 40} 120l300 310M${300 - 200 + i * 40} 120L${-200 + i * 40} 430`} className="fence3" />)}
      <path d="M-20 120h430M40 120v310M350 120v310" className="pole3" />
      <rect x={244} y={96} width={92} height={62} rx={4} className="linen3" />
      <path d="M270 150h40l-7 30h-26z" className="net3" />
      <path d="M266 150h48" className="rim3" />
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const Porch = () => (
  <>
    <Art layer="far">
      <Outside />
      <rect x={20} y={90} width={350} height={340} className="plaster3" />
      <path d="M-20 130L195 20l215 110v26L195 50-20 156z" className="roof-r" />
      <rect x={150} y={180} width={90} height={250} rx={4} className="wood-d" />
      <circle cx={224} cy={310} r={6} className="knob3" />
      {[50, 270].map((x) => <g key={x}><rect x={x} y={200} width={70} height={90} className="pane3" /><path d={`M${x + 35} 200v90M${x} 245h70`} className="frame-w" /></g>)}
    </Art>
    <Art layer="mid">
      <path d="M20 90v340M370 90v340M-20 350h150M260 350h150" className="rail3" />
      {range(12).map((i) => <path key={i} d={`M${i < 6 ? i * 24 : 270 + (i - 6) * 24} 350v80`} className="rail3" />)}
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const Roof = () => (
  <>
    <Art layer="far">
      <Outside />
      <path d="M-20 300L120 130l150 170z" className="brick-b" />
    </Art>
    <Art layer="mid">
      <path d="M40 260L220 80l190 190v40L220 130 60 290z" className="roof-r" />
      <path d="M220 80l120 120-90 36-76-106z" className="tarp3" />
      <path d="M200 120l36 92M250 108l40 110" className="chalk-line" />
      <rect x={90} y={250} width={270} height={180} className="plaster3" />
      <rect x={130} y={280} width={66} height={70} className="pane3" />
      <path d="M40 430L90 120M82 430l50-310M50 370h42M60 310h42M70 250h42M80 190h42" className="rail3" />
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const Garage = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="brick-b" />
      <rect x={28} y={60} width={334} height={370} className="dark3" />
      {range(4).map((i) => <rect key={i} x={28} y={60 + i * 24} width={334} height={20} rx={3} className="fridge3" />)}
      <rect x={-20} y={430} width={430} height={230} className="pave3" />
    </Art>
    <Art layer="mid">
      <rect x={48} y={200} width={130} height={12} className="counter3" />
      {range(4).map((i) => <rect key={i} x={56 + i * 30} y={168} width={22} height={32} rx={4} className={i % 2 ? "kettle3" : "kettle-b"} />)}
      {/* A bike hung on the wall. */}
      <circle cx={246} cy={196} r={32} className="bike-w" />
      <circle cx={340} cy={196} r={32} className="bike-w" />
      <path d="M246 196l30-44h46l18 44M276 152l20 44h-50M296 196l26-44M264 146h24M322 152l-4-18h18" className="bike3" />
      <path d="M200 -10v100" className="pole3" />
      <circle cx={200} cy={100} r={12} className="bulb3" />
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const Exam = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="clinic3" />
      <rect x={250} y={80} width={100} height={130} rx={4} className="paper3" />
      {range(5).map((i) => <path key={i} d={`M264 ${104 + i * 22}h72`} className="seam-b" />)}
      <rect x={-20} y={430} width={430} height={230} className="floor-c" />
    </Art>
    <Art layer="mid">
      <path d="M-20 56h230" className="pole3" />
      {range(6).map((i) => <path key={i} d={`M${-16 + i * 36} 60q18 8 36 0v370q-18 12-36 0z`} className={i % 2 ? "curtain-a" : "curtain-b"} />)}
      <rect x={214} y={330} width={190} height={34} rx={12} className="duvet3" />
      <rect x={220} y={318} width={180} height={16} rx={6} className="linen3" />
      <path d="M240 364v70M380 364v70" className="pole3" />
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const DayField = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={420} className="sky" />
      <path d="M-20 250q60-44 130-14t130-28 170 16v70H-20z" className="hill3" />
      <rect x={-20} y={286} width={430} height={380} className="grass3" />
      {range(5).map((i) => <rect key={i} x={-20} y={304 + i * i * 9 + i * 26} width={430} height={4} className="yard3" />)}
    </Art>
    <Art layer="mid">
      {/* Bleachers and one goalpost. */}
      {range(4).map((i) => <path key={i} d={`M-20 ${230 + i * 20}h150`} className="bench3" />)}
      <path d="M300 300V190M258 190h84M258 190V96M342 190V96" className="post3" />
      <circle cx={70} cy={84} r={26} className="sun3" />
    </Art>
  </>
);
const Corridor = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="h-wall" />
      <path d="M-20 -20L140 110v240L-20 620zM410 -20L250 110v240l160 270z" className="wall-b" />
      <rect x={140} y={110} width={110} height={240} className="h-stripe" />
      {[[10, 40, 60], [92, 90, 30], [268, 90, 30], [320, 40, 60]].map(([x, y, w]) => <g key={x}><rect x={x} y={y} width={w} height={420 - y! * 1.2} className="wood-d" /><circle cx={x! + w! - 8} cy={y! + 180} r={4} className="knob3" /></g>)}
      <path d="M-20 620l160-270h110l160 270z" className="carpet3" />
    </Art>
    <Art layer="mid">
      {[60, 195, 330].map((x) => <g key={x}><circle cx={x} cy={x === 195 ? 92 : 30} r={x === 195 ? 9 : 15} className="bulb3" /></g>)}
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);
const Lobby = () => (
  <>
    <Art layer="far">
      <rect x={-20} y={-20} width={430} height={680} className="clinic3" />
      <rect x={24} y={70} width={342} height={180} rx={6} className="wood-d" />
      <rect x={34} y={80} width={322} height={160} className="mirror3" />
      <path d="M34 160h322" className="frame-w" />
      {range(10).map((i) => <path key={i} d={`M${52 + i * 31} ${i % 2 ? 130 : 210}h16l-4 18h-8zM${56 + i * 31} ${i % 2 ? 148 : 228}h8v10h-8z`} className="cup-gold" />)}
      <rect x={-20} y={430} width={430} height={230} className="floor-c" />
    </Art>
    <Art layer="mid">
      <rect x={176} y={312} width={240} height={130} rx={10} className="cup3" />
      <rect x={168} y={302} width={256} height={18} rx={5} className="counter3" />
      <rect x={300} y={262} width={56} height={40} rx={4} className="chalk3" />
      <ellipse cx={195} cy={560} rx={250} ry={70} className="floor-shade" />
    </Art>
  </>
);

const DRAW = { hotel: Hotel, corridor: Corridor, kitchen: Kitchen, car: Car, plane: Plane, booth: Booth, film: Film, laundry: Laundry, lobby: Lobby, lous: Lous, barber: Barber, street: Street, cage: Cage, porch: Porch, roof: Roof, garage: Garage, exam: Exam, dayfield: DayField };
export function Set3Art({ set }: { set: Where }) {
  const Draw = DRAW[set.key];
  return <Draw />;
}
