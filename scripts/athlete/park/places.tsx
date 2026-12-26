// The Park's places as flat paint, for the drawings: any size, one look each. (The real ones are the courts chat's.)
import type { ReactNode } from "react";
export type PlaceKey = "cage" | "park" | "gym" | "arena" | "stage";
export const PLACES: { k: PlaceKey; name: string; who: string; how: string; c: string; on: string; dark: string }[] = [
  { k: "cage", name: "The Cage", who: "Your squad against the computer", how: "3 on 3. Beat a team and a tougher one shows up.", c: "#ff8a3c", on: "#1c0f06", dark: "#0d0b1c" },
  { k: "park", name: "The Shore", who: "Your squad against other people", how: "3 on 3. Winner stays on the court.", c: "#ffd23f", on: "#1d1703", dark: "#083043" },
  { k: "gym", name: "The Old Gym", who: "Pickup with anybody", how: "5 on 5. Walk in alone and get put on a team.", c: "#e8583d", on: "#220802", dark: "#1f100a" },
  { k: "arena", name: "Your Team", who: "Your club against other clubs", how: "Your name, your jersey, your record.", c: "#43d6a0", on: "#04190f", dark: "#04130f" },
  { k: "stage", name: "The Stage", who: "A new rule every week", how: "3 on 3. This week: dunks count for 3.", c: "#d65cff", on: "#1b0424", dark: "#12041f" },
];
export const placeOf = (k: PlaceKey) => PLACES.find((p) => p.k === k)!;
const rnd = (i: number, s = 1) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };
const poly = (...p: [number, number][]) => p.map((v) => v.join(",")).join(" ");
let uid = 0;
export function Scene({ k, w, h, floor = 0.66, soft = true, bare = false }: { k: PlaceKey; w: number; h: number; /** Where the ground starts. */ floor?: number; soft?: boolean; /** No hoop: words go there. */ bare?: boolean }) {
  const id = `s${uid++}`, y = h * floor, wide = w > h, u = Math.min(w, h) / 390, cx = w / 2;
  const grad = (n: string, stops: [number, string, number?][], way = "v") => <linearGradient id={`${id}${n}`} x1="0" y1="0" x2={way === "v" ? 0 : 1} y2={way === "v" ? 1 : 0}>{stops.map(([o, c, a], i) => <stop key={i} offset={o} stopColor={c} stopOpacity={a ?? 1} />)}</linearGradient>;
  const url = (n: string) => `url(#${id}${n})`;
  // The court: a key and its circle running away from us.
  const vx = (x: number, d: number) => cx + x * (0.32 + 1.6 * d) * w * (wide ? 0.42 : 0.72), vy = (d: number) => y + (h - y) * d;
  const court = (paint: string, line: string, o = 1) => (
    <g opacity={o}>
      <polygon points={poly([vx(-0.36, 0.06), vy(0.06)], [vx(0.36, 0.06), vy(0.06)], [vx(0.36, 0.62), vy(0.62)], [vx(-0.36, 0.62), vy(0.62)])} fill={paint} />
      <polygon points={poly([vx(-0.36, 0.06), vy(0.06)], [vx(0.36, 0.06), vy(0.06)], [vx(0.36, 0.62), vy(0.62)], [vx(-0.36, 0.62), vy(0.62)])} fill="none" stroke={line} strokeWidth={4 * u} />
      <ellipse cx={cx} cy={vy(0.62)} rx={vx(0.36, 0.62) - cx} ry={(h - y) * 0.17} fill="none" stroke={line} strokeWidth={4 * u} />
      <path d={`M ${vx(-0.95, 0.03)} ${vy(0.03)} Q ${vx(-1.1, 0.9)} ${vy(1.1)} ${cx} ${vy(1.12)} Q ${vx(1.1, 0.9)} ${vy(1.1)} ${vx(0.95, 0.03)} ${vy(0.03)}`} fill="none" stroke={line} strokeWidth={5 * u} />
    </g>
  );
  const hoop = (x: number, s: number, board: string, post: string, net = "#fff") => !bare && (
    <g transform={`translate(${x} ${y + 6 * u}) scale(${s * u})`}>
      <rect x="-5" y="-190" width="10" height="196" fill={post} /><path d="M0 -176 L0 -196 L-24 -206" stroke={post} strokeWidth="9" fill="none" />
      <rect x="-62" y="-262" width="86" height="60" rx="4" fill={board} stroke="#fff" strokeWidth="4" /><rect x="-34" y="-236" width="30" height="24" fill="none" stroke="#ff5a2c" strokeWidth="4" />
      <ellipse cx="-19" cy="-202" rx="19" ry="5" fill="none" stroke="#ff5a2c" strokeWidth="5" /><path d="M-37 -200 L-30 -172 M-28 -198 L-24 -170 M-19 -197 L-19 -170 M-10 -198 L-14 -170 M-1 -200 L-8 -172 M-35 -190 L-5 -184 M-33 -180 L-7 -176" stroke={net} strokeWidth="2" />
    </g>
  );
  const crowd = (rows: number, y0: number, step: number, a: string, b: string, lit = 0.12) => Array.from({ length: rows }, (_, r) => { const n = Math.round(w / ((15 - r) * u)); return Array.from({ length: n }, (_, i) => { const x = ((i + rnd(i, r) * 0.7) / n) * w, yy = y0 - r * step + rnd(i, r + 9) * 4 * u, c = rnd(i, r + 3) < lit ? a : b, s = (7.2 - r * 0.45) * u; return <g key={`${r}-${i}`} fill={c} opacity={0.95 - r * 0.09}><circle cx={x} cy={yy - s * 1.6} r={s * 0.72} /><rect x={x - s} y={yy - s * 0.9} width={s * 2} height={s * 3} rx={s * 0.8} /></g>; }); });
  let art: ReactNode, defs: ReactNode;
  if (k === "cage") {
    defs = <>{grad("sky", [[0, "#0c0a24"], [0.45, "#2b1a57"], [0.8, "#8a2f6e"], [1, "#ff7a4a"]])}{grad("gr", [[0, "#3a2a55"], [0.35, "#241c3d"], [1, "#0f0c1e"]])}{grad("beam", [[0, "#ffd9a0", 0.42], [1, "#ffb060", 0]])}
      <pattern id={`${id}fence`} width={18 * u} height={18 * u} patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d={`M0 0 H${18 * u} M0 0 V${18 * u}`} stroke="#b7a6d8" strokeOpacity="0.42" strokeWidth={1.7 * u} /></pattern></>;
    art = <>
      <rect width={w} height={y + 2} fill={url("sky")} />
      {[0, 1].map((l) => Array.from({ length: Math.ceil(w / (46 * u)) + 1 }, (_, i) => { const bw = (38 + rnd(i, l + 1) * 34) * u, bh = (l ? 70 + rnd(i, 4) * 130 : 150 + rnd(i, 7) * 190) * u * (wide ? 0.62 : 1), x = i * 46 * u - 20 * u + l * 14 * u; return <g key={`${l}${i}`}><rect x={x} y={y - bh} width={bw} height={bh} fill={l ? "#150f2c" : "#3a2362"} />{Array.from({ length: Math.floor(bh / (17 * u)) * 3 }, (_, j) => rnd(j + i * 40, l + 5) > 0.63 && <rect key={j} x={x + (6 + (j % 3) * (bw / u - 14) / 2.6) * u} y={y - bh + (9 + Math.floor(j / 3) * 17) * u} width={6 * u} height={8 * u} fill={rnd(j, i) > 0.4 ? "#ffc56b" : "#7fd6ff"} opacity={l ? 0.9 : 0.5} />)}</g>; }))}
      <rect y={y - 200 * u * (wide ? 0.72 : 1)} width={w} height={200 * u * (wide ? 0.72 : 1)} fill={url("fence")} />
      {Array.from({ length: Math.ceil(w / (130 * u)) + 1 }, (_, i) => <rect key={i} x={i * 130 * u - 8 * u} y={y - 206 * u * (wide ? 0.72 : 1)} width={7 * u} height={208 * u * (wide ? 0.72 : 1)} fill="#8a78b4" />)}<rect y={y - 206 * u * (wide ? 0.72 : 1)} width={w} height={6 * u} fill="#8a78b4" />
      <rect y={y} width={w} height={h - y} fill={url("gr")} />{court("#ff8a3c", "#ffe1bd", 0.62)}
      {hoop(w * (wide ? 0.84 : 0.9), wide ? 0.95 : 1.05, "#efe6ff", "#5e4e86", "#ffd9a0")}
      {!bare && [wide ? 0.03 : 0.08, wide ? 0.56 : 0.7].map((x, i) => { const px = w * x, top = y - (wide ? 205 : 268) * u; return <g key={i}><rect x={px - 4 * u} y={top} width={8 * u} height={y - top} fill="#0d0a1f" /><rect x={px - 26 * u} y={top - 8 * u} width={52 * u} height={13 * u} rx={5 * u} fill="#fff2d6" /><polygon points={poly([px - 24 * u, top + 4 * u], [px + 24 * u, top + 4 * u], [px + 190 * u, h], [px - 190 * u, h])} fill={url("beam")} /></g>; })}
    </>;
  } else if (k === "park") {
    defs = <>{grad("sky", [[0, "#1f8fe0"], [0.6, "#7fd3f7"], [1, "#fdf0c4"]])}{grad("sea", [[0, "#5fd8e6"], [1, "#1797bd"]])}{grad("gr", [[0, "#3f9fbf"], [1, "#1f6f93"]])}</>;
    const tree = (x: number, s: number, i: number) => <g key={i} transform={`translate(${x} ${y - 2}) scale(${s * u})`}><rect x="-7" y="-70" width="14" height="72" fill="#7a4d2d" /><circle cx="-24" cy="-92" r="38" fill="#2f9d5b" /><circle cx="24" cy="-98" r="42" fill="#36ad63" /><circle cx="0" cy="-132" r="40" fill="#4cc474" /><circle cx="12" cy="-142" r="20" fill="#7de08f" /></g>;
    art = <>
      <rect width={w} height={y} fill={url("sky")} /><circle cx={w * 0.76} cy={y - (wide ? 190 : 330) * u} r={46 * u} fill="#fff6cf" /><circle cx={w * 0.76} cy={y - (wide ? 190 : 330) * u} r={84 * u} fill="#fff6cf" opacity="0.28" />
      {[[0.18, 380, 1], [0.6, 440, 0.8], [0.95, 300, 0.7]].map(([x, up, s], i) => <g key={i} fill="#fff" opacity="0.85" transform={`translate(${w * x!} ${y - up! * u * (wide ? 0.55 : 1)}) scale(${s! * u})`}><circle r="20" /><circle cx="26" cy="-8" r="27" /><circle cx="56" r="19" /><rect x="-18" y="2" width="92" height="18" rx="9" /></g>)}
      <path d={`M0 ${y - 74 * u} Q ${w * 0.2} ${y - 122 * u} ${w * 0.42} ${y - 76 * u} T ${w} ${y - 96 * u} V ${y} H 0 Z`} fill="#6fb8c9" /><rect y={y - 76 * u} width={w} height={78 * u} fill={url("sea")} />
      {Array.from({ length: 22 }, (_, i) => <rect key={i} x={rnd(i) * w} y={y - (12 + rnd(i, 2) * 56) * u} width={(14 + rnd(i, 3) * 34) * u} height={2.6 * u} rx={1.3 * u} fill="#fff" opacity="0.6" />)}
      {tree(w * 0.05, 1.35, 1)}{tree(w * (wide ? 0.95 : 1.0), 1.55, 2)}{wide && tree(w * 0.2, 0.95, 3)}
      {crowd(1, y - 6 * u, 0, "#f25f4c", "#24536b", 0.42)}
      <rect y={y - 32 * u} width={w} height={5 * u} fill="#f4f1e6" />{Array.from({ length: Math.ceil(w / (52 * u)) + 1 }, (_, i) => <rect key={i} x={i * 52 * u} y={y - 32 * u} width={5 * u} height={34 * u} fill="#f4f1e6" />)}
      <rect y={y} width={w} height={h - y} fill={url("gr")} />{court("#f2674a", "#fff7e0", 0.95)}
      {hoop(w * (wide ? 0.84 : 0.88), wide ? 1 : 1.1, "#ffffff", "#24536b")}
    </>;
  } else if (k === "gym") {
    defs = <>{grad("wall", [[0, "#5c2a1c"], [1, "#a4512f"]])}{grad("gr", [[0, "#e0a25a"], [1, "#8f5426"]])}{grad("ray", [[0, "#fff0c8", 0.6], [1, "#ffdf9c", 0]])}<pattern id={`${id}br`} width={34 * u} height={22 * u} patternUnits="userSpaceOnUse"><path d={`M0 0 H${34 * u} M0 ${11 * u} H${34 * u} M0 0 V${11 * u} M${17 * u} ${11 * u} V${22 * u}`} stroke="#3c170d" strokeOpacity="0.5" strokeWidth={1.6 * u} /></pattern></>;
    const top = y - (wide ? 262 : 420) * u, n = wide ? 5 : 3;
    art = <>
      <rect width={w} height={y} fill={url("wall")} /><rect width={w} height={y} fill={url("br")} />
      {Array.from({ length: n }, (_, i) => { const x = ((i + 0.5) / n) * w; return <g key={i}><path d={`M${x - 38 * u} ${top + 96 * u} V${top + 30 * u} Q${x} ${top - 22 * u} ${x + 38 * u} ${top + 30 * u} V${top + 96 * u} Z`} fill="#fff2cf" stroke="#3c170d" strokeWidth={6 * u} /><path d={`M${x} ${top} V${top + 96 * u} M${x - 38 * u} ${top + 52 * u} H${x + 38 * u}`} stroke="#3c170d" strokeWidth={4 * u} /></g>; })}
      {["#e8583d", "#f2c14e", "#2f6d8c", "#e8583d", "#f2c14e", "#2f6d8c"].slice(0, wide ? 6 : 4).map((c, i, a) => { const x = ((i + 0.5) / a.length) * w, t = top + 122 * u; return <g key={i}><path d={`M${x - 21 * u} ${t} h${42 * u} v${70 * u} l${-21 * u} ${-15 * u} l${-21 * u} ${15 * u} z`} fill={c} /><circle cx={x} cy={t + 26 * u} r={10 * u} fill="none" stroke="#fff2cf" strokeWidth={3 * u} /></g>; })}
      <rect y={y - 60 * u} width={w} height={60 * u} fill="#4a2013" />{crowd(3, y - 18 * u, 15 * u, "#f2c14e", "#7b3a26", 0.3)}
      <rect y={y} width={w} height={h - y} fill={url("gr")} />{Array.from({ length: 13 }, (_, i) => <path key={i} d={`M${cx + (i - 6) * 26 * u} ${y} L${cx + (i - 6) * 120 * u} ${h}`} stroke="#6b3a18" strokeOpacity="0.35" strokeWidth={2 * u} />)}{court("#e8583d", "#fff2cf", 0.85)}
      {hoop(w * (wide ? 0.84 : 0.88), wide ? 1 : 1.1, "#ffffff", "#3c170d")}
      {Array.from({ length: n }, (_, i) => { const x = ((i + 0.5) / n) * w; return <polygon key={i} points={poly([x - 34 * u, top + 20 * u], [x + 34 * u, top + 60 * u], [x - 60 * u, h], [x - 230 * u, h])} fill={url("ray")} />; })}
    </>;
  } else if (k === "arena") {
    defs = <>{grad("bg", [[0, "#02110d"], [0.7, "#0b3a2d"], [1, "#146b50"]])}{grad("gr", [[0, "#3fae86"], [0.2, "#1b5f49"], [1, "#062019"]])}{grad("ray", [[0, "#d6ffee", 0.6], [1, "#43d6a0", 0]])}</>;
    const top = y - (wide ? 262 : 450) * u;
    art = <>
      <rect width={w} height={y} fill={url("bg")} />{crowd(wide ? 9 : 14, y - 34 * u, 17 * u, "#43d6a0", "#0d4a39", 0.2)}
      <rect x={cx - 104 * u} y={top} width={208 * u} height={92 * u} rx={10 * u} fill="#03110d" stroke="#43d6a0" strokeWidth={4 * u} /><text x={cx} y={top + 60 * u} textAnchor="middle" fontFamily="Bebas Neue" fontSize={48 * u} fill="#d6ffee">NIGHT OWLS</text>
      <rect y={y - 26 * u} width={w} height={26 * u} fill="#43d6a0" />{Array.from({ length: Math.ceil(w / (130 * u)) }, (_, i) => <text key={i} x={(i + 0.5) * 130 * u} y={y - 6 * u} textAnchor="middle" fontFamily="Bebas Neue" fontSize={21 * u} fill="#04190f">NIGHT OWLS</text>)}
      <rect y={y} width={w} height={h - y} fill={url("gr")} />{court("#43d6a0", "#d6ffee", 0.6)}
      {[-0.05, 0.28, 0.72, 1.05].map((x, i) => <polygon key={i} points={poly([w * x - 12 * u, 0], [w * x + 12 * u, 0], [cx + (i - 1.5) * 70 * u + 80 * u, h], [cx + (i - 1.5) * 70 * u - 80 * u, h])} fill={url("ray")} opacity="0.55" />)}
    </>;
  } else {
    defs = <>{grad("bg", [[0, "#0c0218"], [1, "#4a0f6d"]])}{grad("gr", [[0, "#b13be0"], [0.18, "#4d1470"], [1, "#12041f"]])}{grad("ray", [[0, "#ffffff", 0.65], [1, "#d65cff", 0]])}{grad("ray2", [[0, "#ffffff", 0.6], [1, "#3cc8ff", 0]])}</>;
    const sy = y - (wide ? 130 : 210) * u, R = (wide ? 118 : 160) * u;
    art = <>
      <rect width={w} height={y} fill={url("bg")} />
      {Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2, b = a + Math.PI / 24; return <polygon key={i} points={poly([cx, sy], [cx + Math.cos(a) * w, sy + Math.sin(a) * w], [cx + Math.cos(b) * w, sy + Math.sin(b) * w])} fill={i % 2 ? "#d65cff" : "#3cc8ff"} opacity="0.17" />; })}
      <circle cx={cx} cy={sy} r={R} fill="#1b0430" stroke="#d65cff" strokeWidth={10 * u} /><circle cx={cx} cy={sy} r={R - 18 * u} fill="none" stroke="#3cc8ff" strokeWidth={4 * u} />
      {crowd(2, y - 8 * u, 15 * u, "#d65cff", "#2a0a42", 0.2)}
      <rect y={y} width={w} height={h - y} fill={url("gr")} />{court("#d65cff", "#ffffff", 0.6)}
      <rect width={w} height={16 * u} y={wide ? 12 * u : 74 * u} fill="#07010f" />{Array.from({ length: wide ? 8 : 5 }, (_, i, ) => { const n = wide ? 8 : 5, x = ((i + 0.5) / n) * w, t = (wide ? 26 : 88) * u; return <g key={i}><circle cx={x} cy={t} r={9 * u} fill="#fff" /><polygon points={poly([x - 8 * u, t], [x + 8 * u, t], [cx + (i - n / 2 + 0.5) * -56 * u + 62 * u, h], [cx + (i - n / 2 + 0.5) * -56 * u - 62 * u, h])} fill={url(i % 2 ? "ray" : "ray2")} opacity="0.5" /></g>; })}
    </>;
  }
  const p = placeOf(k);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", inset: 0, display: "block" }} aria-hidden>
      <defs>{defs}<linearGradient id={`${id}lo`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.dark} stopOpacity="0" /><stop offset="0.55" stopColor={p.dark} stopOpacity="0.88" /><stop offset="1" stopColor={p.dark} /></linearGradient><linearGradient id={`${id}hi`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={p.dark} stopOpacity="0.86" /><stop offset="1" stopColor={p.dark} stopOpacity="0" /></linearGradient></defs>
      {art}
      {soft && <><rect width={w} height={h * (wide ? 0.34 : 0.26)} fill={`url(#${id}hi)`} /><rect y={h * (wide ? 0.66 : 0.72)} width={w} height={h * (wide ? 0.34 : 0.28)} fill={`url(#${id}lo)`} /></>}
    </svg>
  );
}
