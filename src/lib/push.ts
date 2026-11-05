/**
 * Web push registration via Firebase Cloud Messaging.
 * Safe to call anywhere: returns a status instead of throwing when push is
 * unavailable (not configured, unsupported browser, inside an iframe, denied).
 * The Firebase library loads only when someone turns on web push, not with every page.
 */

import { appWorkerUrl } from "./app-worker";

const appId = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_APP_ID"] as
  | string
  | undefined;
const vapidKey = import.meta.env["VITE_LOVABLE_CONNECTOR_FIREBASE_MESSAGING_VAPID_KEY"] as
  | string
  | undefined;

export const firebaseConfig = {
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
  if (result && typeof result === "object" && "data" in result) {
    return tokenFrom((result as { data?: unknown }).data);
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

function isPromiseLike(value: unknown): value is PromiseLike<unknown> {
  return Boolean(
    value &&
      (typeof value === "object" || typeof value === "function") &&
      "then" in value &&
      typeof (value as { then?: unknown }).then === "function",
  );
}

type MedianPackage = typeof import("median-js-bridge").default;

type InjectedFirebaseMessaging = {
  checkPermission?: (params: { callback: (result: unknown) => void }) => unknown;
  requestPermission?: (params: { callback: (result: unknown) => void }) => unknown;
  register?: (params: { callback: (result: unknown) => void }) => unknown;
  getToken?: (params: { callback: (result: unknown) => void }) => unknown;
  setForegroundNotificationsEnabled?: (params: {
    enabled: boolean;
    callback?: (result: unknown) => void;
  }) => unknown;
};

type NativeMedian = {
  packageBridge: MedianPackage;
  injectedMessaging: InjectedFirebaseMessaging | null;
};

function injectedMessaging(): InjectedFirebaseMessaging | null {
  const bridges = window as unknown as {
    median?: { firebaseMessaging?: InjectedFirebaseMessaging };
    gonative?: { firebaseMessaging?: InjectedFirebaseMessaging };
  };
  return bridges.median?.firebaseMessaging ?? bridges.gonative?.firebaseMessaging ?? null;
}

async function loadNativeMedian(): Promise<NativeMedian | null> {
  const { default: Median } = await import("median-js-bridge");
  if (Median.isNativeApp()) {
    return { packageBridge: Median, injectedMessaging: injectedMessaging() };
  }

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
  return Median.isNativeApp()
    ? { packageBridge: Median, injectedMessaging: injectedMessaging() }
    : null;
}

/**
 * Older app builds can stay silent for a bridge call they were not built with,
 * so one unanswered step must not stop the rest of the registration attempt.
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

type MessagingAction = "checkPermission" | "requestPermission" | "register" | "getToken";

const NATIVE_PUSH_REGISTERED_KEY = "bb_native_push_registered_v1";

export function hasRegisteredNativePush() {
  try {
    return window.localStorage.getItem(NATIVE_PUSH_REGISTERED_KEY) === "1";
  } catch {
    return false;
  }
}

export function rememberNativePushRegistration() {
  try {
    window.localStorage.setItem(NATIVE_PUSH_REGISTERED_KEY, "1");
  } catch {
    /* registration still works when storage is unavailable */
  }
}

/**
 * Median has two supported bridge modes. The injected library answers through
 * callback objects, while median-js-bridge answers with promises. App Studio
 * can be configured for either mode, so always use the bridge that is present.
 */
async function callNativeMessaging(
  native: NativeMedian,
  action: MessagingAction,
  timeoutMs = 5000,
): Promise<unknown | null> {
  // App Studio supports either its injected bridge or the NPM bridge mode.
  // When the installed build injects firebaseMessaging, use that exact bridge:
  // the NPM bridge's callbacks are intentionally disabled in injected mode.
  const injectedMethod = native.injectedMessaging?.[action];
  if (typeof injectedMethod === "function") {
    return nativeTry(
      new Promise<unknown>((resolve, reject) => {
        let settled = false;
        const finish = (result: unknown) => {
          if (settled) return;
          settled = true;
          resolve(result);
        };
        try {
          const returned = injectedMethod.call(native.injectedMessaging, { callback: finish });
          // Some recent builds expose promise-returning methods on window.median,
          // while older builds answer only through the callback object.
          if (isPromiseLike(returned)) {
            void Promise.resolve(returned).then(finish, reject);
          } else if (returned !== undefined) {
            finish(returned);
          }
        } catch (error) {
          reject(error);
        }
      }),
      timeoutMs,
    );
  }

  // No injected plugin means App Studio is using the NPM integration mode.
  const packageCall: Promise<unknown> = (() => {
    switch (action) {
      case "checkPermission":
        return native.packageBridge.firebaseMessaging.checkPermission();
      case "requestPermission":
        return native.packageBridge.firebaseMessaging.requestPermission();
      case "register":
        return native.packageBridge.firebaseMessaging.register();
      case "getToken":
        return native.packageBridge.firebaseMessaging.getToken();
    }
  })();
  return nativeTry(packageCall, timeoutMs);
}

