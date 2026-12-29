/**
 * Career — the arcade look's places (docs/arcade-style.md): bold flat scenes in his team's colors with one strong light,
 * for him to stand in front of. Drawn as shapes, so nothing is downloaded. The colors are worked out in styles.css
 * (.cr-ap) from --tc and --tc2; only made when the arcade look is on.
 */
import { BRAND_MARK } from "@/lib/brand";
import { useId, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { arcadeOn } from "@/lib/rebuild/arcade";

const never = () => () => undefined;
const off = () => false;
/** Whether the arcade look is on, safe on a page the server drew first. `undefined` when off, so it can be an attribute. */
export function useArcade(): "1" | undefined {
  return useSyncExternalStore(never, arcadeOn, off) ? "1" : undefined;
}

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1, 7), 16);
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
};
/** A team whose first color is nearly black or white stands in its second. */
const pair = (c: string, c2: string) =>
  (lum(c) < 0.12 || lum(c) > 0.86) && lum(c2) > 0.12 && lum(c2) < 0.86 ? [c2, c] : [c, c2];

const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const wedge = (cx: number, cy: number, a: number, w: number, r = 900) => {
  const p = (t: number) =>
    `${(cx + Math.cos(t) * r).toFixed(1)} ${(cy + Math.sin(t) * r).toFixed(1)}`;
  return `M${cx} ${cy}L${p(a)}L${p(a + w)}Z`;
};
const Rays = ({ x = 195, y = 300, n = 16 }: { x?: number; y?: number; n?: number }) => (
  <path
    className="ray"
    d={range(n)
      .map((i) => wedge(x, y, (i / n) * Math.PI * 2, Math.PI / n))
      .join("")}
  />
);
const starPath = (x: number, y: number, r: number) =>
  `M${range(10)
    .map(
      (i) =>
        `${(x + Math.cos(-Math.PI / 2 + (i * Math.PI) / 5) * (i % 2 ? r * 0.46 : r)).toFixed(1)} ${(y + Math.sin(-Math.PI / 2 + (i * Math.PI) / 5) * (i % 2 ? r * 0.46 : r)).toFixed(1)}`,
    )
    .join("L")}Z`;
/** Rows of round heads, darker the further up. */
const Crowd = ({ y, rows, step = 19 }: { y: number; rows: number; step?: number }) => (
  <>
    {range(rows).map((r) => (
      <g key={r} opacity={0.95 - r * 0.14}>
        {range(24).map((i) => {
          const x = i * step - 12 + (r % 2) * (step / 2);
          const k = (i * 7 + r * 5) % 9;
          return (
            <g key={i} className={k < 4 ? "b" : k < 6 ? "c" : k === 6 ? "t dim" : "n3"}>
              <rect x={x - 7} y={y - r * 21 + 4} width={14} height={18} rx={6} />
              <circle cx={x} cy={y - r * 21} r={5.6} className={k % 2 ? "skin1" : "skin2"} />
            </g>
          );
        })}
      </g>
    ))}
  </>
);
/** A floor of planks running away to one point, with the light lying on it. */
const Boards = ({ y, wood = true, id }: { y: number; wood?: boolean; id: string }) => (
  <>
    <rect y={y} width={390} height={640 - y} className={wood ? "wood" : "d"} />
    {range(23).map((i) => (
      <path
        key={i}
        d={`M195 ${y - 150}m${(i - 11) * 17} 150L${195 + (i - 11) * 62} 640L${195 + (i - 11) * 62 + 30} 640L${195 + (i - 11) * 17 + 8} ${y}Z`}
        className={wood ? (i % 2 ? "wood2" : "wood3") : "c"}
        opacity={wood ? 1 : i % 2 ? 0.5 : 0}
      />
    ))}
    <ellipse cx={195} cy={y + 125} rx={215} ry={95} fill={`url(#${id}pool)`} />
    <rect y={y} width={390} height={9} className="edge" />
  </>
);
const Beam = ({
  x,
  to,
  w = 90,
  id,
  y = -20,
  h = 560,
}: {
  x: number;
  to: number;
  w?: number;
  id: string;
  y?: number;
  h?: number;
}) => (
  <path
    d={`M${x - 7} ${y}L${x + 7} ${y}L${to + w} ${h}L${to - w} ${h}Z`}
    fill={`url(#${id}beam)`}
  />
);
const Lamps = ({
  x,
  y,
  flip = false,
  id,
}: {
  x: number;
  y: number;
  flip?: boolean;
  id: string;
}) => (
  <g transform={`translate(${x} ${y}) rotate(${flip ? 9 : -9})`}>
    <circle r={105} cx={48} cy={24} fill={`url(#${id}pool)`} />
    <rect width={98} height={50} rx={9} className="n" />
    {range(8).map((i) => (
      <circle
        key={i}
        cx={15 + (i % 4) * 22.6}
        cy={15 + Math.floor(i / 4) * 20}
        r={8}
        className="lamp"
      />
    ))}
  </g>
);

