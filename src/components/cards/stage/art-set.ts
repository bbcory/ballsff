/**
 * The diamond stage (Cards 4): a lacquer table with a light ring, in front of a
 * tunnel of diamond gates. The light on every surface was worked out in Blender,
 * one picture per group of lights; here each picture is laid back over the same
 * shapes and tinted, so the LEDs can be any colour without a single live lamp.
 */
import * as THREE from "three";

import { amber } from "../room/opening-parts";
import { OPEN_POS } from "../room/room-opening";
import type { OpeningArt } from "./opening-art";

const VERT = /* glsl */ `
attribute float felt; varying vec3 vW; varying float vFelt;
void main() { vW = position; vFelt = felt; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const FRAG = /* glsl */ `
precision highp float;
uniform sampler2D map; uniform vec3 origin, pano, feltTint, cKey, cRing, cGateA, cGateB, glowPos, glowCol; uniform vec4 peak; uniform vec2 px;
varying vec3 vW; varying float vFelt;
float tile(vec2 uv, vec2 at) { return pow(texture2D(map, (clamp(uv, px, 1.0 - px) + at) * 0.5).r, 2.4); }
void main() {
  vec3 d = normalize(vW - origin);
  vec2 ll = vec2(atan(d.x, -d.z), asin(d.y)) * 57.29578;
  vec2 uv = vec2(ll.x / (2.0 * pano.x) + 0.5, (pano.z - ll.y) / (pano.z - pano.y));
  float low = 1.0 - smoothstep(0.02, 0.1, vW.y);
  vec3 c = cKey * mix(1.0, 0.08, low) * mix(0.3 * smoothstep(1.0, 1.9, vW.z), 1.0, vFelt) * tile(uv, vec2(0.0)) * peak.x + cRing * tile(uv, vec2(1.0, 0.0)) * peak.y + cGateA * tile(uv, vec2(0.0, 1.0)) * peak.z + cGateB * tile(uv, vec2(1.0)) * peak.w;
  // the far floor sinks into the dark instead of ending at a line
  c *= mix(1.0, smoothstep(-13.0, -6.0, vW.z), low);
  vec3 tint = mix(vec3(1.0), feltTint, vFelt);
  // a card's own light on the table under it
  vec3 g = glowPos - vW; float r2 = dot(g, g);
  c = c * tint + glowCol * tint * (0.004 + 0.05 * vFelt) * max(0.0, normalize(g).y) / (0.03 + r2) * step(0.7, vW.y);
  // half a step of noise hides the steps between dark shades
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.0022;
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;
const LED_VERT = /* glsl */ `
attribute vec4 led; varying vec3 vW; varying vec4 vLed;
void main() { vW = position; vLed = led; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
  gl_Position.z -= 0.0007 * gl_Position.w; /* phones may only give 16 bits of depth: keep the strips in front of their frames */ }`;
const LED_FRAG = /* glsl */ `
precision highp float;
uniform vec3 cRing, cGateA, cGateB, flashCol; uniform float on, flash, time;
varying vec3 vW; varying vec4 vLed;
void main() {
  float grp = vLed.x, order = vLed.y / 255.0;
  float ring = step(grp, 1.5);
  // the ring lights from the front round both sides; the gates light one after another into the distance
  float at = mix(order, abs(atan(vW.x, vW.z - 1.54)) / 3.14159, ring);
  float lit = clamp((on * 1.25 - at) * 7.0, 0.0, 1.0);
  vec3 c = ring > 0.5 ? cRing : (grp < 2.5 ? cGateA : cGateB);
  float chase = 0.5 + 0.5 * sin(time * 16.0 - at * 26.0);
  c = (c * mix(1.5, 4.2, clamp(vLed.z / 200.0, 0.0, 1.0)) + dot(c, vec3(0.3, 0.5, 0.2)) * vec3(0.45)) * lit + flashCol * flash * chase * 1.6;
  // the far end of the tunnel: light on the horizon, fading upwards into the dark
  if (vW.z < -10.0) c *= 0.10 * exp(-vW.y * vW.y * 60.0 - vW.x * vW.x * 9.0);
  gl_FragColor = vec4(c, 1.0);
}`;

export interface SetLight {
  /** 0 = LEDs off, 1 = all on. */
  on: number;
  color: THREE.Color;
  ring: number; gateA: number; gateB: number; key: number;
  flash: number; flashColor: THREE.Color;
  time: number;
}

export class ArtSet {
  readonly group = new THREE.Group();
  private wall: THREE.ShaderMaterial;
  private strips: THREE.ShaderMaterial;
  private tex: THREE.Texture;
  private led = new THREE.Color();

  constructor(art: OpeningArt, setColor: THREE.Color) {
    const t = new THREE.Texture(art.stage); t.format = THREE.RedFormat; t.flipY = false; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
    this.tex = t;
    const v3 = () => ({ value: new THREE.Vector3() });
    const col = () => ({ value: new THREE.Color(0, 0, 0) });
    // the mat takes the set's colour, dark enough that the cards stay the brightest thing on it
    const felt = setColor.clone().multiplyScalar(0.8).addScalar(0.25);
    this.wall = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide,
      uniforms: { map: { value: t }, origin: { value: OPEN_POS.clone() }, pano: { value: new THREE.Vector3(...art.pano) }, peak: { value: new THREE.Vector4(...art.peak) }, px: { value: new THREE.Vector2(2 / art.stage.width, 2 / art.stage.height) }, feltTint: { value: felt }, cKey: col(), cRing: col(), cGateA: col(), cGateB: col(), glowPos: v3(), glowCol: col() },
    });
    this.strips = new THREE.ShaderMaterial({ vertexShader: LED_VERT, fragmentShader: LED_FRAG, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { cRing: col(), cGateA: col(), cGateB: col(), flashCol: col(), on: { value: 0 }, flash: { value: 0 }, time: { value: 0 } } });
    const metres = (a: Int16Array) => new THREE.BufferAttribute(Float32Array.from(a, (x) => x / 2000), 3);
    const g = new THREE.BufferGeometry(); g.setAttribute("position", metres(art.pos)); g.setAttribute("felt", new THREE.BufferAttribute(art.felt, 1)); g.setIndex(new THREE.BufferAttribute(art.idx, 1));
    const l = new THREE.BufferGeometry(); l.setAttribute("position", metres(art.ledPos)); l.setAttribute("led", new THREE.BufferAttribute(art.led, 4)); l.setIndex(new THREE.BufferAttribute(art.ledIdx, 1));
    for (const m of [new THREE.Mesh(g, this.wall), new THREE.Mesh(l, this.strips)]) { m.frustumCulled = false; m.matrixAutoUpdate = false; this.group.add(m); }
  }

  /** A light above the table that the table answers to (a revealed card, an opened pack). */
  glow(at: THREE.Vector3, color: THREE.Color, strength: number) {
    (this.wall.uniforms["glowPos"]!.value as THREE.Vector3).copy(at);
    (this.wall.uniforms["glowCol"]!.value as THREE.Color).copy(color).multiplyScalar(strength);
  }

  update(s: SetLight) {
    const c = amber(this.led.copy(s.color));
    // pale colours (cyan, gold, silver) would flood the room at the strength a deep orange needs
    // and a deep blue or purple needs more
    c.multiplyScalar(Math.max(0.3, Math.min(2.2, 0.42 / Math.max(0.01, 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b))));
    const w = this.wall.uniforms, l = this.strips.uniforms;
    // the baked pictures were taken with every strip at full power; EXPOSE brings them to the strips' level here
    const EXPOSE = 0.045;
    const spill = (k: string, amount: number, delay: number) => {
      const lit = Math.max(0, Math.min(1, (s.on * 1.25 - delay) * 1.6));
      (l[k]!.value as THREE.Color).copy(c).multiplyScalar(amount * 1.5);
      (w[k]!.value as THREE.Color).copy(c).multiplyScalar(amount * lit).lerp(s.flashColor, Math.min(0.6, s.flash * 0.5)).multiplyScalar(EXPOSE * (1 + s.flash * 0.6));
    };
    spill("cRing", s.ring, 0.1); spill("cGateA", s.gateA, 0.3); spill("cGateB", s.gateB, 0.45);
    (w["cKey"]!.value as THREE.Color).setRGB(1, 0.93, 0.84).multiplyScalar(s.key);
    l["on"]!.value = s.on; l["flash"]!.value = Math.min(1, s.flash) * s.on; l["time"]!.value = s.time;
    (l["flashCol"]!.value as THREE.Color).copy(s.flashColor);
  }

  dispose() { this.tex.dispose(); }
}

