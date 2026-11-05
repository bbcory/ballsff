/**
 * Interactive anatomical body (Z-Anatomy muscles, merged + simplified).
 * Browser-only: import lazily behind ClientOnly. Regions are assigned per vertex,
 * so highlights follow real muscle shapes and taps map to the region under the finger.
 */
import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls, useGLTF } from "@react-three/drei";
import * as THREE from "three";

import type { BodyRegion } from "@/lib/injury-library";
import { BODY_REGIONS, regionAt } from "@/lib/body-regions";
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

const CAM: Record<NonNullable<Body3DProps["view"]>, [number, number, number]> = {
  front: [0, 0.1, 3.4],
  back: [0, 0.1, -3.4],
  side: [3.4, 0.1, 0],
};

function Model({ highlight, heat, selected, onSelect }: Omit<Body3DProps, "view" | "className">) {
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
  const { geom, regionIdx } = useMemo(() => {
    const geom = base.clone();
    const pos = geom.getAttribute("position");
    let regionIdx = regionCache.get(base);
    if (!regionIdx) {
      regionIdx = new Uint8Array(pos.count);
      for (let i = 0; i < pos.count; i++) regionIdx[i] = BODY_REGIONS.indexOf(toReal(pos.getX(i), pos.getY(i), pos.getZ(i)));
      regionCache.set(base, regionIdx);
    }
    geom.setAttribute("color", new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
    return { geom, regionIdx };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [base, scale, offset]);

  useEffect(() => {
    const col = geom.getAttribute("color") as THREE.BufferAttribute;
    const palette = BODY_REGIONS.map((r) => {
      if (selected === r) return new THREE.Color(SELECT);
      const t = highlight?.[r];
      if (t) return new THREE.Color(TONE_HEX[t]);
      const h = heat?.[r];
      return h ? heatColor(h) : new THREE.Color(BASE);
    });
    for (let i = 0; i < regionIdx.length; i++) {
      const c = palette[regionIdx[i]!]!;
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
  }, [geom, regionIdx, highlight, heat, selected]);

  // Glow overlay: only the triangles of injured regions, sharing the same vertices.
  const glow = useMemo(() => {
    const hot = new Set(BODY_REGIONS.map((r, i) => (highlight?.[r] ? i : -1)).filter((i) => i >= 0));
    if (!hot.size || !geom.index) return null;
    const src = geom.index.array;
    const out: number[] = [];
    for (let i = 0; i < src.length; i += 3) {
      if (hot.has(regionIdx[src[i]!]!)) out.push(src[i]!, src[i + 1]!, src[i + 2]!);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", geom.getAttribute("position"));
    g.setAttribute("normal", geom.getAttribute("normal"));
    g.setIndex(out);
    return g;
  }, [geom, regionIdx, highlight]);
  const glowColor = useMemo(() => {
    const t = BODY_REGIONS.map((r) => highlight?.[r]).find(Boolean);
    return t ? TONE_HEX[t] : "#ef4444";
  }, [highlight]);

  const glowMat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(({ clock, invalidate }) => {
    if (!glowMat.current) return;
    glowMat.current.opacity = 0.18 + (Math.sin(clock.elapsedTime * 3.2) * 0.5 + 0.5) * 0.4;
    invalidate();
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

export default function Body3D({ view = "front", className, ...rest }: Body3DProps) {
  return (
    <div className={className}>
      <Canvas key={view} frameloop="demand" dpr={[1, 1.5]} camera={{ position: CAM[view], fov: 34 }} gl={{ antialias: true, powerPreference: "low-power" }}>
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
      </Canvas>
    </div>
  );
}
