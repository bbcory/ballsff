import * as THREE from "three";

/** For the last pass (town-day.ts), told by the air (air.ts): where on the screen the sun is (0 to 1), how strong it dazzles, and how much wider than high the screen is. */
export const DAZZLE = { value: new THREE.Vector4(0.5, 1, 0, 1) };
