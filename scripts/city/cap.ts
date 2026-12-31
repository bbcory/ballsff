/**
 * City · a cap for the plain street heads, from the middle of the head (feet). It sits above the brows: a crown, a dark
 * band round its foot, a button on top and a wide peak that starts inside the crown, so nothing floats.
 */
import * as THREE from "three";

/** The band's height above the middle of the head: clear of brows and eyes. */
export const CAP_FOOT = 0.3;
export const CROWN = { x: 0.62, y: 0.45, z: 0.64 };

export function capPieces(): { g: THREE.BufferGeometry; dark: boolean }[] {
  const crown = new THREE.SphereGeometry(1, 12, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(CROWN.x, CROWN.y, CROWN.z).translate(0, CAP_FOOT, -0.02);
  const band = new THREE.CylinderGeometry(1, 1, 0.09, 12, 1, true).scale(CROWN.x + 0.008, 1, CROWN.z + 0.008).translate(0, CAP_FOOT + 0.035, -0.02);
  const button = new THREE.SphereGeometry(0.07, 6, 4).scale(1, 0.7, 1).translate(0, CAP_FOOT + CROWN.y, -0.02);
  // Half a disc, its straight side inside the crown, tipped a little down.
  const peak = new THREE.CylinderGeometry(0.5, 0.5, 0.09, 10, 1, false, -Math.PI / 2, Math.PI).scale(1.0, 1, 1.15).rotateX(0.22).translate(0, CAP_FOOT + 0.06, 0.5);
  return [
    { g: crown, dark: false },
    { g: band, dark: true },
    { g: button, dark: true },
    { g: peak, dark: true },
  ];
}
