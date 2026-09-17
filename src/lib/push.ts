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
  | { status: "not-configured" | "unsupported" | "open-in-new-tab" | "denied" };

export function pushConfigured() {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      appId &&
      vapidKey &&
      firebaseConfig.messagingSenderId,
  );
}

async function enableNativePush(): Promise<PushResult | null> {
  try {
    const { default: Median } = await import("median-js-bridge");
    if (!Median.isNativeApp()) return null;

    const permission = await Median.firebaseMessaging.requestPermission();
    if (!permission.granted && permission.status !== "provisional") {
      return { status: "denied" };
    }

    await Median.firebaseMessaging.register();
    const registration = await Median.firebaseMessaging.getToken();
    if (!registration.token) return { status: "unsupported" };

    await Median.firebaseMessaging.setForegroundNotificationsEnabled(true).catch(() => null);
    const platform = await Median.getPlatform().catch(() => "native");
    return {
      status: "registered",
      token: registration.token,
      platform: platform === "web" ? "native" : platform,
    };
  } catch {
    return { status: "unsupported" };
  }
}

/** Refresh an already-authorized native token without showing a permission prompt. */
export async function syncNativePush(): Promise<PushResult | null> {
  try {
    const { default: Median } = await import("median-js-bridge");
    if (!Median.isNativeApp()) return null;
    const permission = await Median.firebaseMessaging.checkPermission();
    if (!permission.granted && permission.status !== "provisional") return null;

    const current = await Median.firebaseMessaging.getToken();
    const registration = current.token ? current : await Median.firebaseMessaging.register();
    if (!registration.token) return null;

    await Median.firebaseMessaging.setForegroundNotificationsEnabled(true).catch(() => null);
    const platform = await Median.getPlatform().catch(() => "native");
    return {
      status: "registered",
      token: registration.token,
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
