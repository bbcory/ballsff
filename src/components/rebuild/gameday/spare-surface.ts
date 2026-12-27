/**
 * One drawing surface lent and taken back: menus, the closet, the career's man and faces, the shelf's box pictures. Safari
 * counts a thrown-away surface long after it is thrown away, and after a few visits the page dies ("too many active WebGL
 * contexts"). So a finished one is kept for whoever comes next; only when two already wait is it given up for good.
 * The canvas is `domElement`: the borrower puts it where it belongs, and never makes one of its own.
 */
import * as THREE from "three";

const spare: THREE.WebGLRenderer[] = [];

export function lendSurface(): THREE.WebGLRenderer {
  for (let r = spare.pop(); r; r = spare.pop()) if (!r.getContext().isContextLost()) return r;
  return new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
}

/** Back from a borrower who has already let go of his scene. Twice does no harm. */
export function takeBack(r: THREE.WebGLRenderer): void {
  if (spare.includes(r)) return;
  const c = r.domElement;
  c.remove();
  for (const a of ["class", "style", "role", "aria-label"]) c.removeAttribute(a);
  if (r.getContext().isContextLost() || spare.length >= 2) {
    r.dispose();
    r.forceContextLoss();
    c.width = c.height = 1;
    return;
  }
  r.renderLists.dispose();
  r.setRenderTarget(null);
  r.setScissorTest(false);
  r.toneMapping = THREE.NoToneMapping;
  r.toneMappingExposure = 1;
  r.shadowMap.enabled = false;
  // (Its size stays: a screen buffer made again at every visit is not given back in time, and ~25 MB a visit ends the page. So a borrower
  // sizes it only when his size is another one.)
  spare.push(r);
}