async function enableForegroundNotifications(native: NativeMedian) {
  const injectedMethod = native.injectedMessaging?.setForegroundNotificationsEnabled;
  if (typeof injectedMethod === "function") {
    try {
      injectedMethod.call(native.injectedMessaging, { enabled: true });
    } catch {
      /* foreground display is optional */
    }
    return;
  }
  await nativeTry(
    native.packageBridge.firebaseMessaging.setForegroundNotificationsEnabled(true),
    3000,
  );
}

async function nativePlatform(native: NativeMedian) {
  const platform = await nativeTry(native.packageBridge.getPlatform(), 3000);
  return typeof platform === "string" && platform !== "web" ? platform : "native";
}

async function readNativeToken(
  native: NativeMedian,
  registrationResult?: unknown,
) {
  const registeredToken = tokenFrom(registrationResult);
  if (registeredToken) return registeredToken;

  // iOS can report registration success before APNs/FCM has finished handing
  // the token back to the WebView. Give that handoff several chances.
  // If register itself never answered, make one direct token check and stop.
  // Repeating a command unsupported by the installed build only extends the
  // spinner and leaves several native callbacks waiting.
  const delays = registrationResult == null ? [0] : [0, 700, 1600];
  for (const delay of delays) {
    if (delay) await wait(delay);
    const token = tokenFrom(await callNativeMessaging(native, "getToken", 3000));
    if (token) return token;
  }
  return null;
}

async function enableNativePush(): Promise<PushResult | null> {
  try {
    const native = await loadNativeMedian();
    if (!native) return null;

    // Returning users often already have a token. Read it before opening or
    // waiting on a permission dialog so re-registering is effectively instant.
    const existingToken = tokenFrom(await callNativeMessaging(native, "getToken", 3000));
    if (existingToken) {
      await enableForegroundNotifications(native);
      const platform = await nativePlatform(native);
      return { status: "registered", token: existingToken, platform };
    }

    const currentPermission = (await callNativeMessaging(native, "checkPermission", 3000)) as
      | { granted?: boolean; status?: string }
      | null;
    const permission = currentPermission?.granted
      ? currentPermission
      : ((await callNativeMessaging(native, "requestPermission", 5000)) as
          | { granted?: boolean; status?: string }
          | null);
    if (permission && permission.granted === false && permission.status !== "provisional") {
      return { status: "denied" };
    }

    const registration = await callNativeMessaging(native, "register", 5000);
    const token = await readNativeToken(native, registration);

    if (!token) {
      return {
        status: "registration-failed",
        detail: permission
          ? "Phone permission is on, but Median did not return a Firebase token from this installed build. Fully close and reopen the app, then try once more."
          : "The Median app bridge is connected, but its Firebase Messaging plugin did not answer. Fully close and reopen this installed build, then try once more.",
      };
    }

    await enableForegroundNotifications(native);
    const platform = await nativePlatform(native);
    return {
      status: "registered",
      token,
      platform,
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
    const native = await loadNativeMedian();
    if (!native) return null;
    const permission = (await callNativeMessaging(native, "checkPermission")) as
      | { granted?: boolean; status?: string }
      | null;
    if (!permission || (permission.granted === false && permission.status !== "provisional")) {
      return null;
    }

    const current = await callNativeMessaging(native, "getToken");
    const registration = tokenFrom(current)
      ? current
      : await callNativeMessaging(native, "register", 12000);
    const token = await readNativeToken(native, registration);
    if (!token) return null;

    await enableForegroundNotifications(native);
    const platform = await nativePlatform(native);
    return {
      status: "registered",
      token,
      platform,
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
  const { isSupported, getMessaging, getToken } = await import("firebase/messaging");
  const { initializeApp } = await import("firebase/app");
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

  // One worker carries both push and the app's device cache: the same URL the app
  // registers at start-up, so neither replaces the other.
  const serviceWorkerRegistration = await navigator.serviceWorker.register(
    appWorkerUrl(firebaseConfig),
    { updateViaCache: "none" },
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
