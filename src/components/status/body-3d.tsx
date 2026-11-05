/**
 * Interactive anatomical body (Z-Anatomy muscles, merged + simplified).
 * Browser-only: import lazily behind ClientOnly. Regions are assigned per vertex,
 * so highlights follow real muscle shapes and taps map to the region under the finger.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

import type { BodyRegion } from "@/lib/injury-library";
import { BODY_REGIONS, PAIRED_REGIONS, regionAt, sideAt, sideSign } from "@/lib/body-regions";
import bodyAsset from "@/assets/models/anatomy-body.glb.asset.json";

export type Tone = "red" | "orange" | "yellow";
const TONE_HEX: Record<Tone, string> = { red: "#ef4444", orange: "#f59e0b", yellow: "#facc15" };
const BASE = "#8b97ab";
const SELECT = "#38bdf8";

export interface Body3DProps {
  /** Region → tone (player injury) or heat 0..1 (board view). */
  highlight?: Partial<Record<BodyRegion, Tone>>;
  heat?: Partial<Record<BodyRegion, number>>;
  selected?: BodyRegion | null;
  onSelect?: (r: BodyRegion) => void;
  /** "Left"/"Right" from the report: limbs and hips light up on that side only. */
  side?: string | null | undefined;
  view?: "front" | "back" | "side";
  className?: string;
}

function heatColor(v: number) {
  return new THREE.Color(BASE).lerp(new THREE.Color("#ef4444"), Math.pow(Math.min(1, Math.max(0, v)), 1.6));
}

// Start the model download as soon as this chunk loads, in parallel with mounting the canvas.
useGLTF.preload(bodyAsset.url, false, true);

/** Region per vertex is the same for every mount — compute it once per loaded model. */
const regionCache = new WeakMap<THREE.BufferGeometry, Uint8Array>();
const sideCache = new WeakMap<THREE.BufferGeometry, Int8Array>();
/** The injury pulses briefly, then holds still so the phone stops redrawing. */
const PULSE_SECONDS = 4;
const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

const CAM: Record<NonNullable<Body3DProps["view"]>, [number, number, number]> = {
  front: [0, 0.1, 3.4],
  back: [0, 0.1, -3.4],
  side: [3.4, 0.1, 0],
};

function Model({ highlight: highlightProp, heat, selected, onSelect, side }: Omit<Body3DProps, "view" | "className">) {
  // Callers pass a fresh object each render; key on its contents so the glow isn't rebuilt (and re-pulsed) needlessly.
  const highlightKey = JSON.stringify(highlightProp ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const highlight = useMemo(() => highlightProp, [highlightKey]);
  const gltf = useGLTF(bodyAsset.url, false, true);
  // Compressed files keep positions normalized with a scale/offset on the node.
  const { base, scale, offset } = useMemo(() => {
    let m: THREE.Mesh | null = null;
    gltf.scene.traverse((o) => { if (!m && (o as THREE.Mesh).isMesh) m = o as THREE.Mesh; });
    const mesh = m as unknown as THREE.Mesh;
    return { base: mesh.geometry, scale: mesh.scale.x, offset: mesh.position.clone() };
  }, [gltf]);
  const toReal = (x: number, y: number, z: number) => regionAt(x * scale + offset.x, y * scale + offset.y, z * scale + offset.z);

  // Region index per vertex + a shared color buffer.
  const { geom, regionIdx, sideIdx } = useMemo(() => {
    const geom = base.clone();
    const pos = geom.getAttribute("position");
    let regionIdx = regionCache.get(base);
    let sideIdx = sideCache.get(base);
    if (!regionIdx || !sideIdx) {
      regionIdx = new Uint8Array(pos.count);
      sideIdx = new Int8Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        regionIdx[i] = BODY_REGIONS.indexOf(toReal(pos.getX(i), pos.getY(i), pos.getZ(i)));
        sideIdx[i] = sideAt(pos.getX(i) * scale + offset.x);
      }
      regionCache.set(base, regionIdx);
      sideCache.set(base, sideIdx);
    }
    geom.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
    return { geom, regionIdx, sideIdx };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, scale, offset]);

  // Is this vertex part of the injury? Paired areas (knees, ankles…) only on the named side.
  const sign = sideSign(side);
  const lit = useMemo(() => {
    const paired = BODY_REGIONS.map((r) => PAIRED_REGIONS.has(r));
    return (i: number) => {
      const r = regionIdx[i]!;
      if (!highlight?.[BODY_REGIONS[r]!]) return false;
      return sign === 0 || !paired[r] || sideIdx[i] === sign;
    };
  }, [regionIdx, sideIdx, highlight, sign]);

  const invalidate = useThree((st) => st.invalidate);
  useEffect(() => {
    const col = geom.getAttribute("color") as THREE.BufferAttribute;
    const palette = BODY_REGIONS.map((r) => {
      if (selected === r) return new THREE.Color(SELECT);
      const t = highlight?.[r];
      if (t) return new THREE.Color(TONE_HEX[t]);
      const h = heat?.[r];
      return h ? heatColor(h) : new THREE.Color(BASE);
    });
    // Same-region vertices on the healthy side keep the plain color.
    const plain = BODY_REGIONS.map((r) => {
      const h = heat?.[r];
      return selected === r ? new THREE.Color(SELECT) : h ? heatColor(h) : new THREE.Color(BASE);
    });
    for (let i = 0; i < regionIdx.length; i++) {
      const r = regionIdx[i]!;
      const c = highlight?.[BODY_REGIONS[r]!] && !lit(i) ? plain[r]! : palette[r]!;
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    invalidate();
  }, [geom, regionIdx, highlight, heat, selected, lit, invalidate]);

  // Glow overlay: only the triangles of injured regions, sharing the same vertices.
  const glow = useMemo(() => {
    if (!BODY_REGIONS.some((r) => highlight?.[r]) || !geom.index) return null;
    const src = geom.index.array;
    const out: number[] = [];
    for (let i = 0; i < src.length; i += 3) {
      if (lit(src[i]!)) out.push(src[i]!, src[i + 1]!, src[i + 2]!);
    }
    if (!out.length) return null;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", geom.getAttribute("position"));
    g.setAttribute("normal", geom.getAttribute("normal"));
    g.setIndex(out);
    return g;
  }, [geom, highlight, lit]);
  const glowColor = useMemo(() => {
    const t = BODY_REGIONS.map((r) => highlight?.[r]).find(Boolean);
    return t ? TONE_HEX[t] : "#ef4444";
  }, [highlight]);

  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  const pulseStart = useRef<number | null>(null);
  useEffect(() => {
    pulseStart.current = null;
    invalidate();
  }, [glow, invalidate]);
  useFrame(({ clock, invalidate: again }) => {
    const mat = glowMat.current;
    if (!mat) return;
    if (pulseStart.current === null) pulseStart.current = clock.elapsedTime;
    const t = clock.elapsedTime - pulseStart.current;
    if (t >= PULSE_SECONDS || prefersReducedMotion()) {
      // Settle on a steady glow and stop asking for frames.
      mat.opacity = 0.42;
      return;
    }
    mat.opacity = 0.18 + (Math.sin(t * 3.2) * 0.5 + 0.5) * 0.4;
    again();
  });

  const tap = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!onSelect) return;
    const p = e.object.worldToLocal(e.point.clone());
    onSelect(toReal(p.x, p.y, p.z));
  };

  return (
    <group position={[0, -0.84, 0]}>
      <group position={offset} scale={scale}>
      <mesh geometry={geom} onClick={tap}>
        <meshStandardMaterial vertexColors roughness={0.5} metalness={0.08} />
      </mesh>
      {glow && (
        <mesh geometry={glow} renderOrder={1}>
          <meshBasicMaterial ref={glowMat} color={glowColor} transparent depthWrite={false} polygonOffset polygonOffsetFactor={-2} blending={THREE.AdditiveBlending} />
        </mesh>
      )}
      </group>
      <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={2} blur={2.4} far={1} frames={1} />
    </group>
  );
}

