/**
 * LiveCard — a Player Card or Set Card drawn by the GPU renderer and lit live.
 *
 * Tilt comes from the phone's gyroscope when allowed, a finger drag otherwise,
 * and a slow idle sway when neither. Flash moments fire when a tilt crosses a
 * sweet spot (odds climb with the tier); Diamond and Eclipse get an idle light
 * sweep. `levelUp` plays the crack–shatter–crystallize reveal from the old tier
 * to the new one. `still` renders once (binders, grids, exports) and costs
 * nothing afterwards. Without WebGL the 2D painters in card-art.ts take over.
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { CARD_H, CARD_W, paintCard, paintSetCard, type CardArtSpec, type SetCardArtSpec } from "@/lib/card-art";
import { drawExpansion, drawExpansionLab, drawFoil, drawFoilLab, drawGem, expansionMode, glSupported, livePixels, STILL_TILT, type LabFinish } from "@/lib/card-gl";
import { drawFace, outlineCss, playerCardFace, ready, setCardFace, type Frame4 } from "@/lib/card4";
import { drawSetPrint3, SET_PATTERN, setMasks3 } from "@/lib/card-print3";
import { ART3, FROM_LIVE3, STOCK3 } from "@/lib/finish3";
import { useCards3 } from "./use-cards3";
import { useCards4 } from "./use-cards4";
import { cards4On } from "@/lib/cards4";
import { BULBS_UV, shiftHue } from "@/lib/card-print-types";
import { FLASH_SPOTS, FOILS, IDLE_SWEEP_EVERY, LEVEL_UP, levelUpFrame, MATERIAL_KIND_INDEX, MATERIALS, type Material } from "@/lib/card-materials";
import { drawPlayerOverlay, drawSetBack, PLAYER_CUT, playerMask, setMasks, teamStripes, drawSetPrint } from "@/lib/card-print";
import { buzz } from "@/lib/card-sound";
import { crackle, facet, glints, riser, shatter, tierLand } from "@/lib/card-sound3";
import { TIER_LABEL, type CardTier } from "@/lib/cards";
import { cardPrefs, gyroOn, gyroTilt, useCardPrefs, useGyro } from "./card-motion";
import { useReducedMotion } from "./card-art-view";

export type LiveCardProps =
  | { kind: "player"; spec: CardArtSpec; levelUp?: { from: CardTier; token: number; onDone?: () => void } | undefined }
  | { kind: "set"; spec: SetCardArtSpec; owner?: string | undefined; flipped?: boolean | undefined };

type Common = {
  width?: number;
  /** Live lighting and tilt. Off = one still render. */
  interactive?: boolean;
  className?: string;
  style?: CSSProperties | undefined;
  /** Drawn over the card (links, badges). */
  children?: ReactNode;
  /** Play the short arrival pop. */
  reveal?: boolean;
  ariaLabel?: string;
};

const CLIP_OCTO = `polygon(${(PLAYER_CUT / CARD_W) * 100}% 0,${100 - (PLAYER_CUT / CARD_W) * 100}% 0,100% ${(PLAYER_CUT / CARD_H) * 100}%,100% ${100 - (PLAYER_CUT / CARD_H) * 100}%,${100 - (PLAYER_CUT / CARD_W) * 100}% 100%,${(PLAYER_CUT / CARD_W) * 100}% 100%,0 ${100 - (PLAYER_CUT / CARD_H) * 100}%,0 ${(PLAYER_CUT / CARD_H) * 100}%)`;

function useVisible(ref: React.RefObject<HTMLElement | null>) {
  const [vis, setVis] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => setVis(es.some((e) => e.isIntersecting)), { threshold: 0.05 });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return vis;
}

/** Up to this many cards animate at once; the rest render still until one leaves. */
const MAX_LIVE = 3;
let liveCount = 0;

