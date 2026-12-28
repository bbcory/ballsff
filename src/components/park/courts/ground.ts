/**
 * Park · courts — the ground of a place. One half of the court is painted once on a canvas and laid down twice, end to
 * end, on a sheet far bigger than the paint: past the paint's edge its last color carries on, and each place's own few
 * lines of light say what is out there (a street, sand, a gym's walls). Same floor in feet as the game's (court.ts).
 */
import * as THREE from "three";
import { glassOnly } from "@/components/rebuild/glass";
import { CORNER_Y, CT } from "@/lib/rebuild/nba/play/court";
import { canvas, type Keep } from "./kit";

/** The painted part, in the game's own feet (x 0 to 50 is the floor), and how far it reaches past the baseline. */
export const FX0 = -10;
export const FX1 = 60;
export const FY0 = -11;

/** The shine the game's drawing hands over: the scene seen from under the floor (players and hoops only). */
export interface FloorShine {
  tRefl: { value: THREE.Texture | null };
  uRes: { value: THREE.Vector2 };
  uReflK: { value: number };
}

/** Round 6, material and depth (CITY-GRAPHICS.md): `?court6=0` in the address shows a court without it. */
export const six = () => !(typeof window !== "undefined" && new URLSearchParams(window.location.search).get("court6") === "0");

export interface HalfPaint {
  cv: HTMLCanvasElement;
  c: CanvasRenderingContext2D;
  /** Pixels to a foot. */
  PX: number;
  px: (x: number) => number;
  py: (y: number) => number;
  box: (x0: number, y0: number, x1: number, y1: number) => void;
  /** The path of everything inside the three-point line. */
  inside: () => void;
}
export function halfPaint(PX: number): HalfPaint {
  const [cv, c] = canvas((FX1 - FX0) * PX, (CT.half - FY0) * PX);
  const px = (x: number) => (x - FX0) * PX;
  const py = (y: number) => (y - FY0) * PX;
  return {
    cv,
    c,
    PX,
    px,
    py,
    box: (x0, y0, x1, y1) => c.fillRect(px(x0), py(y0), (x1 - x0) * PX, (y1 - y0) * PX),
    inside: () => {
      const a0 = Math.atan2(CORNER_Y - CT.rimY, CT.corner);
      c.moveTo(px(CT.rimX + CT.corner), py(0));
      c.lineTo(px(CT.rimX + CT.corner), py(CORNER_Y));
      c.arc(px(CT.rimX), py(CT.rimY), CT.arc * PX, a0, Math.PI - a0);
      c.lineTo(px(CT.rimX - CT.corner), py(0));
    },
  };
}

/** Every line of a half court, `w` feet wide, in whatever is the current stroke. */
export function lines(h: HalfPaint, w: number) {
  const { c, px, py, PX } = h;
  const L0 = CT.rimX - CT.laneHalf;
  const L1 = CT.rimX + CT.laneHalf;
  c.lineWidth = w * PX;
  c.lineCap = "butt";
  c.strokeRect(px(0), py(0), CT.w * PX, CT.len * PX);
  c.strokeRect(px(L0), py(0), (L1 - L0) * PX, CT.ftY * PX);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, 0, Math.PI);
  c.stroke();
  c.save();
  c.setLineDash([1.18 * PX, 1.18 * PX]);
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.ftY), 6 * PX, Math.PI, Math.PI * 2);
  c.stroke();
  c.restore();
  c.beginPath();
  h.inside();
  c.lineWidth = w * 1.2 * PX;
  c.stroke();
  c.lineWidth = w * PX;
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.rimY), CT.restricted * PX, 0, Math.PI);
  c.stroke();
  // Half court, and half of its circle.
  c.beginPath();
  c.moveTo(px(0), py(CT.half) - (w * PX) / 2);
  c.lineTo(px(CT.w), py(CT.half) - (w * PX) / 2);
  c.stroke();
  c.beginPath();
  c.arc(px(CT.rimX), py(CT.half), 6 * PX, Math.PI, Math.PI * 2);
  c.stroke();
  for (const y of [7, 8, 11, 14, 17])
    for (const s of [-1, 1])
      h.box(
        CT.rimX + s * (CT.laneHalf + 0.45) - 0.45,
        y - w / 2,
        CT.rimX + s * (CT.laneHalf + 0.45) + 0.45,
        y + w / 2,
      );
}

