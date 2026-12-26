/**
 * Park · courts — the baskets. Three kinds, so a place is known by its hoop alone: a street post with a steel board, a
 * double rim and a chain net; a white gooseneck by the water; and a board hung off a gym wall. Chunky, lit by the same
 * lights as the players. The rim is where the game's is (court.ts); nothing here decides anything.
 */
import * as THREE from "three";
import { CT } from "@/lib/rebuild/nba/play/court";
import { at, canvas, chunk, col, css, leaveOut, Mass, mixed, type Keep } from "./kit";

export interface Hoop {
  group: THREE.Group;
  rim: THREE.Group;
}
export interface HoopLook {
  kind: "street" | "goose" | "wall";
  /** Padding and the board's border. */
  main: THREE.Color;
  trim: THREE.Color;
  net: "chain" | "cord";
  /** What the back of the net goes toward (the place's shade). */
  shade: THREE.Color;
  /** How far behind the baseline the wall is (the wall kind hangs off it). */
  wall?: number;
}

export class Hoops {
  readonly list: Hoop[] = [];
  private back = [0, 1].map(() => ({ value: new THREE.Vector4(-1e9, 1e9, 1e9, 1e9) }));
  /** A camera that has gone behind an end wall: the struts that held that end's board to it, and the plate itself, are not drawn (the painted face, the rim and the net stay). */
  noStruts(end: number, on: boolean) {
    this.back[end]!.value.x = on ? CT.boardY + 0.05 : -1e9;
  }
  private nets: { t: THREE.IUniform; w: THREE.IUniform; k: THREE.IUniform }[] = [];

