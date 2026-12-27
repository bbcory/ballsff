/** Career, the new story — somebody without a player model: drawn in flat shapes with one light on him, like the places (arcade-place.tsx). */
import { makeRng } from "@/lib/games/rng";
import type { Someone } from "./people";

/** First names the story gives to women (story/engine.ts). Anybody it doesn't know keeps short hair. */
const HERS = /^(Dana|Renee|Carla|Denise|Monica|Tamika|Elena|Janelle|Patrice|Nadia|Bianca|Gwen|Yolanda|Sofia|Mom)\b/;
const HAIR = ["#1b1513", "#2b1d15", "#4a2f1c", "#6b4a2b", "#8d8a86"];
/** `mood` moves the brows and the mouth, nothing else. */
export function Extra({ w, c, mood }: { w: Someone; c: string; mood?: string | undefined }) {
  const r = makeRng(w.seed), kind = w.flat ?? "man", kid = kind === "kid";
  const old = ["mom", "dad", "coach"].includes(kind);
  const hair = kid ? HAIR[r.int(2)]! : HAIR[old && r.next() < 0.45 ? 4 : r.int(4)]!;
  const long = kind === "mom" || HERS.test(w.name);
  const cut = r.int(3), glasses = kind === "writer" || (kind === "man" && r.next() < 0.5), beard = !kid && !long && r.next() < 0.5;
  const coat = kind === "coach" || kid ? c : kind === "mom" ? "oklch(.56 .09 30)" : kind === "dad" ? "oklch(.45 .06 235)" : kind === "writer" ? "oklch(.5 .05 80)" : kind === "light" ? "oklch(.36 .03 280)" : "oklch(.42 .03 250)";
  const [brow, mouth] = mood === "hurt" ? [-3, "M136 171q14 -7 28 0"] : mood === "tense" ? [4, "M136 169h28"] : mood === "easy" || mood === "proud" ? [-2, "M134 165q16 13 32 0"] : [0, "M137 168q13 4 26 0"];
  return (
    <svg viewBox="-30 -10 360 570" className="ct-extra" data-kid={kid ? "1" : undefined} aria-hidden style={{ "--sk": w.skin, "--hr": hair, "--ct": coat } as React.CSSProperties}>
      {long && <path className="hr" d={cut ? "M88 118C84 60 118 34 150 34s66 26 62 84c4 40 6 78 14 104-20 14-132 14-152 0 8-26 10-64 14-104Z" : "M90 118C88 62 118 36 150 36s62 26 60 82c0 26 2 48 4 62H86c2-14 4-36 4-62Z"} />}
      {/* Shoulders, and the side the light doesn't reach. */}
      <path className="co" d={kid ? "M70 570C68 300 86 246 128 232h44c42 14 60 68 58 338Z" : "M22 570C22 300 52 250 122 230h56c70 20 100 70 100 340Z"} />
      <path className="dk" d={kid ? "M150 232h22c42 14 60 68 58 338h-62Z" : "M150 230h28c70 20 100 70 100 340H178Z"} />
      <path className="sk" d="M124 178h52v52c0 18-52 18-52 0Z" />
      <path className="sh" d="M124 200c18 16 34 16 52 0v18c-14 12-38 12-52 0Z" />
      {kind === "coach" && <path className="li" d="M118 234 150 300 182 234M150 300v270" />}
      {kind === "coach" && <circle className="wh" cx="150" cy="318" r="9" />}
      {(kind === "dad" || kind === "man" || kind === "light") && <path className="cr" d="m118 230 32 34 32-34 12 22-34 34-10-14-10 14-34-34Z" />}
      {kind === "mom" && <path className="cr" d="M112 234c10 40 66 40 76 0l14 6c-14 58-90 58-104 0Z" />}
      {kind === "writer" && <path className="li" d="M116 236 132 570M184 236 168 570" />}
      {kid && <path className="li" d="M112 240c8 34 68 34 76 0" />}
      <ellipse className="sk" cx="97" cy="126" rx="10" ry="16" />
      <ellipse className="sk" cx="203" cy="126" rx="10" ry="16" />
      <path className="sk" d={kid ? "M100 112c0-40 20-60 50-60s50 20 50 60c0 48-18 80-50 80s-50-32-50-80Z" : "M100 108c0-40 20-60 50-60s50 20 50 60c0 30-4 50-14 68-8 14-22 24-36 24s-28-10-36-24c-10-18-14-38-14-68Z"} />
      <path className="sh" d={kid ? "M166 54c22 8 34 28 34 58 0 48-18 80-50 80 22-20 30-64 16-138Z" : "M166 50c22 8 34 28 34 58 0 30-4 50-14 68-8 14-22 24-36 24 24-30 34-80 16-150Z"} />
      {beard && <path className="hr" d="M100 128c4 34 10 82 50 82s46-48 50-82c-8 14-12 26-20 28-20-6-40-6-60 0-8-2-12-14-20-28Z" />}
      <path className="hr" d={long ? "M96 112C96 66 118 40 150 40s54 26 54 72c-16-8-34-24-42-40-14 20-38 34-66 40Z" : cut === 0 ? "M96 110c-4-46 22-70 54-70s58 24 54 70c-6-16-10-26-16-32-22 6-54 6-76 0-6 6-10 16-16 32Z" : cut === 1 ? "M96 112c-6-52 24-76 58-74 32 0 54 26 50 74-6-22-12-32-20-36-30 8-56 2-70-6-8 10-14 22-18 42Z" : "M98 104c0-40 22-60 52-60s52 20 52 60c-4-10-8-18-12-22-24-8-56-8-80 0-4 4-8 12-12 22Z"} />
      <g className="ey">
        <ellipse cx="130" cy="126" rx="5.4" ry="6.4" />
        <ellipse cx="170" cy="126" rx="5.4" ry="6.4" />
        <path className="ln" d={`M119 ${111 + brow}q11 ${-5 - brow} 22 0M159 111q11 ${-5 - brow} 22 ${brow}`} />
        <path className="ln thin" d="M150 130q-6 16 2 19" />
        <path className="ln" d={mouth} />
      </g>
      {glasses && <path className="gl" d="M114 118h30v18h-30ZM156 118h30v18h-30ZM144 124h12" />}
      {kind === "light" && <path className="gl" d="M252 570V150" />}
      {kind === "light" && <rect className="wh" x="226" y="104" width="52" height="46" rx="8" />}
    </svg>
  );
}
