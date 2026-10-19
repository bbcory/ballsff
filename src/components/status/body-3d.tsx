/**
 * Interactive 3D body. Browser-only: import lazily behind ClientOnly.
 * Every region is its own mesh so taps map straight to a body area.
 */
import { useMemo, useRef } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import * as THREE from "three";

import type { BodyRegion } from "@/lib/injury-library";

export type Tone = "red" | "orange" | "yellow";
const TONE_HEX: Record<Tone, string> = { red: "#ef4444", orange: "#f59e0b", yellow: "#facc15" };
const BASE = "#7c8aa0";
const SELECT = "#38bdf8";

type Part = { region: BodyRegion; shape: "sphere" | "capsule" | "box"; args: number[]; pos: [number, number, number]; scale?: [number, number, number]; rot?: [number, number, number]; mirror?: boolean };

const PARTS: Part[] = [
  { region: "head", shape: "sphere", args: [0.115, 32, 24], pos: [0, 1.63, 0], scale: [0.92, 1.08, 1] },
  { region: "neck", shape: "capsule", args: [0.05, 0.07, 8, 16], pos: [0, 1.48, 0] },
  { region: "chest", shape: "capsule", args: [0.16, 0.16, 12, 24], pos: [0, 1.27, 0.035], scale: [1.32, 1, 0.55] },
  { region: "upper_back", shape: "capsule", args: [0.16, 0.16, 12, 24], pos: [0, 1.27, -0.045], scale: [1.3, 1, 0.5] },
  { region: "abdomen", shape: "capsule", args: [0.135, 0.08, 12, 24], pos: [0, 1.04, 0.03], scale: [1.12, 1, 0.55] },
  { region: "lower_back", shape: "capsule", args: [0.135, 0.08, 12, 24], pos: [0, 1.04, -0.04], scale: [1.1, 1, 0.5] },
  { region: "hip_groin", shape: "capsule", args: [0.14, 0.04, 12, 24], pos: [0, 0.88, 0.025], scale: [1.22, 1, 0.6] },
  { region: "glute", shape: "capsule", args: [0.14, 0.04, 12, 24], pos: [0, 0.86, -0.045], scale: [1.2, 1, 0.55] },
  { region: "shoulder", shape: "sphere", args: [0.075, 24, 16], pos: [0.235, 1.37, 0], mirror: true },
  { region: "upper_arm", shape: "capsule", args: [0.05, 0.17, 8, 16], pos: [0.275, 1.19, 0], rot: [0, 0, 0.08], mirror: true },
  { region: "elbow", shape: "sphere", args: [0.048, 20, 14], pos: [0.29, 1.04, 0], mirror: true },
  { region: "forearm_wrist", shape: "capsule", args: [0.04, 0.18, 8, 16], pos: [0.3, 0.89, 0.01], mirror: true },
  { region: "hand", shape: "sphere", args: [0.045, 20, 14], pos: [0.305, 0.73, 0.012], scale: [0.8, 1.45, 0.55], mirror: true },
  { region: "quad", shape: "capsule", args: [0.07, 0.24, 10, 20], pos: [0.1, 0.62, 0.018], scale: [1, 1, 0.75], mirror: true },
  { region: "hamstring", shape: "capsule", args: [0.068, 0.24, 10, 20], pos: [0.1, 0.62, -0.03], scale: [1, 1, 0.65], mirror: true },
  { region: "knee", shape: "sphere", args: [0.06, 20, 14], pos: [0.1, 0.43, 0.006], mirror: true },
  { region: "shin", shape: "capsule", args: [0.045, 0.24, 8, 16], pos: [0.1, 0.25, 0.012], scale: [1, 1, 0.8], mirror: true },
  { region: "calf", shape: "capsule", args: [0.052, 0.14, 8, 16], pos: [0.1, 0.29, -0.028], scale: [1, 1, 0.8], mirror: true },
  { region: "achilles", shape: "capsule", args: [0.022, 0.07, 6, 12], pos: [0.1, 0.12, -0.04], mirror: true },
  { region: "ankle", shape: "sphere", args: [0.04, 16, 12], pos: [0.1, 0.075, 0], mirror: true },
  { region: "foot", shape: "box", args: [0.075, 0.045, 0.19], pos: [0.1, 0.025, 0.045], mirror: true },
];

