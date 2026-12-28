/**
 * City · what shines (CITY-GRAPHICS.md, round 6 A): car paint, chrome, glass, a cart's metal. It catches the sky, worked out from the way it
 * faces (no picture), more at a flat angle, with a glint of the sun; matt things stay where they were. One small mesh a street, so only what
 * shines pays for it. `?shine=0` in the address: everything goes into the street's matt shapes, as before.
 */
import * as THREE from "three";
import { Mass, type Keep } from "@/components/park/courts/kit";
import type { Hours } from "./corner-kit";
import { GHOST, GHOST_HEAD, ghostBody, THING_BODY, THING_HEAD, THINGS } from "./ghost";
import { SUN_HEAD, SUNU } from "./sun";
import { daylight, STAGGER } from "./town-day";

export const shines = (): boolean => typeof location === "undefined" || new URLSearchParams(location.search).get("shine") !== "0";

export class Shine {
  private a = new Mass();
  private b = new Mass();
  private gloss: number[] = [];
  constructor(private h: Hours) {}
  /** As the street's own shapes are added, and how glossy (0 to 1). */
  add(g: THREE.BufferGeometry, base: THREE.Color, at: THREE.Matrix4 | undefined, o: { glow?: THREE.Color } | undefined, gloss: number): void {
    const n = g.index ? g.index.count : g.getAttribute("position").count;
    const [day, night] = this.h.paints(base);
    this.a.add(g.clone(), day, at);
    this.b.add(g, o?.glow ?? night, at);
    for (let i = 0; i < n; i++) this.gloss.push(gloss);
  }
  mesh(keep: Keep): THREE.Mesh {
    const [ga, gb] = [this.a.build(), this.b.build()];
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute("position", ga.getAttribute("position"));
    g.setAttribute("normal", ga.getAttribute("normal"));
    g.setAttribute("aDay", ga.getAttribute("color"));
    g.setAttribute("aNight", gb.getAttribute("color"));
    g.setAttribute("aGloss", new THREE.Float32BufferAttribute(this.gloss, 1));
    const m = keep(
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { n: daylight.n, lamps: daylight.lamps, tint: daylight.tint, gold: daylight.gold, ...SUNU, uGhost: GHOST, uThings: THINGS },
        vertexShader: `${STAGGER} attribute vec3 aDay; attribute vec3 aNight; attribute float aGloss; uniform float n; uniform float lamps; uniform vec3 tint; varying vec3 vC; varying vec3 vSw; varying vec3 vN; varying float vG; varying vec3 vQ; ${THING_HEAD}
        void main() { vC = mix(aDay * tint, aNight, max(aNight.r, max(aNight.g, aNight.b)) > 1.02 ? on1(lamps, aNight) : n); vG = aGloss; vN = mat3(modelMatrix) * normal; vSw = (modelMatrix * vec4(position, 1.0)).xyz; vQ = (modelViewMatrix * vec4(position, 1.0)).xyz; ${THING_BODY} gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `varying vec3 vC; varying vec3 vSw; varying vec3 vN; varying float vG; varying vec3 vQ; uniform float n; uniform vec3 tint; uniform float gold; ${SUN_HEAD} ${GHOST_HEAD}
        void main() { ${ghostBody("vQ")}
          vec3 V = normalize(cameraPosition - vSw), N = normalize(vN);
          if (dot(N, V) < 0.0) N = -N;
          vec3 R = reflect(-V, N);
          float h = R.y, up = smoothstep(0.0, 0.55, h);
          // The sky it throws back: pale at the rooftops, deep overhead, gold at the low sun; after dark the town's own dim glow.
          vec3 day = mix(mix(vec3(0.88, 0.94, 1.0), vec3(1.0, 0.74, 0.46), gold), vec3(0.34, 0.56, 0.98), up) * tint;
          vec3 sky = mix(day, mix(vec3(0.42, 0.26, 0.32), vec3(0.06, 0.1, 0.24), up), n);
          // (Under the rooftops it sees the road; along them runs one bright line, which is what reads as polish.)
          sky = mix(sky, sky * 0.3, smoothstep(0.0, 0.22, -h));
                    float flat_ = 1.0 - max(dot(N, V), 0.0);
          // The paint keeps its own color, full. The sky lies only where a car would show it: along the upper edges and at flat
          // angles, narrow and sharp. Glass and chrome take more of it than paint.
          vec3 own = sunLit(vC, vSw);
          own = mix(own, clamp(mix(vec3(dot(own, vec3(0.3, 0.6, 0.1))), own, 1.3), 0.0, 1.0), vG);
          float mirror = smoothstep(0.75, 0.95, vG);
          float edge = smoothstep(0.55, 0.85, flat_);
          float catches = vG * min(1.0, edge * smoothstep(-0.05, 0.3, N.y) + mirror * (0.3 * smoothstep(0.35, 0.95, N.y) + 0.4 * edge));
          // A dark band under it, where what is polished sees the road's far side.
          own *= 1.0 - 0.28 * vG * smoothstep(-0.06, 0.02, h) * (1.0 - smoothstep(0.07, 0.11, h));
          vec3 c = mix(own, sky, catches * 0.8);
          c += vG * (1.0 - 0.55 * n) * 0.4 * (1.0 - smoothstep(0.008, 0.032, abs(h - 0.14)));
          float lit = smoothstep(0.75, 0.98, sunLit(vec3(1.0), vSw).g);
          c += vG * (1.0 - n) * lit * pow(max(dot(R, sunWay), 0.0), 240.0) * vec3(1.5, 1.48, 1.42);
          gl_FragColor = vec4(c, 1.0); }`,
      }),
    );
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    return mesh;
  }
}
