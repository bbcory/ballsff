/**
 * City · a room is never black and never freezes: the shaders of everything in it are asked for together and waited for in the background
 * (asked for one by one by the first picture, the game stood still: 22 s going into THE SHOE WALL), with words over it until then.
 */
import * as THREE from "three";

/** The words over a room that is still being made, and a bar that moves. Under its buttons, so he can turn round. `gone()` takes it away. */
export function roomCover(shell: HTMLElement, name = ""): { gone(): void } {
  const el = shell.appendChild(document.createElement("div"));
  el.style.cssText = "position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:center;background:#141c2e;color:#f3e6cc;font:700 18px system-ui,sans-serif;letter-spacing:.08em";
  // (The word stands alone in its own element: the gate and the room timer wait for exactly it.)
  el.appendChild(document.createElement("div")).textContent = "Opening";
  if (name) el.appendChild(document.createElement("div")).textContent = name;
  const track = el.appendChild(document.createElement("div"));
  track.style.cssText = "width:160px;height:6px;border-radius:3px;overflow:hidden;background:rgba(243,230,204,.18)";
  const bar = track.appendChild(document.createElement("div"));
  bar.style.cssText = "width:40%;height:100%;border-radius:3px;background:#f0b84a";
  // (Moved by the browser itself, so it goes on while the room's making holds the page.)
  bar.animate?.([{ transform: "translateX(-100%)" }, { transform: "translateX(250%)" }], { duration: 1100, iterations: Infinity });
  return { gone: () => el.remove() };
}

/** `mirrored`: something in the room draws the scene a second time, into a picture (a mirror), which is a second set of shaders. */
export async function roomShaders(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, mirrored: boolean): Promise<void> {
  await r.compileAsync(scene, cam);
  if (!mirrored) return;
  const t = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  // (Waited for by the programs themselves. compileAsync asks each material for the one it uses now, and a room that is being drawn meanwhile
  // puts the screen's back: the mirror was taken for ready at once, and its first picture stood still 1.7 s making them.)
  const had = new Set(r.info.programs);
  r.setRenderTarget(t);
  r.compile(scene, cam);
  r.setRenderTarget(null);
  const made = (r.info.programs ?? []).filter((p) => !had.has(p)) as unknown as { isReady(): boolean }[];
  while (!made.every((p) => p.isReady())) await new Promise((done) => setTimeout(done, 30));
  t.dispose();
}

/**
 * A room has a renderer of its own, and everything it draws that outlives the room (shared pictures and shapes) is asked to tell that renderer
 * when it is thrown away: so each one held on to the whole dead room, some 65 MB a visit. Call this when the renderer is made; what it
 * answers, when the room is closed, takes all that asking back. (Asked for only while the renderer itself is at work, so nobody else's.)
 */
export function forgetful(r: THREE.WebGLRenderer): () => void {
  const held: [THREE.EventDispatcher<Record<string, object>>, (e: unknown) => void][] = [];
  const proto = THREE.EventDispatcher.prototype as unknown as { addEventListener(type: string, fn: (e: unknown) => void): void };
  for (const name of ["render", "compile", "setRenderTarget", "initTexture"] as const) {
    const was = r[name] as (...a: unknown[]) => unknown;
    (r as unknown as Record<string, unknown>)[name] = (...a: unknown[]) => {
      const add = proto.addEventListener;
      proto.addEventListener = function (this: THREE.EventDispatcher<Record<string, object>>, type, fn) {
        if (type === "dispose") held.push([this, fn]);
        add.call(this, type, fn);
      };
      try {
        return was.apply(r, a);
      } finally {
        proto.addEventListener = add;
      }
    };
  }
  return () => {
    for (const [t, fn] of held) t.removeEventListener("dispose" as never, fn as never);
    held.length = 0;
    // (A picture still waiting its turn would ask it all again: from here on it draws nothing.)
    Object.assign(r, { render: () => undefined, compile: () => new Set(), setRenderTarget: () => undefined, initTexture: () => undefined });
  };
}

/**
 * A street that is put aside while he is in a room, and comes back: its shapes and pictures leave the graphics chip, and only that. Who stands
 * in it, what its day tells it and the numbers of its things stay. (Cleared away as if for good, Hoops Street came back without its people.)
 * The next picture of it brings all of it up again.
 */
export function offChip(trash: readonly { dispose(): void }[], scene: THREE.Object3D): void {
  const all = new Set<{ dispose(): void }>(trash.filter((o) => (o as { isBufferGeometry?: boolean }).isBufferGeometry || (o as { isTexture?: boolean }).isTexture));
  scene.traverse((o) => void ((o as THREE.Mesh).isMesh && all.add((o as THREE.Mesh).geometry)));
  for (const o of all) o.dispose();
}

/**
 * A street is thrown away. `stay`: its materials are kept (with the last of a kind its shader would go, to be worked out
 * again for the next street), but they let go of its pictures. The renderer remembers every one of them, and each held
 * what was painted for its whole street, about 45 MB, one more for every street ever thrown away.
 * `scene`: every shape standing in it goes too, listed or not: the renderer keeps the numbers of each one it has drawn until
 * that shape says it is thrown away. (One still wanted elsewhere is simply sent up again.)
 */
export function throwOut(trash: { dispose(): void }[], stay: boolean, scene?: THREE.Object3D): void {
  scene?.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isMesh || (o as THREE.Points).isPoints || (o as THREE.Line).isLine) m.geometry.dispose();
    if (m.isSkinnedMesh) m.skeleton.dispose();
  });
  const dead = new Set<unknown>(trash.filter((o) => (o as { isTexture?: boolean }).isTexture));
  for (const o of trash) {
    const m = o as { isMaterial?: boolean; uniforms?: Record<string, { value: unknown }>; dispose(): void };
    if (!stay || !m.isMaterial) o.dispose();
    else for (const u of Object.values(m.uniforms ?? {})) if (dead.has(u.value)) u.value = null;
  }
}