/** True once the element is within a couple of screens of the viewport; false again when it's far away. */
function useNear(ref: React.RefObject<HTMLElement | null>, on: boolean) {
  const [near, setNear] = useState(!on || typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (!on || !el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((es) => setNear(es.some((e) => e.isIntersecting)), { rootMargin: "900px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, on]);
  return near;
}

/**
 * Still cards (binder and grid thumbnails) are only drawn while they're near the screen.
 * A big binder used to draw every card the moment it opened — hundreds of canvases and
 * full-size prints at once — which ran phones out of memory and closed the app.
 */
export function LiveCard(props: LiveCardProps & Common) {
  const lazy = props.interactive === false && !props.reveal;
  const holder = useRef<HTMLDivElement>(null);
  const near = useNear(holder, lazy);
  if (!lazy) return <LiveCardInner {...props} />;
  const w = props.width ?? 260;
  if (near) return <div ref={holder} className={`w-full ${props.className ?? ""}`} style={{ maxWidth: w, ...props.style }}><LiveCardInner {...props} className="" style={undefined} /></div>;
  return (
    <div ref={holder} className={`w-full ${props.className ?? ""}`} style={{ maxWidth: w, ...props.style }}>
      <div aria-hidden className="w-full bg-surface-2" style={{ aspectRatio: "1000 / 1400", borderRadius: props.kind === "set" ? w * 0.056 : 0, clipPath: props.kind === "player" ? CLIP_OCTO : undefined }} />
    </div>
  );
}

function LiveCardInner(props: LiveCardProps & Common) {
  const { width = 260, interactive = true, className = "", style, children, reveal = false } = props;
  const wrapRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const glRef = useRef<HTMLCanvasElement>(null);
  const uiRef = useRef<HTMLCanvasElement>(null);
  const backRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const [prefs] = useCardPrefs();
  const [gl] = useState(() => glSupported());
  const visible = useVisible(wrapRef);
  const live = gl && interactive && !reduced && prefs.motion && visible;
  // Cards 3.0: Set Cards print and shine with the 3.0 look (inserts keep their own art).
  const cards3 = useCards3();
  const v3 = cards3 && props.kind === "set" && (!props.spec.cardType || props.spec.cardType === "base");
  useGyro(live);
  const specKey = JSON.stringify(props.kind === "player" ? props.spec : [props.spec, props.owner]);
  const flipped = props.kind === "set" ? !!props.flipped : false;
  const [lvDom, setLvDom] = useState<{ spin: number; stamp: string | null; glow: string } | null>(null);
  const [wave, setWave] = useState(0);
  const [flashScreen, setFlashScreen] = useState(0);
  const lvToken = useRef(0);
  const on4 = useCards4();
  const [is4, setIs4] = useState(() => gl && cards4On());
  const is4Ref = useRef(is4);
  const setNew = (on: boolean) => { if (is4Ref.current !== on) { is4Ref.current = on; setIs4(on); } };

  // Static overlay for the Player Card (hallmarks, name, stats) and the Set Card back.
  // Drawn at the card's on-screen resolution (a full 1000×1400 canvas per thumbnail ran
  // phones out of canvas memory and blanked the screen), and the back only once flipped.
  useEffect(() => {
    if (!gl) return;
    const [ow, oh] = livePixels(width);
    const ui = uiRef.current;
    if (props.kind === "player" && ui) {
      ui.width = ow; ui.height = oh;
      const g = ui.getContext("2d");
      if (g) { g.setTransform(ow / CARD_W, 0, 0, oh / CARD_H, 0, 0); g.clearRect(0, 0, CARD_W, CARD_H); drawPlayerOverlay(g, props.spec); }
    }
    const back = backRef.current;
    if (props.kind === "set" && back) {
      if (!flipped) { back.width = 1; back.height = 1; return; }
      back.width = ow; back.height = oh;
      const g = back.getContext("2d");
      if (g) { g.setTransform(ow / CARD_W, 0, 0, oh / CARD_H, 0, 0); g.clearRect(0, 0, CARD_W, CARD_H); drawSetBack(g, props.spec, props.owner); }
    }
  }, [specKey, gl, width, flipped]); // eslint-disable-line react-hooks/exhaustive-deps

  // Textures are keyed by what they depend on, so a jersey or finish change rebuilds them.
  const keys = useMemo(() => {
    if (props.kind === "player") return { mask: `pm:${props.spec.jersey}:${props.spec.name}` };
    const s = props.spec;
    const res = width < 200 ? ":s" : "";
    const p3 = v3 ? "3" : "";
    return { print: `sp${p3}:${specKey}${res}`, masks: `sm${p3}:${s.jersey}:${s.name}:${s.finish}:${s.stamps.join(",")}:${s.cardType ?? "base"}:${s.bigValue ?? ""}:${s.partnerJersey ?? ""}:${s.headline ?? ""}${res}` };
  }, [specKey, width < 200, v3]); // eslint-disable-line react-hooks/exhaustive-deps
  const small = width < 200;

  // The render loop (or the one still render).
  useEffect(() => {
    const target = glRef.current;
    if (!target) return;
    if (!gl) {
      // 2D fallback.
      if (props.kind === "player") void paintCard(target, props.spec, width);
      else void paintSetCard(target, props.spec, width);
      return;
    }
    let [pw, ph] = livePixels(width);
    // a phone that can't keep up gets slightly softer live cards instead of a slow screen
    let slow = 0, eased = 0;
    const pace = (ms: number) => { if (!on4) return; slow = slow * 0.95 + (ms > 26 ? 0.05 : 0); if (slow > 0.6 && eased < 2 && pw > 300) { eased += 1; slow = 0; pw = Math.max(300, Math.round(pw * 0.78)); ph = Math.round(pw * 1.4); } };
    const state = { tilt: { x: 0, y: 0 }, vel: { x: 0, y: 0 }, target: { x: 0, y: 0 }, dragging: false, flash: 0, flashUV: [0.5, 0.5] as [number, number], lastFlash: -9, armed: FLASH_SPOTS.map(() => true), sweep: -1, nextSweep: 6 + Math.random() * 4, lv: null as null | { t0: number; from: Material; fired: Set<string> } };
    const t0 = performance.now();
    let last = t0;
    let raf = 0;
    let stopped = false;
    // Cards 4: the sculpted look. Nothing is drawn while its art is on the way; the earlier look steps in only if it can't come.
    const face4 = props.kind === "player" ? playerCardFace(props.spec) : setCardFace(props.spec);
    const from4 = props.kind === "player" && props.levelUp ? playerCardFace(props.spec, props.levelUp.from) : null;
    const draw4 = (f: typeof face4, time: number, level?: Frame4["level"]): boolean => {
      const r = drawFace(target, pw, ph, f, { tilt: [state.tilt.x, state.tilt.y], time, sweep: state.sweep, flash: state.flash, flashUV: [state.flashUV[0], 1 - state.flashUV[1]], level });
      if (uiRef.current) uiRef.current.style.display = r === false ? "" : "none";
      setNew(r !== false);
      return r !== false;
    };

    const drawPlayer = (spec: CardArtSpec, mat: Material, time: number, lvF: ReturnType<typeof levelUpFrame> | null) => {
      if (draw4(lvF && !lvF.nextMaterial && from4 ? from4 : face4, time, lvF ? { charge: lvF.charge, crack: lvF.crack, shatter: lvF.shatter, burst: lvF.burst, void: lvF.void, grow: lvF.grow } : undefined)) return;
      const [teamA, teamB] = teamStripes(spec);
      drawGem(target, pw, ph, {
        material: mat,
        tilt: [state.tilt.x, state.tilt.y],
        time,
        mint: spec.mint === 1,
        teamA, teamB,
        flash: state.flash,
        flashUV: state.flashUV,
        sweep: state.sweep,
        level: lvF ? { charge: lvF.charge, crack: lvF.crack, shatter: lvF.shatter, burst: lvF.burst, void: lvF.void, grow: lvF.grow } : undefined,
      }, keys.mask!, () => playerMask(spec));
    };
    // Thumbnails get half-resolution textures: a quarter of the memory, no visible difference at that size.
    const printTex = (spec: SetCardArtSpec) => {
      const full = document.createElement("canvas"); full.width = CARD_W; full.height = CARD_H;
      (v3 && spec.finish !== "black" ? drawSetPrint3 : drawSetPrint)(full.getContext("2d")!, spec);
      if (!small) return full;
      const half = document.createElement("canvas"); half.width = CARD_W / 2; half.height = CARD_H / 2;
      half.getContext("2d")!.drawImage(full, 0, 0, CARD_W / 2, CARD_H / 2);
      full.width = 1; full.height = 1;
      return half;
    };
    const maskTex = (spec: SetCardArtSpec) => {
      const m = v3 && spec.finish !== "black" ? setMasks3(spec) : setMasks(spec);
      if (!small) return m;
      const w = m.width / 2, h = m.height / 2, out = new Uint8Array(w * h * 4);
      for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
        const o = (y * w + x) * 4, i0 = ((y * 2) * m.width + x * 2) * 4, i1 = i0 + m.width * 4;
        for (let c = 0; c < 4; c += 1) out[o + c] = (m.data[i0 + c]! + m.data[i0 + 4 + c]! + m.data[i1 + c]! + m.data[i1 + 4 + c]!) >> 2;
      }
      return { width: w, height: h, data: out };
    };
    const drawSet = (spec: SetCardArtSpec, time: number) => {
      if (draw4(face4, time)) return;
      if (v3) {
        const f3 = FROM_LIVE3[spec.finish];
        const team = /^#?[0-9a-f]{6}$/i.test(spec.teamColor ?? "") ? (spec.teamColor!.startsWith("#") ? spec.teamColor! : `#${spec.teamColor}`) : "#2f6fd6";
        if (ART3.has(f3)) {
          const x3 = expansionMode(spec.finish, "base");
          if (x3) { drawExpansionLab(target, pw, ph, { ...x3, tilt: [state.tilt.x, state.tilt.y], time, sweep: state.sweep, team, team2: shiftHue(team, 35, -0.08), bulbs: BULBS_UV }, keys.print!, () => printTex(spec), keys.masks!, () => maskTex(spec)); return; }
        }
        if (drawFoilLab(target, pw, ph, { finish: f3 as LabFinish, tilt: [state.tilt.x, state.tilt.y], time, team, pattern: SET_PATTERN[spec.design] }, keys.print!, () => printTex(spec), keys.masks!, () => maskTex(spec))) return;
      }
      const x = expansionMode(spec.finish, spec.cardType);
      if (x) {
        const team = /^#?[0-9a-f]{6}$/i.test(spec.teamColor ?? "") ? (spec.teamColor!.startsWith("#") ? spec.teamColor! : `#${spec.teamColor}`) : "#2f6fd6";
        drawExpansion(target, pw, ph, { ...x, tilt: [state.tilt.x, state.tilt.y], time, sweep: state.sweep, team, team2: shiftHue(team, 35, -0.08), bulbs: BULBS_UV }, keys.print!, () => printTex(spec), keys.masks!, () => maskTex(spec));
        return;
      }
      drawFoil(target, pw, ph, { finish: FOILS[spec.finish].index, tilt: [state.tilt.x, state.tilt.y], time, sweep: state.sweep }, keys.print!, () => printTex(spec), keys.masks!, () => maskTex(spec));
    };

    // A level-up always gets its own animation, even when three other cards are already moving.
    if (!live || (liveCount >= MAX_LIVE && !(props.kind === "player" && props.levelUp))) {
      state.tilt = { x: STILL_TILT[0], y: STILL_TILT[1] };
      const once = () => { if (stopped) return; if (props.kind === "player") drawPlayer(props.spec, MATERIALS[props.spec.tier], on4 ? 1.5 : 0, null); else drawSet(props.spec, on4 ? 1.5 : 0); };
      once();
      if (on4) void ready(face4, pw).then(once);
      return () => { stopped = true; };
    }

    liveCount += 1;
    const mat = props.kind === "player" ? MATERIALS[props.spec.tier] : null;
    const el = tiltRef.current;

    const frame = (now: number) => {
      if (stopped) return;
      if (document.hidden) { last = now; raf = requestAnimationFrame(frame); return; }
      pace(now - last);
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const time = (now - t0) / 1000;
      // Where the card wants to point: finger, gyro, or the idle sway.
      if (!state.dragging) {
        if (gyroOn()) { const g = gyroTilt(); state.target.x = g.x; state.target.y = g.y; }
        else { state.target.x = Math.sin(time * 0.45) * 0.5 + Math.sin(time * 1.1) * 0.08; state.target.y = Math.cos(time * 0.37) * 0.38; }
      }
      const k = state.dragging ? 60 : 22, c = 2 * Math.sqrt(k);
      state.vel.x += (k * (state.target.x - state.tilt.x) - c * state.vel.x) * dt;
      state.vel.y += (k * (state.target.y - state.tilt.y) - c * state.vel.y) * dt;
      state.tilt.x += state.vel.x * dt; state.tilt.y += state.vel.y * dt;
      const speed = Math.hypot(state.vel.x, state.vel.y);

      // Level-up timeline.
      let lvF: ReturnType<typeof levelUpFrame> | null = null;
      let drawMat = mat;
      if (props.kind === "player" && props.levelUp && !state.lv && lvToken.current !== props.levelUp.token) {
        lvToken.current = props.levelUp.token;
        state.lv = { t0: now, from: MATERIALS[props.levelUp.from], fired: new Set() };
        riser(LEVEL_UP.crack, 0.9); buzz([15, 40, 15, 40, 25]);
      }
      if (state.lv && props.kind === "player") {
        const t = (now - state.lv.t0) / 1000;
        lvF = levelUpFrame(t);
        drawMat = lvF.nextMaterial ? mat : state.lv.from;
        const fire = (key: string, fn: () => void) => { if (!state.lv!.fired.has(key)) { state.lv!.fired.add(key); fn(); } };
        if (t >= LEVEL_UP.charge && t < LEVEL_UP.crack) { const k2 = Math.floor(((t - LEVEL_UP.charge) / (LEVEL_UP.crack - LEVEL_UP.charge)) * 5); fire(`crack${k2}`, () => crackle(k2)); }
        if (t >= LEVEL_UP.crack) fire("burst", () => { shatter(); buzz(60); setWave((n) => n + 1); setFlashScreen((n) => n + 1); });
        if (lvF.nextMaterial) fire("switch", () => { glints(4); });
        if (t >= LEVEL_UP.grow) fire("land", () => { tierLand(MATERIAL_KIND_INDEX[mat!.kind]); buzz([20, 30, 40]); state.flash = 1; state.flashUV = [0.5, 0.42]; setLvDom({ spin: 1, stamp: TIER_LABEL[props.spec.tier], glow: mat!.glow }); });
        if (lvF.done) { state.lv = null; setLvDom(null); props.levelUp?.onDone?.(); }
        else if (el) {
          const jx = (Math.random() - 0.5) * lvF.jitter * 6, jy = (Math.random() - 0.5) * lvF.jitter * 6;
          const settle = Math.max(0, 1 - t / LEVEL_UP.charge);
          el.style.transform = `translate(${jx}px,${jy}px) rotateY(${state.tilt.x * 20 * settle + lvF.spin * 360}deg) rotateX(${-state.tilt.y * 16 * settle}deg) scale(${1 + lvF.charge * 0.03 - lvF.burst * 0.02})`;
        }
      } else if (el) {
        el.style.transform = `rotateY(${state.tilt.x * 20 + (flipped ? 180 : 0)}deg) rotateX(${-state.tilt.y * 16}deg)`;
        // the clear coat catches the light as the card turns
        el.style.setProperty("--ga", `${(100 + state.tilt.x * 55 - state.tilt.y * 25).toFixed(1)}deg`);
        el.style.setProperty("--gp", `${(50 + state.tilt.x * 38).toFixed(1)}%`);
      }

      // Flash moments and idle sweeps.
      if (!state.lv && mat) {
        FLASH_SPOTS.forEach((s, i) => {
          const d = Math.hypot(state.tilt.x - s[0], state.tilt.y - s[1]);
          if (d < 0.05) {
            if (state.armed[i] && speed > 0.08 && time - state.lastFlash > 0.55 && Math.random() < mat.flash) {
              state.flash = 1; state.lastFlash = time; state.armed[i] = false;
              state.flashUV = [0.5 + s[0] * 0.32 + (Math.random() - 0.5) * 0.12, 0.5 + s[1] * 0.26 + (Math.random() - 0.5) * 0.12];
              facet(0.8);
            }
          } else if (d > 0.14) state.armed[i] = true;
        });
        if (mat.idle && !state.dragging && time > state.nextSweep) { state.sweep = 0; state.nextSweep = time + IDLE_SWEEP_EVERY[0] + Math.random() * (IDLE_SWEEP_EVERY[1] - IDLE_SWEEP_EVERY[0]); }
      }
      state.flash *= Math.exp(-dt * 7.5);
      if (state.sweep >= 0) { state.sweep += dt / 1.4; if (state.sweep > 1.3) state.sweep = -1; }

      if (props.kind === "player") drawPlayer(props.spec, drawMat!, time, lvF);
      else if (!flipped) drawSet(props.spec, time);
      if (uiRef.current && props.kind === "player") uiRef.current.style.opacity = lvF ? String(lvF.shatter > 0 ? 1 - lvF.shatter : lvF.grow >= 0 ? Math.min(1, lvF.grow * 1.2) : lvF.crack > 0 ? 1 - lvF.crack * 0.6 : 1) : "1";
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // Finger tilt.
    const stage = wrapRef.current;
    let sx = 0, sy = 0, bx = 0, by = 0;
    const down = (e: PointerEvent) => { state.dragging = true; sx = e.clientX; sy = e.clientY; bx = state.tilt.x; by = state.tilt.y; try { stage?.setPointerCapture(e.pointerId); } catch { /* ok */ } };
    const move = (e: PointerEvent) => { if (!state.dragging || !stage) return; const r = stage.getBoundingClientRect(); state.target.x = Math.max(-1, Math.min(1, bx + ((e.clientX - sx) / r.width) * 2.2)); state.target.y = Math.max(-1, Math.min(1, by - ((e.clientY - sy) / r.height) * 2.2)); };
    const up = () => { state.dragging = false; };
    stage?.addEventListener("pointerdown", down);
    stage?.addEventListener("pointermove", move);
    stage?.addEventListener("pointerup", up);
    stage?.addEventListener("pointercancel", up);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      liveCount -= 1;
      stage?.removeEventListener("pointerdown", down);
      stage?.removeEventListener("pointermove", move);
      stage?.removeEventListener("pointerup", up);
      stage?.removeEventListener("pointercancel", up);
    };
  }, [specKey, width, live, gl, flipped, v3, on4, props.kind === "player" ? props.levelUp?.token : 0]); // eslint-disable-line react-hooks/exhaustive-deps

  // Give the canvas memory back as soon as the card leaves (iOS holds it until the canvas is shrunk).
  useEffect(() => {
    const canvases = [glRef.current, uiRef.current, backRef.current];
    return () => { for (const c of canvases) if (c) { c.width = 1; c.height = 1; } };
  }, []);

  const isPlayer = props.kind === "player";
  /** Player Cards show their material on the edge (bronze, gold, emerald…) when tilted. */
  const edgeMat = props.kind === "player" ? MATERIALS[props.spec.tier] : null;
  const glow = isPlayer ? MATERIALS[props.spec.tier].glow : FOILS[props.spec.finish].glow;
  const label = props.ariaLabel ?? (isPlayer ? `${props.spec.name} ${TIER_LABEL[props.spec.tier]} card` : `${props.spec.name} ${FOILS[props.spec.finish].name} ${props.spec.setName} card`);
  const cut = is4 ? outlineCss(props.kind === "player" ? playerCardFace(props.spec) : setCardFace(props.spec), width) : null;
  const radius = cut ? cut.borderRadius : isPlayer ? 0 : width * 0.056;
  const clip = cut ? cut.clipPath : isPlayer ? CLIP_OCTO : undefined;
  // The card's edge shows its stock (white, black or gold) like a real card; Player Cards keep their dark body.
  const stock = isPlayer ? null : STOCK3[props.spec.finish];
  const edge = is4 && props.kind === "set" ? [setCardFace(props.spec).look.trim[0], setCardFace(props.spec).look.front[0]] : stock === "white" ? ["#ece7d9", "#cfc8b6"] : stock === "gold" ? ["#e9c86a", "#a67c1f"] : ["#1b1c22", "#2c2d35"];
  const shadow = width >= 140
    ? `drop-shadow(0 ${(width * 0.018).toFixed(1)}px ${(width * 0.022).toFixed(1)}px rgba(0,0,0,0.55)) drop-shadow(0 ${(width * 0.07).toFixed(1)}px ${(width * 0.11).toFixed(1)}px rgba(0,0,0,0.45))`
    : `drop-shadow(0 ${(width * 0.03).toFixed(1)}px ${(width * 0.05).toFixed(1)}px rgba(0,0,0,0.55))`;

  return (
    <div className={`w-full ${reveal && !reduced ? "animate-[cardReveal_900ms_cubic-bezier(.2,.8,.2,1)_both]" : ""} ${className}`} style={{ maxWidth: width, ...style }}>
      <div ref={wrapRef} className="relative select-none" style={{ width: "100%", aspectRatio: "1000 / 1400", touchAction: live ? "none" : undefined }}>
        {/* The shadow and perspective live on this box: a filter on the 3D layer itself would flatten it and show the back through the front. */}
        <div className="absolute inset-0" style={{ perspective: 1400, filter: shadow }}>
        <div ref={tiltRef} className="absolute inset-0" style={{ transformStyle: "preserve-3d", willChange: live ? "transform" : undefined, transform: flipped ? "rotateY(180deg)" : undefined, transition: live ? undefined : "transform 400ms ease" }}>
          {/* Thin body behind the face, so the card has an edge when tilted. */}
          {gl && live && (isPlayer ? [9, 6, 3] : [7.5, 6, 4.5, 3, 1.5]).map((z, i) => (
            <div key={z} aria-hidden className="absolute inset-0" style={{ transform: `translateZ(-${z}px)`, background: edgeMat ? (i === 1 ? edgeMat.mid : edgeMat.dark) : edge[i % 2], borderRadius: radius, clipPath: clip, backfaceVisibility: "hidden" }} />
          ))}
          <canvas ref={glRef} className="absolute inset-0 block h-full w-full" role="img" aria-label={label} style={{ borderRadius: radius, clipPath: isPlayer && gl ? clip : undefined, backfaceVisibility: "hidden" }} />
          {isPlayer && gl && <canvas ref={uiRef} aria-hidden className="pointer-events-none absolute inset-0 block h-full w-full" style={{ clipPath: CLIP_OCTO, backfaceVisibility: "hidden" }} />}
          {!isPlayer && gl && live && !flipped && !is4 && (
            <div aria-hidden className="pointer-events-none absolute inset-0" style={{ borderRadius: radius, backfaceVisibility: "hidden", mixBlendMode: "screen", background: "linear-gradient(var(--ga, 110deg), rgba(255,255,255,0) calc(var(--gp, 50%) - 18%), rgba(255,255,255,0.16) var(--gp, 50%), rgba(255,255,255,0) calc(var(--gp, 50%) + 18%))" }} />
          )}
          {!isPlayer && gl && <canvas ref={backRef} aria-hidden className="absolute inset-0 block h-full w-full" style={{ borderRadius: radius, transform: "rotateY(180deg) translateZ(1px)", backfaceVisibility: "hidden" }} />}
          {children}
        </div>
        </div>
        {/* Level-up: shockwave, screen flash, tier stamp. */}
        {wave > 0 && <span key={`w${wave}`} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 animate-[cardShockwave_900ms_cubic-bezier(.1,.7,.2,1)_forwards]" style={{ borderColor: glow }} />}
        {flashScreen > 0 && <span key={`f${flashScreen}`} aria-hidden className="pointer-events-none fixed inset-0 z-50 bg-white animate-[cardWhiteout_600ms_ease-out_forwards]" />}
        {lvDom?.stamp && (
          <div aria-live="polite" className="pointer-events-none absolute inset-x-0 top-[44%] text-center animate-[cardStamp_1600ms_ease-out_forwards]" style={{ color: lvDom.glow, textShadow: `0 0 30px ${lvDom.glow}, 0 0 80px ${lvDom.glow}` }}>
            <p className="font-display text-[clamp(28px,16vw,72px)] uppercase leading-none tracking-[0.25em]">{lvDom.stamp}</p>
            <p className="mt-2 text-[11px] font-medium uppercase tracking-[0.4em] opacity-80">Tier unlocked</p>
          </div>
        )}
      </div>
    </div>
  );
}