/** What shiny things reflect: soft lamps in a dark studio, with the set's colour at the back. */
export function studioEnv(renderer: THREE.WebGLRenderer, setColor: THREE.Color): THREE.Texture {
  const s = new THREE.Scene(); s.background = new THREE.Color(0.012, 0.012, 0.014);
  const made: THREE.Mesh[] = [];
  const lamp = (x: number, y: number, z: number, w: number, h: number, c: THREE.Color, k: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); made.push(m);
  };
  const white = new THREE.Color(1, 0.98, 0.95);
  lamp(-3.2, 2.6, 2.4, 0.55, 5, white, 4.6);          // tall strip, front left: the long highlight down the foil
  lamp(3.6, 1.6, 1.6, 0.3, 5, white, 4.2);           // thin strip, right
  lamp(0.4, 4.6, 1.6, 4.5, 0.4, white, 2.6);          // overhead bar
  lamp(0, 2.2, 5, 5, 4, white, 0.62);               // broad, dim fill from behind you: what lights the print
  lamp(-3, 0.4, -3.4, 0.5, 4, setColor, 5);         // the gates, behind on both sides
  lamp(3, 0.4, -3.4, 0.5, 4, setColor, 5);
  lamp(0, -2.4, 1.8, 3.4, 0.25, setColor, 3);       // the table ring, below
  const pm = new THREE.PMREMGenerator(renderer);
  const t = pm.fromScene(s, 0.015).texture;
  pm.dispose();
  for (const m of made) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); }
  return t;
}
