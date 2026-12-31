/**
 * City · SOLE DOCTOR from the inside: your own pair on the bench, turning slowly, two rows of colours and "Put them on". Opened from Hoops Street
 * (hoops.ts) and fetched only then. The pair is your player from the ankles down, as THE SHOE WALL's pictures are made. The rules: sole.ts.
 */
import * as THREE from "three";
import { keepOutfit, myOutfit } from "@/components/park/clothes/mine";
import { gearOfOutfit, loadPrints, loadStreet, piecesOf, withPaint, type Outfit } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, BI, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { roomSound } from "@/components/rebuild/gameday/audio/rooms";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { cityYou } from "./city-you";
import { OUT, OUT_CSS } from "./out";
import { forgetful, roomCover, roomShaders } from "./room-ready";
import { COLOURS, DOCTOR_SAYS, laced, paintLace, paintSole } from "./sole";
import { town } from "./town";

export async function soleRoom(host: HTMLElement, out: () => void, night = false): Promise<void> {
  const shell = host.appendChild(document.createElement("div"));
  shell.style.cssText = "position:fixed;inset:0;z-index:30;background:#2a1f1c;overflow:hidden;touch-action:manipulation";
  const cover = roomCover(shell, "SOLE DOCTOR");
  const r = new THREE.WebGLRenderer({ canvas: shell.appendChild(Object.assign(document.createElement("canvas"), { style: "display:block" })) as HTMLCanvasElement, antialias: true });
  r.debug.checkShaderErrors = false;
  r.localClippingEnabled = true;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const forget = forgetful(r);
  const things: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(o: T): T => (things.push(o), o);
  let man: { meshes: THREE.Object3D[]; dispose(): void } | null = null;
  let shut = false;
  const close = () => {
    if (shut) return;
    shut = true;
    r.setAnimationLoop(null);
    removeEventListener("resize", fit);
    shell.remove();
    man?.dispose();
    for (const t of things) t.dispose();
    r.dispose();
    r.forceContextLoss();
    forget();
  };

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(night ? "#2a1f1c" : "#4a3428");
  const lamp = new THREE.DirectionalLight("#ffd9a0", 2.6);
  lamp.position.set(2, 6, 4);
  scene.add(lamp, new THREE.HemisphereLight("#fff1d8", "#5a3a2a", 1.1));
  const block = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w, h, d)), keep(new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })));
    m.position.set(x, y, z);
    scene.add(m);
    return m;
  };
  // The bench, its back board with three lasts on a shelf, and the lamp over it.
  block(4.6, 0.3, 2.4, "#8a5a34", 0, -0.16, 0);
  block(5.4, 2.6, 0.12, "#3a2a22", 0, 1.1, -1.5);
  block(4, 0.1, 0.5, "#8a5a34", 0, 1.25, -1.2);
  for (const x of [-1.2, 0, 1.2]) block(0.34, 0.26, 0.7, "#d9b98a", x, 1.43, -1.15);
  block(0.04, 1.6, 0.04, "#14161b", 0, 3.1, -0.4);
  block(1.1, 0.24, 0.6, "#e8a23c", 0, 2.3, -0.4);
  const turn = new THREE.Group();
  scene.add(turn);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  function fit() {
    const [w, h] = [innerWidth, innerHeight];
    r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
    r.setSize(w, h);
    cam.aspect = w / h;
    // (Upright the colours take the lower part: the bench sits in the upper.)
    cam.setViewOffset(w, h, 0, w > h ? 0 : h * 0.13, w, h);
    // (The whole pair is in the picture however it is turned: about 2.6 feet of bench from side to side.)
    const far = Math.max(6.2, 5 / cam.aspect);
    cam.position.set(0, 0.22 + far * 0.28, far);
    cam.lookAt(0, 0.22, 0);
    cam.updateProjectionMatrix();
  }
  fit();
  addEventListener("resize", fit);

  let wear: Outfit, num: string, ht: number, wt: number, look: Awaited<ReturnType<typeof cityYou>>["look"];
  try {
    const you = await cityYou();
    [wear, num, ht, wt, look] = [you.wear, you.num, you.ht, you.wt, you.look];
    await Promise.all([loadAthletes("nba"), loadHero(1), loadInk(), loadStreet(1, piecesOf(wear)).then(loadPrints)]);
  } catch (e) {
    close();
    throw e;
  }
  const ap = appearanceOf({ id: "city-you", ht, wt, ...(look ? { look } : {}) } as Parameters<typeof appearanceOf>[0]);
  /** His pair as `o` paints it: the man standing, and everything over the ankle cut away. */
  function pair(o: Outfit) {
    const a = new Athlete(6.5, ap.build, "arcade", true);
    const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num, name: "", shoe: o.shoe, accent: o.shoeB, sole: o.sole, sock: "#ffffff" };
    const m = withPaint([o], () => makeHero(a, { ap, build: ap.build, gear: gearOfOutfit(o), kit, level: 1, seed: 7 } as Parameters<typeof makeHero>[1]));
    const d = new Drive();
    a.play("i_tall" as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
    for (let k = 0; k < 40; k++) {
      a.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: k === 0, clock: k / 60, seed: 0.3 } as Parameters<Athlete["move"]>[0]);
      a.finish(d, 1 / 60, k === 0);
    }
    // (His feet side by side, as a pair stands in a box: shoe.ts.)
    const ahead = new THREE.Vector3(0, 0, 1);
    a.root.updateMatrixWorld(true);
    for (const [t, f, n] of [[BI.thighp, BI.footp, 1], [BI.thighn, BI.footn, -1]] as const) (a.bones[t]!.rotateOnWorldAxis(ahead, -n * 0.1), a.root.updateMatrixWorld(true), a.bones[f]!.rotateOnWorldAxis(ahead, n * 0.1));
    a.root.updateMatrixWorld(true);
    const at = a.bones[BI.footp]!.getWorldPosition(new THREE.Vector3()).add(a.bones[BI.footn]!.getWorldPosition(new THREE.Vector3())).multiplyScalar(0.5);
    a.root.position.set(-at.x, 0, -at.z - 0.15);
    const top = o.shoes === "hightop" || o.shoes === "boots" ? 0.8 : 0.46;
    const cut = [new THREE.Plane(new THREE.Vector3(0, -1, 0), top)];
    for (const mesh of m.meshes) for (const mat of [(mesh as THREE.Mesh).material].flat()) Object.assign(mat, { side: THREE.DoubleSide, clippingPlanes: cut });
    for (const old of [...turn.children]) turn.remove(old);
    turn.add(a.root);
    man?.dispose();
    man = m as unknown as typeof man;
  }
  const now = { sole: wear!.soleMade ? wear!.sole : null, lace: wear!.lace ?? null } as { sole: string | null; lace: string | null };
  const painted = (o: Outfit) => paintLace(paintSole(o, now.sole), now.lace);
  pair(painted(wear!));

  // ── the colours ──
  const panel = shell.appendChild(document.createElement("div"));
  panel.style.cssText = "position:absolute;left:0;right:0;bottom:max(12px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:10px;align-items:center;color:#fff;font:700 14px system-ui,sans-serif";
  const chips = (name: "sole" | "lace", title: string) => {
    const row = panel.appendChild(document.createElement("div"));
    row.style.cssText = "display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:8px;max-width:340px;padding:0 8px";
    const head = row.appendChild(document.createElement("div"));
    head.textContent = title;
    head.style.cssText = "width:100%;text-align:center;letter-spacing:.08em";
    const all: [string | null, HTMLButtonElement][] = [];
    const mark = () => all.forEach(([c, b]) => ((b.style.outline = c === now[name] ? "3px solid #fff" : "1px solid rgba(255,255,255,.35)"), b.setAttribute("aria-pressed", String(c === now[name]))));
    for (const c of [null, ...COLOURS]) {
      const b = row.appendChild(document.createElement("button"));
      b.style.cssText = `height:44px;min-width:44px;border:0;border-radius:22px;outline-offset:2px;touch-action:manipulation;${c ? `width:44px;background:${c}` : "padding:0 12px;background:#14161b;color:#fff;font:700 13px system-ui,sans-serif"}`;
      if (c) b.setAttribute("aria-label", `${title.toLowerCase()} ${c}`);
      else b.textContent = "As made";
      b.onclick = () => {
        now[name] = c;
        mark();
        roomSound("shoeOn");
        pair(painted(wear!));
      };
      all.push([c, b]);
    }
    mark();
  };
  chips("sole", "SOLES");
  if (laced(wear!)) chips("lace", "LACES");
  const done = panel.appendChild(document.createElement("button"));
  done.textContent = "Put them on";
  done.style.cssText = "height:56px;min-width:220px;border:0;border-radius:16px;background:#f0b84a;color:#20242c;font:800 20px system-ui,sans-serif;touch-action:manipulation";
  const leave = shell.appendChild(document.createElement("button"));
  leave.style.cssText = OUT_CSS;
  leave.textContent = OUT;
  /** Out without putting them on: nothing changes. */
  leave.onclick = () => (close(), out());
  let front = false;
  done.onclick = () => {
    front = true;
    panel.style.display = leave.style.display = "none";
    const says = shell.appendChild(document.createElement("div"));
    says.style.cssText = "position:absolute;left:16px;right:16px;bottom:18%;padding:14px;border-radius:14px;background:#fffdf6;color:#1b2740;text-align:center;font:800 18px system-ui,sans-serif";
    says.textContent = DOCTOR_SAYS[Math.floor(Math.random() * DOCTOR_SAYS.length)]!;
    // (Kept in the closet first: a phone that cuts off here has them on the next time.)
    keepOutfit(painted(myOutfit()));
    const dressed = town.shoes?.(painted);
    void Promise.all([dressed, new Promise((ok) => setTimeout(ok, 1400))]).catch(() => undefined).finally(() => (close(), out()));
  };

  await roomShaders(r, scene, cam, false);
  cover.gone();
  let last = performance.now();
  r.setAnimationLoop((t: number) => {
    const dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
    last = t;
    turn.rotation.y = front ? 0 : turn.rotation.y + dt * 0.6;
    r.render(scene, cam);
  });
}