const SCENES: Record<string, (id: string) => ReactNode> = {
  // His own stall: lit from inside, a ring of light where he stands.
  stall: (id) => (
    <>
      <rect width={390} height={640} className="d" />
      <Rays y={270} n={14} />
      <rect width={390} height={640} fill={`url(#${id}dots)`} opacity={0.5} />
      {[-1, 1].map((s) => (
        <g key={s} transform={s < 0 ? undefined : "translate(390 0) scale(-1 1)"}>
          <rect x={-30} y={-10} width={76} height={660} className="n" />
          <rect x={40} y={-10} width={9} height={660} className="a" />
          <rect x={49} y={-10} width={5} height={660} className="lamp" />
          <rect x={54} y={-10} width={60} height={660} fill={`url(#${id}side)`} />
        </g>
      ))}
      <Beam x={195} to={195} w={150} id={id} />
      <ellipse cx={195} cy={575} rx={215} ry={62} className="n" />
      <ellipse cx={195} cy={566} rx={196} ry={54} className="b" />
      <ellipse cx={195} cy={562} rx={186} ry={49} className="lamp" />
      <ellipse cx={195} cy={562} rx={176} ry={45} className="c" />
      <ellipse cx={195} cy={562} rx={176} ry={45} fill={`url(#${id}pool)`} />
    </>
  ),
  rays: (id) => (
    <>
      <rect width={390} height={640} className="c" />
      <Rays y={290} n={18} />
      <circle cx={195} cy={290} r={230} fill={`url(#${id}pool)`} />
      <rect width={390} height={640} fill={`url(#${id}dots)`} opacity={0.6} />
    </>
  ),
  locker: (id) => (
    <>
      <rect width={390} height={640} className="d" />
      <rect width={390} height={62} className="n" />
      <rect y={56} width={390} height={8} className="a" />
      {[-52, 82, 216, 350].map((x, i) => (
        <g key={x} transform={`translate(${x} 88)`}>
          <rect width={122} height={372} rx={13} className="b" />
          <rect x={4} y={4} width={114} height={8} rx={4} className="a" />
          <rect x={11} y={17} width={100} height={344} rx={7} className="n" />
          <rect x={11} y={17} width={100} height={150} fill={`url(#${id}drop)`} />
          <rect x={20} y={21} width={82} height={7} rx={3.5} className="lamp" />
          <rect x={11} y={72} width={100} height={9} className="c" />
          {/* What hangs in each: a jersey, a bag, a towel. */}
          <rect
            x={18}
            y={49 - (i % 2) * 4}
            width={34}
            height={23 + (i % 2) * 4}
            rx={6}
            className="a"
          />
          <circle cx={78} cy={59} r={13} className={i % 2 ? "ball" : "t"} />
          <path
            d="M31 103q13 13 30 0l25 12-6 31-12-5v84H31v-84l-12 5-6-31z"
            transform="translate(4 0)"
            className={i % 2 ? "t" : "a"}
          />
          <path d="M40 160h36v12H40z" transform="translate(-3 -9)" className={i % 2 ? "b" : "t"} />
          <rect x={22} y={318} width={36} height={24} rx={8} className="b" />
          <rect x={62} y={322} width={36} height={20} rx={8} className="t dim" />
        </g>
      ))}
      <Boards y={478} wood={false} id={id} />
      <rect x={-10} y={452} width={410} height={24} rx={8} className="wood2" />
      <rect x={-10} y={452} width={410} height={7} rx={3.5} className="wood3" />
      <Beam x={195} to={195} w={170} id={id} />
    </>
  ),
  gym: (id) => (
    <>
      <rect width={390} height={640} className="d" />
      {range(4).map((i) => (
        <g key={i}>
          <rect x={14 + i * 95} y={26} width={76} height={66} rx={8} className="sky" />
          <path d={`M${50 + i * 95} 26v66M${14 + i * 95} 59h76`} className="bar" />
          <path d={`M${14 + i * 95} 92h76l-70 400h-120z`} fill={`url(#${id}beam)`} opacity={0.55} />
        </g>
      ))}
      <rect y={236} width={390} height={44} className="b" />
      <rect y={231} width={390} height={6} className="t" />
      <rect y={280} width={390} height={6} className="t" />
      <g transform="translate(92 118) scale(.86)">
        <rect x={-11} y={40} width={22} height={90} className="n" />
        <rect x={-98} y={-4} width={196} height={120} rx={12} className="lamp" />
        <rect x={-88} y={6} width={176} height={100} rx={6} className="glass" />
        <path d="M-60 106L10 6h34L-26 106z" className="shine" />
        <rect x={-34} y={42} width={68} height={50} rx={3} className="line" />
        <path
          d="M-31 105q31 17 62 0l-11 52q-20 10-40 0zM-20 109l31 44M20 109l-31 44M-7 113l22 42M7 113l-22 42"
          className="net"
        />
        <ellipse cy={105} rx={33} ry={8} className="rim" />
      </g>
      <Boards y={400} id={id} />
      <path d="M95 409L40 640M295 409L350 640" className="paint" />
    </>
  ),
  training: (id) => (
    <>
      <rect width={390} height={640} className="d" />
      <Rays y={210} n={12} />
      {[118, 208, 298].map((y, r) => (
        <g key={y}>
          <rect x={-6} y={y + 40} width={402} height={13} rx={5} className="n" />
          <rect x={-6} y={y + 40} width={402} height={4} className="a" />
          {range(5).map((i) => {
            const s = 25 + r * 4;
            const x = 26 + i * 84;
            return (
              <g key={i} transform={`translate(${x} ${y + 40 - s})`}>
                <rect x={-24} y={-5} width={48} height={10} rx={5} className="steel" />
                {[-1, 1].map((q) => (
                  <g key={q}>
                    <rect
                      x={q * 22 - 9}
                      y={-s + 2}
                      width={18}
                      height={s * 2 - 4}
                      rx={7}
                      className={(i + r) % 3 ? "b" : "t"}
                    />
                    <rect
                      x={q * 22 - 6}
                      y={-s + 5}
                      width={5}
                      height={s * 1.3}
                      rx={2.5}
                      className="shine"
                    />
                  </g>
                ))}
              </g>
            );
          })}
        </g>
      ))}
      <Beam x={90} to={150} id={id} w={110} />
      <Beam x={300} to={240} id={id} w={110} />
      <Boards y={430} wood={false} id={id} />
    </>
  ),
  field: (id) => (
    <>
      <rect width={390} height={640} className="n" />
      <circle cx={195} cy={250} r={300} fill={`url(#${id}pool)`} opacity={0.4} />
      <path d="M-10 250Q195 170 400 250V400H-10z" className="d" />
      <Crowd y={355} rows={7} />
      <Beam x={58} to={150} id={id} w={130} y={60} h={600} />
      <Beam x={332} to={240} id={id} w={130} y={60} h={600} />
      <Lamps x={10} y={42} id={id} />
      <Lamps x={282} y={26} flip id={id} />
      <path d="M195 372v-74M150 300h90M150 300v-108M240 300v-108" className="post" />
      <rect y={366} width={390} height={26} className="b" />
      <rect y={364} width={390} height={5} className="a" />
      <rect y={390} width={390} height={250} className="grass" />
      {range(12).map((i) => (
        <path
          key={i}
          d={`M${195 + (i * 2 - 12) * 15} 390L${195 + (i * 2 - 12) * 62} 640h62L${195 + (i * 2 - 11) * 15} 390z`}
          className="grass2"
        />
      ))}
      <path d="M0 432h390M0 500h390M0 600h390" className="paint thin" />
      <ellipse cx={195} cy={520} rx={230} ry={95} fill={`url(#${id}pool)`} />
    </>
  ),
  tunnel: (id) => (
    <>
      <rect width={390} height={640} className="n" />
      {range(6).map((i) => {
        const s = 1 - i * 0.135;
        return (
          <path
            key={i}
            d={`M${195 - 215 * s} 640V${250 - 60 * s + 40}Q${195 - 215 * s} ${230 - 230 * s + 20} 195 ${230 - 230 * s + 20}T${195 + 215 * s} ${250 - 60 * s + 40}V640z`}
            className={i % 2 ? "c" : "d"}
          />
        );
      })}
      <path d="M130 420V268Q130 196 195 196T260 268V420z" className="lamp" />
      <circle cx={195} cy={290} r={270} fill={`url(#${id}pool)`} />
      <g opacity={0.9}>
        <Rays y={290} n={20} />
      </g>
      <path d="M130 420L-120 640H510L260 420z" fill={`url(#${id}floor)`} />
      {[-1, 1].map((s) =>
        range(4).map((i) => (
          <rect
            key={`${s}${i}`}
            x={195 + s * (92 + i * 34) - 3}
            y={250 - i * 34}
            width={7}
            height={96 + i * 44}
            rx={3}
            className="a"
            opacity={0.9}
          />
        )),
      )}
    </>
  ),
  office: (id) => (
    <>
      <rect width={390} height={640} className="c" />
      <rect width={390} height={640} fill={`url(#${id}dots)`} opacity={0.5} />
      <rect x={26} y={70} width={222} height={158} rx={12} className="n" />
      <rect x={35} y={79} width={204} height={140} rx={6} className="paper" />
      <path
        d="M62 112l16 16m0-16l-16 16M196 110l16 16m0-16l-16 16"
        className="ink1"
      />
      <path d="M112 168l16 16m0-16l-16 16" className="ink1 by-a-head" />
      <circle cx={96} cy={176} r={10} className="ink2" />
      <circle cx={150} cy={122} r={10} className="ink2" />
      <path d="M96 164q8-42 42-40M160 122q40 6 34 62l-9-10m9 10l9-10" className="ink2" />
      <g transform="translate(276 84)">
        <rect width={96} height={8} y={48} rx={4} className="wood3" />
        <rect width={96} height={8} y={132} rx={4} className="wood3" />
        <path d="M22 8h26v14q0 14-13 14T22 22zM31 35h8v8h7v5H24v-5h7z" className="gold" />
        <rect x={62} y={14} width={11} height={34} rx={2} className="t" />
        <rect x={75} y={8} width={12} height={40} rx={2} className="a" />
        <circle cx={26} cy={114} r={18} className="ball" />
        <rect x={56} y={92} width={34} height={40} rx={4} className="b" />
      </g>
      <path d="M0 640V404H390V640z" className="wood2" />
      <rect y={396} width={390} height={26} rx={6} className="wood3" />
      <rect y={422} width={390} height={12} className="shadow" />
      <path d="M318 396v-54l-46-30" className="steelline" />
      <path d="M246 306l44-26 18 34-44 26z" className="gold" />
      <path d="M254 330l54-18L330 560H40z" fill={`url(#${id}beam)`} opacity={0.9} />
      <rect x={46} y={366} width={92} height={32} rx={4} className="t" />
      <rect x={54} y={358} width={86} height={10} rx={3} className="a" />
    </>
  ),
  home: (id) => (
    <>
      <rect width={390} height={640} className="c" />
      <rect x={34} y={66} width={190} height={176} rx={14} className="t" />
      <rect x={45} y={77} width={168} height={154} rx={6} className="night" />
      <circle cx={168} cy={118} r={20} className="moon" />
      <path d="M45 231v-46h28v-24h34v36h30v-18h40v26h36v26z" className="n" />
      {range(10).map((i) => (
        <rect
          key={i}
          x={54 + ((i * 47) % 150)}
          y={196 + ((i * 19) % 26)}
          width={6}
          height={7}
          className="gold"
        />
      ))}
      <path d="M129 77v154M45 154h168" className="bar" />
      <rect x={262} y={92} width={96} height={72} rx={7} className="wood3" />
      <rect x={270} y={100} width={80} height={56} rx={3} className="b" />
      <path d={starPath(310, 128, 20)} className="t" />
      <circle cx={320} cy={286} r={150} fill={`url(#${id}warm)`} />
      <path d="M322 300v150" className="steelline" />
      <path d="M284 304l18-58h40l18 58z" className="gold" />
      <rect y={440} width={390} height={200} className="wood2" />
      <ellipse cx={180} cy={546} rx={230} ry={62} className="b" />
      <ellipse cx={180} cy={546} rx={198} ry={50} className="c" />
      <path d="M-20 520V372q0-34 34-34h230q34 0 34 34v148z" className="b" />
      <path d="M14 350h230" className="hi" />
      <rect x={-20} y={420} width={300} height={74} rx={18} className="a" />
      <path d="M130 424v66" className="crease" />
      <rect x={252} y={388} width={46} height={120} rx={20} className="b" />
      <rect
        x={34}
        y={366}
        width={66}
        height={62}
        rx={15}
        className="t"
        transform="rotate(-9 66 396)"
      />
    </>
  ),
  bus: (id) => (
    <>
      <rect width={390} height={640} className="c" />
      <rect y={74} width={390} height={8} className="a" />
      {[-60, 80, 220, 360].map((x, i) => (
        <g key={x}>
          <rect x={x} y={104} width={126} height={174} rx={26} className="n" />
          <rect x={x + 8} y={112} width={110} height={158} rx={20} className="night" />
          {range(4).map((k) => (
            <rect
              key={k}
              x={x + 16 + ((k * 31 + i * 17) % 60)}
              y={150 + k * 27}
              width={34 + ((k * 13) % 26)}
              height={6}
              rx={3}
              className={k % 2 ? "gold" : "lamp"}
              opacity={0.85}
            />
          ))}
          <path d={`M${x + 24} 266l44-150h22l-44 150z`} className="shine" />
        </g>
      ))}
      <rect y={28} width={390} height={16} className="lamp" />
      <path d="M0 44h390l60 420H-60z" fill={`url(#${id}beam)`} opacity={0.55} />
      {[-26, 118, 262].map((x) => (
        <g key={x}>
          <rect x={x} y={318} width={130} height={330} rx={34} className="b" />
          <rect x={x + 10} y={328} width={110} height={10} rx={5} className="a" />
          <rect x={x + 22} y={306} width={86} height={52} rx={20} className="t" />
          <path d={`M${x + 38} 372v260M${x + 92} 372v260`} className="crease" />
        </g>
      ))}
    </>
  ),
  campus: (id) => (
    <>
      <rect width={390} height={640} fill={`url(#${id}dusk)`} />
      <Rays y={250} n={16} />
      <circle cx={195} cy={250} r={62} className="moon" />
      <path d="M-10 640V330h70v-60h40v-30h190v30h40v60h70v310z" className="c" />
      <path d="M86 242L195 160l109 82z" className="b" />
      <path d="M86 242h218v14H86z" className="t" />
      <path d={starPath(195, 214, 17)} className="t" />
      {range(6).map((i) => (
        <g key={i}>
          <rect x={98 + i * 36} y={258} width={17} height={150} className="t" />
          <rect x={98 + i * 36} y={258} width={6} height={150} className="hi2" />
        </g>
      ))}
      <rect x={168} y={320} width={54} height={90} rx={27} className="gold" />
      <path d="M70 408h250l26 20H44zM44 430h302l24 22H20z" className="t dim" />
      {[34, 356].map((x) => (
        <g key={x}>
          <path d={`M${x} 470V250`} className="steelline" />
          <path d={`M${x - 26} 262h52v88l-26-18-26 18z`} className="b" />
          <path d={starPath(x, 294, 14)} className="t" />
        </g>
      ))}
      <rect y={452} width={390} height={190} className="grass" />
      <path d="M150 452h90l110 190H40z" className="path" />
      <circle cx={-4} cy={400} r={56} className="tree" />
      <circle cx={394} cy={404} r={60} className="tree" />
    </>
  ),
  stage: (id) => (
    <>
      <rect width={390} height={640} className="d" />
      {range(12).map((i) => (
        <rect key={i} x={i * 34 - 8} width={17} height={470} className="c" opacity={0.75} />
      ))}
      <rect x={40} y={86} width={310} height={196} rx={18} className="lamp" />
      <rect x={48} y={94} width={294} height={180} rx={12} className="b" />
      <g clipPath={`url(#${id}scr)`}>
        <Rays y={184} n={16} />
      </g>
      {/* The league's own mark: one star on a team color reads as a country's flag. */}
      <image href={BRAND_MARK} x={119} y={108} width={152} height={152} />
      <Beam x={16} to={210} id={id} w={86} />
      <Beam x={374} to={180} id={id} w={86} />
      <Beam x={110} to={110} id={id} w={60} />
      <Beam x={280} to={280} id={id} w={60} />
      <path d="M-10 452h410v190H-10z" className="n" />
      <path d="M-10 446h410v12H-10z" className="lamp" />
      <path d="M-10 458h410l40 60H-50z" className="b" />
      <ellipse cx={195} cy={486} rx={190} ry={30} fill={`url(#${id}pool)`} />
      <Crowd y={612} rows={2} step={26} />
    </>
  ),
  press: (id) => (
    <>
      <rect width={390} height={640} className="d" />
      <g transform="skewY(-4)">
        {range(7).map((r) =>
          range(6).map((i) => (
            <g key={`${r}${i}`}>
              <rect
                x={i * 78 - 34 + (r % 2) * 39}
                y={28 + r * 66}
                width={66}
                height={50}
                rx={10}
                className={(i + r) % 2 ? "b" : "c"}
              />
              <path
                d={starPath(i * 78 - 1 + (r % 2) * 39, 54 + r * 66, 14)}
                className={(i + r) % 2 ? "t" : "a"}
              />
            </g>
          )),
        )}
      </g>
      <circle cx={195} cy={250} r={250} fill={`url(#${id}pool)`} opacity={0.7} />
      {[
        [42, 120, 20],
        [350, 96, 26],
        [326, 330, 16],
        [30, 340, 14],
      ].map(([x, y, r]) => (
        <path
          key={x}
          d={`M${x} ${y! - r! * 2}L${x! + r! * 0.3} ${y! - r! * 0.3}L${x! + r! * 2} ${y}L${x! + r! * 0.3} ${y! + r! * 0.3}L${x} ${y! + r! * 2}L${x! - r! * 0.3} ${y! + r! * 0.3}L${x! - r! * 2} ${y}L${x! - r! * 0.3} ${y! - r! * 0.3}Z`}
          className="lamp"
        />
      ))}
    </>
  ),
  call: (id) => (
    <>
      <rect width={390} height={640} className="d" />
      <Rays y={300} n={18} />
      {[270, 214, 160].map((r, i) => (
        <circle key={r} cx={195} cy={300} r={r} className={i % 2 ? "b" : "c"} opacity={0.8} />
      ))}
      <circle cx={195} cy={300} r={112} className="a" />
      <rect width={390} height={640} fill={`url(#${id}dots)`} opacity={0.4} />
    </>
  ),
  show: (id) => (
    <>
      <rect width={390} height={640} className="c" />
      <path d="M0 0h250L110 640H0z" className="b" />
      <path d="M250 0h22L132 640h-22z" className="lamp" />
      <path d="M272 0h30L162 640h-30z" className="t" />
      <rect width={390} height={640} fill={`url(#${id}dots)`} />
      <circle cx={195} cy={300} r={210} fill={`url(#${id}pool)`} />
      <path d="M-10 470h410v170H-10z" className="n" />
      <path d="M-10 464h410v14H-10z" className="a" />
    </>
  ),
  rafters: (id) => (
    <>
      <rect width={390} height={640} className="d" />
      <Rays y={250} n={20} />
      <circle cx={195} cy={250} r={260} fill={`url(#${id}pool)`} opacity={0.8} />
      {[8, 88, 254, 334].map((x, i) => (
        <g key={x} transform={`translate(${x} ${i % 3 ? 24 : 44})`}>
          <path d="M0 0h48v118l-24-17-24 17z" className={i % 2 ? "b" : "t"} />
          <path d={starPath(24, 40, 15)} className={i % 2 ? "t" : "b"} />
          <path d="M10 70h28v6H10z" className={i % 2 ? "t" : "b"} />
        </g>
      ))}
      <rect y={14} width={390} height={12} className="n" />
      <Beam x={40} to={190} id={id} w={100} />
      <Beam x={350} to={200} id={id} w={100} />
    </>
  ),
};

