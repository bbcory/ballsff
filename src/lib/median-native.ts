/**
 * Median (native WebView wrapper) integration.
 *
 * Everything here is a no-op in a normal browser and is wrapped in try/catch so
 * the website can never break because of it. We never sniff the user agent:
 * detection goes through the median-js-bridge package (which itself talks to the
 * injected native library) or the injected `window.median` object.
 */

type MedianLike = {
  isNativeApp?: () => boolean;
  onReady?: (cb: () => void) => void;
  statusbar?: { set?: (opts: { overlay?: boolean; style?: string; color?: string }) => void };
  android?: { screen?: { fullScreen?: () => void; normal?: () => void } };
  getPlatform?: () => string;
  platform?: string;
};

declare global {
  interface Window {
    median?: MedianLike;
    gonative?: MedianLike;
    median_library_ready?: () => void;
  }
}

let cachedBridge: MedianLike | null = null;

async function loadBridge(): Promise<MedianLike | null> {
  if (cachedBridge) return cachedBridge;
  try {
    const mod = await import("median-js-bridge");
    const Median = (mod as unknown as { default?: MedianLike }).default ?? (mod as unknown as MedianLike);
    if (Median && typeof Median.isNativeApp === "function") {
      cachedBridge = Median;
      return Median;
    }
  } catch {
    /* package unavailable — fall back to the injected library */
  }
  if (typeof window !== "undefined" && window.median) {
    cachedBridge = window.median;
    return window.median;
  }
  return null;
}

function isAndroid(bridge: MedianLike): boolean {
  try {
    const platform =
      (typeof bridge.getPlatform === "function" ? bridge.getPlatform() : undefined) ??
      bridge.platform ??
      "";
    if (typeof platform === "string" && platform) return platform.toLowerCase().includes("android");
  } catch {
    /* ignore */
  }
  // If the bridge can't tell us, assume the Android screen API is simply absent.
  return typeof bridge.android?.screen?.fullScreen === "function";
}

let nativeBridge: MedianLike | null = null;
let nativeAndroid = false;

export function isNativeApp(): boolean {
  return nativeBridge !== null;
}

/** Edge-to-edge: overlay status bar, Android immersive full screen. */
export function applyFullScreen() {
  const bridge = nativeBridge;
  if (!bridge) return;
  try {
    bridge.statusbar?.set?.({ overlay: true, style: "auto" });
  } catch {
    /* ignore */
  }
  if (!nativeAndroid) return;
  try {
    bridge.android?.screen?.fullScreen?.();
  } catch {
    /* ignore */
  }
}

/** Back to the normal (non-immersive) Android screen — used on form screens. */
export function applyNormalScreen() {
  if (!nativeBridge || !nativeAndroid) return;
  try {
    nativeBridge.android?.screen?.normal?.();
  } catch {
    /* ignore */
  }
}

function markDocument() {
  try {
    const el = document.documentElement;
    el.classList.add("median-native");
    if (nativeAndroid) el.classList.add("median-android");
  } catch {
    /* ignore */
  }
}

let initialized = false;

/** Call once on app load. Resolves to true when running inside the native app. */
export async function initMedianNative(): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (initialized) return isNativeApp();
  initialized = true;

  try {
    const bridge = await loadBridge();
    if (!bridge) return false;

    const start = () => {
      try {
        if (typeof bridge.isNativeApp === "function" && !bridge.isNativeApp()) return;
        nativeBridge = bridge;
        nativeAndroid = isAndroid(bridge);
        markDocument();
        applyFullScreen();
      } catch {
        /* ignore */
      }
    };

    if (typeof bridge.onReady === "function") {
      bridge.onReady(start);
    } else {
      // Injected library path: run when it signals ready, and immediately if
      // window.median already exists.
      const previous = window.median_library_ready;
      window.median_library_ready = () => {
        try {
          previous?.();
        } catch {
          /* ignore */
        }
        start();
      };
      if (window.median) start();
    }
  } catch {
    /* never break the website */
  }
  return isNativeApp();
}

/**
 * Saves an image straight to the phone's photo library inside the native app.
 * Returns false when not in the app (callers fall back to a browser download).
 */
export async function saveImageToPhotos(blob: Blob): Promise<boolean> {
  const bridge = (await loadBridge()) as (MedianLike & { share?: { downloadImage?: (o: { url: string }) => void } }) | null;
  const native = typeof window !== "undefined" && (window.median ?? window.gonative);
  const fn =
    bridge?.share?.downloadImage ??
    (native as { share?: { downloadImage?: (o: { url: string }) => void } } | undefined)?.share?.downloadImage;
  if (!fn || !(bridge?.isNativeApp?.() ?? Boolean(native))) return false;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
  fn({ url: dataUrl });
  return true;
}