function Geometry({ p }: { p: Part }) {
  if (p.shape === "sphere") return <sphereGeometry args={p.args as [number, number, number]} />;
  if (p.shape === "box") return <boxGeometry args={p.args as [number, number, number]} />;
  return <capsuleGeometry args={p.args as [number, number, number, number]} />;
}

function Region({ p, x, color, pulse, selected, onSelect }: { p: Part; x: number; color: string; pulse: boolean; selected: boolean; onSelect: ((r: BodyRegion) => void) | undefined }) {
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock, invalidate }) => {
    if (!mat.current) return;
    if (pulse) {
      mat.current.emissiveIntensity = 0.55 + Math.sin(clock.elapsedTime * 3.2) * 0.35;
      invalidate();
    }
  });
  const hot = color !== BASE;
  return (
    <mesh
      position={[x, p.pos[1], p.pos[2]]}
      rotation={p.rot ? [p.rot[0], p.rot[1], x < 0 ? -p.rot[2] : p.rot[2]] : [0, 0, 0]}
      scale={p.scale ?? [1, 1, 1]}
      onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect?.(p.region); }}
    >
      <Geometry p={p} />
      <meshStandardMaterial
        ref={mat}
        color={selected ? SELECT : color}
        emissive={selected ? SELECT : hot ? color : "#000000"}
        emissiveIntensity={selected ? 0.35 : hot ? 0.5 : 0}
        roughness={0.55}
        metalness={0.15}
      />
    </mesh>
  );
}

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
  const c = new THREE.Color(BASE).lerp(new THREE.Color("#ef4444"), Math.pow(Math.min(1, Math.max(0, v)), 1.6));
  return `#${c.getHexString()}`;
}

const CAM: Record<NonNullable<Body3DProps["view"]>, [number, number, number]> = {
  front: [0, 0.15, 3.1],
  back: [0, 0.15, -3.1],
  side: [3.1, 0.15, 0],
};

export default function Body3D({ highlight, heat, selected, onSelect, view = "front", className }: Body3DProps) {
  const parts = useMemo(() => PARTS.flatMap((p) => (p.mirror ? [{ p, x: p.pos[0] }, { p, x: -p.pos[0] }] : [{ p, x: p.pos[0] }])), []);
  return (
    <div className={className}>
      <Canvas key={view} frameloop="demand" dpr={[1, 1.5]} camera={{ position: CAM[view], fov: 34 }} gl={{ antialias: true, powerPreference: "low-power" }}>
        <color attach="background" args={["#0b1220"]} />
        <ambientLight intensity={0.45} />
        <directionalLight position={[2, 4, 3]} intensity={1.3} />
        <directionalLight position={[-3, 2, -3]} intensity={0.5} color="#93c5fd" />
        <Environment resolution={64}>
          <Lightformer intensity={1.6} position={[0, 4, 2]} scale={[6, 6, 1]} />
          <Lightformer intensity={0.8} color="#7dd3fc" position={[-4, 1, -1]} rotation-y={Math.PI / 2} scale={[10, 2, 1]} />
        </Environment>
        <group position={[0, -0.92, 0]}>
          {parts.map(({ p, x }) => {
            const tone = highlight?.[p.region];
            const h = heat?.[p.region];
            const color = tone ? TONE_HEX[tone] : h ? heatColor(h) : BASE;
            return <Region key={`${p.region}${x}`} p={p} x={x} color={color} pulse={Boolean(tone)} selected={selected === p.region} onSelect={onSelect} />;
          })}
          <ContactShadows position={[0, 0, 0]} opacity={0.45} scale={2} blur={2.4} far={1} frames={1} />
        </group>
        <OrbitControls makeDefault enablePan target={[0, 0, 0]} minDistance={0.9} maxDistance={4} minPolarAngle={0.25} maxPolarAngle={Math.PI - 0.25} />
      </Canvas>
    </div>
  );
}
