declare module "virtual:crowd" {
  import type { BufferGeometry } from "three";
  type V3 = [number, number, number];
  interface Arm { elbow: V3; hand: V3; raise: number }
  export const POSES: Record<string, { drop: number; knee: V3; foot: V3; lean: number; right: Arm; left?: Arm }>;
  export function shape(pose: (typeof POSES)[string], head: string, fine: boolean, beach?: boolean): BufferGeometry;
}