  constructor(look: HoopLook, keep: Keep) {
    const hard = new Mass();
    const steel = col(
      look.kind === "goose" ? "#e9edf5" : look.kind === "wall" ? "#8b8f9c" : "#4a5070",
    );
    const box = (
      w: number,
      h: number,
      d: number,
      r: number,
      c: THREE.Color,
      x: number,
      y: number,
      z: number,
      rx = 0,
    ) => hard.add(chunk(w, h, d, r), c, at(x, y, z, rx));
    const PZ = -4.6;
    if (look.kind === "street") {
      box(2.4, 0.5, 2.4, 0.15, col("#7d7f8e"), 0, 0.25, PZ);
      box(0.85, 10.6, 0.85, 0.16, steel, 0, 5.3, PZ);
      // The wrap round the post, with two bands.
      hard.add(chunk(1.7, 5.4, 1.7, 0.42).rotateY(Math.PI / 2), look.main, at(0, 3.5, PZ));
      box(1.82, 0.3, 1.82, 0.12, look.trim, 0, 5.2, PZ);
      box(1.82, 0.3, 1.82, 0.12, look.trim, 0, 1.9, PZ);
      box(0.62, 0.62, 8.5, 0.14, steel, 0, 10.75, -0.42, -0.12);
      box(0.4, 0.4, 8.7, 0.1, steel, 0, 8.95, -0.42, -0.2);
      box(4.2, 0.3, 0.3, 0.08, steel, 0, 9.4, CT.boardY - 0.3);
      box(4.2, 0.3, 0.3, 0.08, steel, 0, 12.2, CT.boardY - 0.3);
    } else if (look.kind === "goose") {
      box(2.2, 0.4, 2.2, 0.12, col("#b9bcc8"), 0, 0.2, PZ - 1.4);
      box(0.9, 8.2, 0.9, 0.25, steel, 0, 4.1, PZ - 1.4);
      hard.add(chunk(1.6, 4.6, 1.6, 0.4).rotateY(Math.PI / 2), look.main, at(0, 2.9, PZ - 1.4));
      box(0.8, 0.8, 4.6, 0.25, steel, 0, 9.4, PZ + 0.1, -0.86);
      box(0.72, 0.72, 5.4, 0.22, steel, 0, 11.05, 1.1, -0.06);
    } else {
      // Off the wall: two long struts and a brace, old pipe.
      const W = -(look.wall ?? 9);
      const len = CT.boardY - 0.3 - W;
      for (const s of [-1, 1]) {
        box(0.3, 0.3, len, 0.08, steel, s * 1.6, 12.3, W + len / 2);
        box(0.3, 0.3, len, 0.08, steel, s * 1.6, 9.5, W + len / 2);
        box(
          0.26,
          0.26,
          Math.hypot(len, 6),
          0.07,
          steel,
          s * 1.6,
          15.3,
          W + len / 2,
          Math.atan2(6, len),
        );
      }
      box(3.5, 0.3, 0.3, 0.08, steel, 0, 12.3, CT.boardY - 0.3);
      box(3.5, 0.3, 0.3, 0.08, steel, 0, 9.5, CT.boardY - 0.3);
    }
    // The board itself: a thick plate with rounded corners.
    const plate =
      look.kind === "goose"
        ? col("#dfe9f2")
        : look.kind === "wall"
          ? col("#efe6d2")
          : col("#c9cede");
    hard.add(
      chunk(6.3, 3.8, 0.24, 0.36),
      (_p, n, out) => out.copy(n.z > 0.5 ? plate : mixed(plate, steel, 0.7)),
      at(0, 10.9, CT.boardY - 0.13),
    );
    const hardG = keep(hard.build());
    // (What holds a board to a wall can be left out at one end: see `noStruts`. So each end has a material of its own:
    // two boards drawn one after the other with one material would both get whichever end's cut was sent first.)
    const hardMs = [0, 1].map((end) => {
      const m = keep(
        new THREE.MeshStandardMaterial({
          vertexColors: true,
          roughness: look.kind === "goose" ? 0.35 : 0.55,
          metalness: look.kind === "wall" ? 0.1 : 0.35,
          envMapIntensity: 0.8,
        }),
      );
      if (look.kind === "wall") leaveOut(m, this.back[end]!);
      return m;
    });

    // What is painted on it.
    const [cv, c] = canvas(504, 304);
    c.fillStyle = css(plate);
    c.fillRect(0, 0, 504, 304);
    c.lineJoin = "round";
    c.strokeStyle = css(look.main);
    c.lineWidth = 22;
    c.beginPath();
    c.roundRect(15, 15, 474, 274, 26);
    c.stroke();
    c.strokeStyle = look.kind === "wall" ? "#d2452c" : css(look.trim);
    c.lineWidth = 14;
    c.strokeRect(166, 150, 172, 126);
    if (look.kind === "street") {
      // Years of use: where the ball has rubbed the paint off, and four bolts.
      c.fillStyle = "rgba(70,74,100,0.34)";
      for (const [x, y, rx, ry] of [
        [252, 214, 70, 40],
        [200, 250, 46, 22],
        [318, 246, 38, 26],
      ] as const) {
        c.beginPath();
        c.ellipse(x, y, rx, ry, 0.2, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#5a5f7c";
      for (const x of [58, 446]) for (const y of [58, 246]) c.fillRect(x - 7, y - 7, 14, 14);
    }
    const faceT = keep(new THREE.CanvasTexture(cv));
    faceT.colorSpace = THREE.SRGBColorSpace;
    faceT.anisotropy = 4;
    const faceM = keep(
      new THREE.MeshStandardMaterial({
        map: faceT,
        roughness: 0.5,
        metalness: 0.1,
        envMapIntensity: 0.6,
      }),
    );
    const faceG = keep(new THREE.PlaneGeometry(6.06, 3.56));

    const ringG = keep(new THREE.TorusGeometry(CT.rimR + 0.05, 0.085, 8, 32).rotateX(Math.PI / 2));
    const neckG = keep(chunk(0.62, 0.34, 0.8, 0.1));
    const ringM = keep(
      new THREE.MeshStandardMaterial({
        color: 0xff6a1c,
        emissive: 0xff3c00,
        emissiveIntensity: 0.3,
        roughness: 0.32,
        metalness: 0.55,
        envMapIntensity: 1.6,
      }),
    );
    const netG = keep(new THREE.CylinderGeometry(1, 1, 1, 24, 10, true));
    const netT = keep(new THREE.CanvasTexture(look.net === "chain" ? chains() : cords()));
    netT.colorSpace = THREE.SRGBColorSpace;
    netT.wrapS = THREE.RepeatWrapping;
    netT.anisotropy = 4;

    for (const far of [false, true]) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(hardG, hardMs[far ? 1 : 0]);
      // (A board off a wall throws no shadow of its own: its four struts lay on the floor behind the basket as a
      // scribble of dark lines. The rim still throws its ring.)
      body.castShadow = look.kind !== "wall";
      body.receiveShadow = true;
      const face = new THREE.Mesh(faceG, faceM);
      face.position.set(0, 10.9, CT.boardY + 0.002);
      const rim = new THREE.Group();
      rim.position.set(0, CT.rimH, CT.rimY);
      const ring = new THREE.Mesh(ringG, ringM);
      ring.castShadow = true;
      rim.add(ring);
      if (look.kind === "street") {
        // A double rim.
        const low = new THREE.Mesh(ringG, ringM);
        low.position.y = -0.2;
        rim.add(low);
      }
      const t = { value: 9 };
      const w = { value: 0 };
      const k = { value: 1 };
      this.nets.push({ t, w, k });
      const net = new THREE.Mesh(netG, keep(netMat(netT, t, w, k, look)));
      net.frustumCulled = false;
      net.renderOrder = 2;
      rim.add(net);
      const neck = new THREE.Mesh(neckG, ringM);
      neck.position.set(0, CT.rimH - 0.1, CT.boardY + 0.36);
      g.add(body, face, rim, neck);
      if (far) {
        g.rotation.y = Math.PI;
        g.position.z = CT.len;
      }
      for (const o of [body, face, ring, neck]) o.layers.enable(1);
      this.list.push({ group: g, rim });
    }
  }

  /** `t` = seconds since a make at the basket being attacked. */
  tick(clock: number, end: number, t: number) {
    this.nets.forEach((n, i) => {
      n.t.value = i === end ? t : 9;
      n.w.value = clock + i;
      // (A whipped net is back to an ordinary one by the next basket.)
      if (t > 2.5) n.k.value = 1;
    });
  }
  /** A huge dunk: the net at that basket is thrown about, not just pulled through. */
  whip(end: number) {
    const n = this.nets[end];
    if (n) n.k.value = 2.6;
  }
}

/** Twelve chains of fat links, steel with a light edge. */
function chains(): HTMLCanvasElement {
  const [cv, c] = canvas(512, 256);
  const S = 512 / 12;
  for (let i = 0; i < 12; i++)
    for (let j = 0; j < 7; j++) {
      const x = i * S + S / 2;
      const y = 20 + j * 36;
      const tall = j % 2 === 0;
      for (const [ink, w] of [
        ["#232742", 13],
        ["#aeb6d2", 8],
        ["#f4f6ff", 3],
      ] as const) {
        c.strokeStyle = ink;
        c.lineWidth = w;
        c.beginPath();
        c.ellipse(x, y, tall ? 9 : 5, tall ? 21 : 19, 0, 0, Math.PI * 2);
        c.stroke();
      }
    }
  return cv;
}
/** Twelve fat cords crossing into diamonds. */
function cords(): HTMLCanvasElement {
  const [cv, c] = canvas(512, 256);
  c.lineCap = "round";
  c.strokeStyle = "#ffffff";
  c.lineWidth = 15;
  c.beginPath();
  const S = 512 / 8;
  for (let i = -3; i < 11; i++) {
    c.moveTo(i * S, -4);
    c.lineTo(i * S + S * 2, 252);
    c.moveTo(i * S, -4);
    c.lineTo(i * S - S * 2, 252);
  }
  c.moveTo(0, 6);
  c.lineTo(512, 6);
  c.stroke();
  return cv;
}

function netMat(
  map: THREE.Texture,
  t: THREE.IUniform,
  w: THREE.IUniform,
  k: THREE.IUniform,
  look: HoopLook,
) {
  const chain = look.net === "chain";
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { map: { value: map }, t, w, k, shade: { value: look.shade } },
    vertexShader: `uniform float t; uniform float w; uniform float k; varying vec2 vUv;
    void main() {
      vUv = uv;
      // 0 at the iron, 1 at the bottom.
      float d = 0.5 - position.y;
      float r = mix(${(CT.rimR + 0.02).toFixed(2)}, ${chain ? "0.5" : "0.44"}, pow(d, ${chain ? "0.9" : "0.7"}));
      // The ball goes down through it; then the bottom ${chain ? "swings out and rattles back" : "snaps up and settles"}.
      float ball = t * 5.5;
      r += ${chain ? "0.2" : "0.24"} * exp(-pow((d - ball) * 3.4, 2.0)) * step(t, 0.5);
      float snap = exp(-t * ${chain ? "2.6" : "4.2"}) * sin(max(0.0, t - 0.1) * ${chain ? "15.0" : "20.0"}) * step(0.1, t) * k;
      float len = ${chain ? "1.55" : "1.72"} * (1.0 - clamp(snap, -1.0, 1.0) * ${chain ? "0.2" : "0.42"});
      r += snap * ${chain ? "0.3" : "0.2"} * d;
      vec3 p = vec3(position.x * r, 0.0, position.z * r);
      p.y = -0.08 - d * len;
      p.x += (sin(w * 1.7) * 0.03 + snap * ${chain ? "0.3" : "0.16"}) * d * d;
      p.z += (cos(w * 1.3) * 0.03 + snap * ${chain ? "0.14" : "0.0"}) * d * d;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 shade; varying vec2 vUv;
    void main() {
      vec4 m = texture2D(map, vUv);
      if (m.a < 0.42) discard;
      vec3 c = ${chain ? "m.rgb * 1.05" : "vec3(0.98)"};
      gl_FragColor = vec4(gl_FrontFacing ? c : mix(shade, c, 0.5), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}