/**
 * Lays the two halves. `head` = the place's own uniforms and helpers, `body` = its light: it is given `paint` (the
 * color there), `wet` (0 to 1, from the paint's see-through), `sun` (1 = lit by the one light with a shadow), `v`
 * (toward the eye), `vFl` (where on the ground, in feet) and `mirror(blur)` (who stands there, upside down), and must
 * set `outgoingLight`.
 */
export function layGround(
  parent: THREE.Object3D,
  cv: HTMLCanvasElement,
  keep: Keep,
  aniso: number,
  shine: FloorShine,
  uniforms: Record<string, THREE.IUniform>,
  head: string,
  body: string,
  key: string,
  reach = 420,
) {
  const t = keep(glassOnly(new THREE.CanvasTexture(cv)));
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  const mat = keep(new THREE.MeshLambertMaterial({ map: t, fog: false }));
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, shine);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vFl;")
      .replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvFl = (modelMatrix * vec4(position, 1.0)).xyz;",
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vFl;
        uniform sampler2D tRefl; uniform vec2 uRes; uniform float uReflK; uniform float uArc;
        vec3 mirror(float blur) {
          vec2 suv = gl_FragCoord.xy / uRes;
          suv.y = 1.0 - suv.y;
          return textureLod(tRefl, suv, blur).rgb * 0.6 + textureLod(tRefl, suv, blur + 1.5).rgb * 0.4;
        }
        ${head}`,
      )
      .replace(
        "#include <shadowmap_pars_fragment>",
        "#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>",
      )
      .replace(
        "#include <opaque_fragment>",
        `{
          vec3 paint = diffuseColor.rgb;
          float wet = clamp((1.0 - diffuseColor.a) * 2.0, 0.0, 1.0);
          float sun = getShadowMask();
          vec3 v = normalize(cameraPosition - vFl);
          ${body}
          if (uArc != 0.0 && (vFl.z < ${CT.half}.0) == (uArc > 0.0)) {
            // The three-point line of the basket being played, lit: a hot core on the paint and a soft glow either side.
            float ye = ${CT.half}.0 - abs(vFl.z - ${CT.half}.0);
            float da = ye > ${CORNER_Y.toFixed(2)} ? abs(length(vec2(vFl.x, ye - ${CT.rimY})) - ${CT.arc}) : abs(abs(vFl.x) - ${CT.corner}.0);
            if (ye < 0.0) da = 99.0;
            outgoingLight += vec3(1.0, 0.82, 0.3) * (exp(-da * 2.2) * 1.1 + exp(-da * 0.4) * 0.22) * abs(uArc);
          }
          diffuseColor.a = 1.0;
        }
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => key;
  // The sheet: its middle rows are the paint, the rest runs out to `reach` feet.
  const mid = (FY0 + CT.half) / 2;
  const geo = keep(new THREE.PlaneGeometry(reach * 2, reach + CT.half, 1, 1));
  const uv = geo.getAttribute("uv");
  const pos = geo.getAttribute("position");
  // (The sheet's own middle is put so that its near edge is the half-court line.)
  const shift = (reach + CT.half) / 2 - (CT.half - mid);
  geo.translate(0, shift, 0);
  for (let i = 0; i < pos.count; i++) {
    const z = mid - pos.getY(i);
    uv.setXY(i, (pos.getX(i) + CT.rimX - FX0) / (FX1 - FX0), (CT.half - z) / (CT.half - FY0));
  }
  for (const far of [false, true]) {
    const o = new THREE.Mesh(geo, mat);
    o.rotation.set(-Math.PI / 2, 0, far ? Math.PI : 0);
    o.position.set(0, 0, far ? CT.len - mid : mid);
    o.receiveShadow = true;
    o.frustumCulled = false;
    parent.add(o);
  }
  return mat;
}
