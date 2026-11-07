/**
 * How live cards move and sound on this device: preferences (sound off by
 * default, motion on), one shared gyroscope listener, and the iOS permission tap.
 */
import { useEffect, useState } from "react";
import { setCardSound } from "@/lib/card-sound";

const KEY = "bb.cards.prefs.v1";

export interface CardPrefs {
  /** Sound effects on flashes and level-ups. */
  sound: boolean;
  /** Tilt with the phone, idle sway, flashes. Off = still cards. */
  motion: boolean;
}

const DEFAULT: CardPrefs = { sound: false, motion: true };
let prefs: CardPrefs = DEFAULT;
const listeners = new Set<() => void>();

function load(): CardPrefs {
  if (typeof window === "undefined") return DEFAULT;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULT;
    const p = JSON.parse(raw) as Partial<CardPrefs>;
    return { sound: !!p.sound, motion: p.motion !== false };
  } catch { return DEFAULT; }
}

let loaded = false;
export function cardPrefs(): CardPrefs {
  if (!loaded) { prefs = load(); loaded = true; setCardSound(prefs.sound); }
  return prefs;
}

export function setCardPrefs(next: Partial<CardPrefs>) {
  prefs = { ...cardPrefs(), ...next };
  loaded = true;
  try { window.localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode */ }
  setCardSound(prefs.sound);
  listeners.forEach((l) => l());
}

export function useCardPrefs(): [CardPrefs, (next: Partial<CardPrefs>) => void] {
  const [, bump] = useState(0);
  useEffect(() => { const l = () => bump((n) => n + 1); listeners.add(l); return () => { listeners.delete(l); }; }, []);
  return [cardPrefs(), setCardPrefs];
}

/* ------------------------------------------------------------------ gyro */

type Orient = { x: number; y: number };
const gyro: Orient = { x: 0, y: 0 };
let base: { beta: number; gamma: number } | null = null;
let gyroUsers = 0;
let gyroBound = false;
let gyroSeen = false;
export type GyroState = "unknown" | "needs-tap" | "on" | "unavailable";
let gyroState: GyroState = "unknown";
const gyroListeners = new Set<() => void>();

function onOrient(e: DeviceOrientationEvent) {
  if (e.beta == null || e.gamma == null) return;
  gyroSeen = true;
  if (gyroState !== "on") { gyroState = "on"; gyroListeners.forEach((l) => l()); }
  // Calibrate to however the phone is held when the first card appears.
  if (!base) base = { beta: e.beta, gamma: e.gamma };
  const landscape = typeof screen !== "undefined" && screen.orientation ? screen.orientation.type.startsWith("landscape") : false;
  const dg = (e.gamma - base.gamma) / 28, db = (e.beta - base.beta) / 28;
  const x = landscape ? db : dg, y = landscape ? -dg : -db;
  gyro.x = Math.max(-1, Math.min(1, x));
  gyro.y = Math.max(-1, Math.min(1, y));
}

function bindGyro() {
  if (gyroBound || typeof window === "undefined") return;
  gyroBound = true;
  window.addEventListener("deviceorientation", onOrient, { passive: true });
  // No event within a second means there's no sensor (desktop) or it needs a permission tap (iOS).
  window.setTimeout(() => {
    if (gyroSeen) return;
    const Ctor = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    gyroState = Ctor?.requestPermission ? "needs-tap" : "unavailable";
    gyroListeners.forEach((l) => l());
  }, 1000);
}

/** iOS wants the request inside a tap. Resolves to the new state. */
export async function requestGyro(): Promise<GyroState> {
  try {
    const Ctor = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
    if (Ctor?.requestPermission) {
      const r = await Ctor.requestPermission();
      if (r !== "granted") { gyroState = "unavailable"; gyroListeners.forEach((l) => l()); return gyroState; }
    }
    base = null;
    gyroBound = false;
    window.removeEventListener("deviceorientation", onOrient);
    bindGyro();
    return gyroState;
  } catch { gyroState = "unavailable"; gyroListeners.forEach((l) => l()); return gyroState; }
}

/** Re-zero the tilt to the current hold. */
export function recenterGyro() { base = null; }

/** Current gyro tilt (−1…1), shared by every live card on screen. */
export function gyroTilt(): Orient { return gyro; }

export function useGyro(active: boolean): GyroState {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!active) return;
    gyroUsers += 1;
    bindGyro();
    const l = () => bump((n) => n + 1);
    gyroListeners.add(l);
    return () => { gyroUsers -= 1; gyroListeners.delete(l); };
  }, [active]);
  return gyroState;
}

export function gyroOn() { return gyroState === "on" && gyroUsers > 0; }