export function ArcadePlace({
  place,
  c,
  c2,
  className = "",
}: {
  place: string;
  c: string;
  c2: string;
  className?: string;
}) {
  const id = useId().replace(/[^a-z0-9]/gi, "");
  const [a, b] = pair(c, c2);
  const draw = SCENES[place] ?? SCENES["rays"]!;
  return (
    <svg
      className={`cr-ap ${className}`}
      viewBox="0 0 390 640"
      preserveAspectRatio={place === "stall" ? "xMidYMax slice" : "xMidYMin slice"}
      aria-hidden
      style={{ "--tc": a, "--tc2": b } as CSSProperties}
    >
      <defs>
        <radialGradient id={`${id}pool`}>
          <stop offset="0" className="s-lit" stopOpacity={0.62} />
          <stop offset=".45" className="s-lit" stopOpacity={0.26} />
          <stop offset="1" className="s-lit" stopOpacity={0} />
        </radialGradient>
        <radialGradient id={`${id}warm`}>
          <stop offset="0" className="s-warm" stopOpacity={0.75} />
          <stop offset="1" className="s-warm" stopOpacity={0} />
        </radialGradient>
        <linearGradient id={`${id}beam`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="s-lit" stopOpacity={0.6} />
          <stop offset="1" className="s-lit" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}drop`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="s-lit" stopOpacity={0.55} />
          <stop offset="1" className="s-lit" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}floor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="s-lit" stopOpacity={0.8} />
          <stop offset="1" className="s-lit" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}side`}>
          <stop offset="0" className="s-lit" stopOpacity={0.5} />
          <stop offset="1" className="s-lit" stopOpacity={0} />
        </linearGradient>
        <linearGradient id={`${id}dusk`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="s-dusk" />
          <stop offset=".6" className="s-warm" />
        </linearGradient>
        <pattern id={`${id}dots`} width={13} height={13} patternUnits="userSpaceOnUse">
          <circle cx={3} cy={3} r={2.1} className="dot" />
        </pattern>
        <clipPath id={`${id}scr`}>
          <rect x={48} y={94} width={294} height={180} rx={12} />
        </clipPath>
      </defs>
      {draw(id)}
    </svg>
  );
}
