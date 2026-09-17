/**
 * Web push registration via Firebase Cloud Messaging.
 * Safe to call anywhere: returns a status instead of throwing when push is
 * unavailable (not configured, unsupported browser, inside an iframe, denied).
 */
import { initializeApp } from "firebase/app";
import { getMessaging, getToken, isSupported } from "firebase/messaging";

const appId = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] as
  | string
  | undefined;
const vapidKey = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"] as
  | string
  | undefined;

const firebaseConfig = {
  apiKey: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_WEB_API_KEY"] as
    | string
    | undefined,
  projectId: import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_PROJECT_ID"] as
    | string
    | undefined,
  appId,
  messagingSenderId: appId?.split(":")[1] ?? "",
};

export type PushResult =
  | { status: "registered"; token: string; platform: string }
  | {
      status:
        | "not-configured"
        | "unsupported"
        | "open-in-new-tab"
        | "denied"
        | "native-token-unavailable"
        | "registration-failed";
      detail?: string;
    };

export function pushConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      appId &&
      vapidKey &&
      firebaseConfig.messagingSenderId,
  );
}

function tokenFrom(result: unknown): string | null {
  if (typeof result === "string" && result.trim()) return result.trim();
  if (result && typeof result === "object" && "token" in result) {
    const token = (result as { token?: unknown }).token;
    return typeof token === "string" && token.trim() ? token.trim() : null;
  }
  return null;
}

function errorDetail(error: unknown) {
  if (error instanceof Error && error.message) return error.message.slice(0, 180);
  if (error && typeof error === "object" && "error" in error) {
    return String((error as { error: unknown }).error).slice(0, 180);
  }
  return undefined;
}

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
}

async function loadNativeMedian() {
  const { default: Median } = await import("median-js-bridge");
  if (Median.isNativeApp()) return Median;

  // Median injects its phone bridge asynchronously on some cold launches.
  // Wait for that signal rather than accidentally falling through to web push.
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    Median.onReady(finish);
    window.setTimeout(finish, 3000);
  });
  return Median.isNativeApp() ? Median : null;
}

async function nativeCall<T>(promise: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      window.setTimeout(() => reject(new Error(`${label} did not respond from the app build.`)), 8000);
    }),
  ]);
}

/**
 * Same as nativeCall, but a silent no-answer. Older app builds simply never
 * reply to a bridge call they were not built with, so one silent step must not
 * stop the rest of the attempt.
 */
async function nativeTry<T>(promise: Promise<T>, timeoutMs = 6000): Promise<T | null> {
  try {
    return await Promise.race([
      promise,
      new Promise<null>((resolve) => {
        window.setTimeout(() => resolve(null), timeoutMs);
      }),
    ]);
  } catch {
    return null;
  }
}

async function readNativeToken(
  Median: typeof import("median-js-bridge").default,
  registrationResult?: unknown,
) {
  const registeredToken = tokenFrom(registrationResult);
  if (registeredToken) return registeredToken;

  // iOS can report registration success before APNs/FCM has finished handing
  // the token back to the WebView. Give that handoff a few short chances.
  for (const delay of [0, 400, 900, 1600]) {
    if (delay) await wait(delay);
    const token = tokenFrom(await nativeTry(Median.firebaseMessaging.getToken()));
    if (token) return token;
  }
  return null;
}

async function enableNativePush(): Promise<PushResult | null> {
  try {
    const Median = await loadNativeMedian();
    if (!Median) return null;

    // Ask for permission, but keep going when the build stays silent: some
    // builds answer register()/getToken() even though this step is missing.
    const permission = await nativeTry(Median.firebaseMessaging.requestPermission());
    if (permission && !permission.granted && permission.status !== "provisional") {
      return { status: "denied" };
    }

    const registration = await nativeTry(Median.firebaseMessaging.register(), 8000);
    const token = await readNativeToken(Median, registration);

    if (!token) {
      return permission
        ? { status: "native-token-unavailable" }
        : {
            status: "registration-failed",
            detail:
              "This app build has no notification support yet. Turn on Firebase Messaging in Median, add the Firebase iOS/Android setup files, then rebuild and reinstall the app.",
          };
    }

    await Median.firebaseMessaging.setForegroundNotificationsEnabled(true).catch(() => null);
    const platform = await Median.getPlatform().catch(() => "native");
    return {
      status: "registered",
      token,
      platform: platform === "web" ? "native" : platform,
    };
  } catch (error) {
    const detail = errorDetail(error);
    return detail
      ? { status: "registration-failed", detail }
      : { status: "registration-failed" };
  }
}

/** Refresh an already-authorized native token without showing a permission prompt. */
export async function syncNativePush(): Promise<PushResult | null> {
  try {
    const Median = await loadNativeMedian();
    if (!Median) return null;
    const permission = await nativeCall(
      Median.firebaseMessaging.checkPermission(),
      "Notification permission check",
    );
    if (!permission.granted && permission.status !== "provisional") return null;

    const current = await nativeCall(
      Median.firebaseMessaging.getToken(),
      "Notification token check",
    );
    const registration = tokenFrom(current)
      ? current
      : await nativeCall(Median.firebaseMessaging.register(), "Phone registration");
    const token = await readNativeToken(Median, registration);
    if (!token) return null;

    await Median.firebaseMessaging.setForegroundNotificationsEnabled(true).catch(() => null);
    const platform = await Median.getPlatform().catch(() => "native");
    return {
      status: "registered",
      token,
      platform: platform === "web" ? "native" : platform,
    };
  } catch {
    return null;
  }
}

/** Call from a click handler: browsers require a user gesture for permission. */
export async function enablePush(): Promise<PushResult> {
  const nativeResult = await enableNativePush();
  if (nativeResult) return nativeResult;

  if (!pushConfigured() || !vapidKey) return { status: "not-configured" };
  if (!("Notification" in window) || !(await isSupported())) {
    return { status: "unsupported" };
  }
  if (window.top !== window.self) {
    return { status: "open-in-new-tab" };
  }

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (permission !== "granted") return { status: "denied" };

  const query = new URLSearchParams(
    Object.fromEntries(
      Object.entries(firebaseConfig).filter(([, v]) => Boolean(v)),
    ) as Record<string, string>,
  ).toString();
  const serviceWorkerRegistration = await navigator.serviceWorker.register(
    `/firebase-messaging-sw.js?${query}`,
  );
  const apiKey = firebaseConfig.apiKey;
  const projectId = firebaseConfig.projectId;
  if (!apiKey || !projectId || !appId) return { status: "not-configured" };
  const config = {
    apiKey,
    projectId,
    appId,
    messagingSenderId: firebaseConfig.messagingSenderId,
  };
  const messaging = getMessaging(initializeApp(config));
  const token = await getToken(messaging, { vapidKey, serviceWorkerRegistration });
  return token ? { status: "registered", token, platform: "web" } : { status: "denied" };
}