/** Glides the camera around the body to the chosen view instead of rebuilding the scene. */
function CameraRig({ view }: { view: NonNullable<Body3DProps["view"]> }) {
  const camera = useThree((st) => st.camera);
  const controls = useThree((st) => st.controls) as unknown as { target: THREE.Vector3; update: () => void } | null;
  const invalidate = useThree((st) => st.invalidate);
  const goal = useRef<THREE.Spherical | null>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      // The canvas already opened at this view.
      first.current = false;
      return;
    }
    const [x, y, z] = CAM[view];
    goal.current = new THREE.Spherical().setFromCartesianCoords(x, y, z);
    invalidate();
  }, [view, invalidate]);

  useFrame((_, delta) => {
    const g = goal.current;
    if (!g) return;
    const target = controls?.target ?? new THREE.Vector3();
    const cur = new THREE.Spherical().setFromVector3(camera.position.clone().sub(target));
    const k = 1 - Math.exp(-delta * 7);
    // Turn the short way around.
    let dTheta = g.theta - cur.theta;
    if (dTheta > Math.PI) dTheta -= 2 * Math.PI;
    if (dTheta < -Math.PI) dTheta += 2 * Math.PI;
    const dPhi = g.phi - cur.phi;
    const dR = g.radius - cur.radius;
    const done = Math.abs(dTheta) < 0.002 && Math.abs(dPhi) < 0.002 && Math.abs(dR) < 0.002 && target.lengthSq() < 1e-6;
    if (done) {
      cur.set(g.radius, g.phi, g.theta);
      goal.current = null;
    } else {
      cur.set(cur.radius + dR * k, cur.phi + dPhi * k, cur.theta + dTheta * k);
      // Ease any panned target back to the body's center too.
      target.multiplyScalar(1 - k);
    }
    camera.position.setFromSpherical(cur).add(target);
    camera.lookAt(target);
    controls?.update();
    invalidate();
  });
  return null;
}

export default function Body3D({ view = "front", className, ...rest }: Body3DProps) {
  // The canvas opens at the first view; later view changes animate the camera.
  const [initial] = useState(view);
  return (
    <div className={className}>
      <Canvas frameloop="demand" dpr={[1, 1.5]} camera={{ position: CAM[initial], fov: 34 }} gl={{ antialias: true, powerPreference: "low-power" }}>
        <color attach="background" args={["#0b1220"]} />
        <ambientLight intensity={0.4} />
        <directionalLight position={[2, 4, 3]} intensity={1.4} />
        <directionalLight position={[-3, 2, -3]} intensity={0.6} color="#93c5fd" />
        <Environment resolution={64}>
          <Lightformer intensity={1.6} position={[0, 4, 2]} scale={[6, 6, 1]} />
          <Lightformer intensity={0.8} color="#7dd3fc" position={[-4, 1, -1]} rotation-y={Math.PI / 2} scale={[10, 2, 1]} />
        </Environment>
        <Model {...rest} />
        <OrbitControls makeDefault enablePan target={[0, 0, 0]} minDistance={0.7} maxDistance={4} minPolarAngle={0.25} maxPolarAngle={Math.PI - 0.25} />
        <CameraRig view={view} />
      </Canvas>
    </div>
  );
}
