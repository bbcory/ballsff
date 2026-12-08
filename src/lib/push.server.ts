/**
 * Server-side push sending. OneSignal is the primary provider (native iOS /
 * Android through Median); the older Firebase Cloud Messaging gateway is kept
 * as a fallback for any device still registered with an FCM token.
 * Nothing here runs in the browser; credentials come from project secrets.
 */

const FCM_GATEWAY_URL = "https://connector-gateway.lovable.dev/firebase_messaging";
const ONESIGNAL_API = "https://api.onesignal.com/notifications";

export interface PushMessage {
  title: string;
  body: string;
  /** In-app path opened when the notification is tapped, e.g. "/chat". */
  path?: string;
  /** Drop the push if it can't be delivered within this many seconds (stale draft clock, old score). */
  ttlSeconds?: number;
  /** Lock-screen grouping key (iOS thread / Android group). */
  group?: string;
  /** A newer push with this key replaces the older one. */
  collapseKey?: string;
  /** iOS: show through Focus modes. */
  timeSensitive?: boolean;
  /** Small line under the title on iOS ("Trade", "Draft", "Gift"), matching the in-app banner label. */
  subtitle?: string;
}

/** Android: the new BB logo as the notification's large icon, and the gold accent. iOS always uses the installed app's icon. */
/** Where the native app loads its screens from; notification links are built on it. */
const APP_ORIGIN = "https://bbsports.app";
const ANDROID_LARGE_ICON = "https://bbsports.app/brand/icon-192.png";
const ANDROID_ACCENT = "FFF5B301";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function oneSignalKeys() {
  const appId = process.env["ONESIGNAL_APP_ID"];
  const apiKey = process.env["ONESIGNAL_REST_API_KEY"];
  if (!appId || !apiKey) return null;
  return { appId, apiKey };
}

function fcmHeaders() {
  const lovableKey = process.env["LOVABLE_API_KEY"];
  const connectionKey = process.env["FIREBASE_MESSAGING_API_KEY"];
  if (!lovableKey || !connectionKey) return null;
  return {
    Authorization: `Bearer ${lovableKey}`,
    "X-Connection-Api-Key": connectionKey,
    "Content-Type": "application/json",
  };
}

export function pushSendConfigured() {
  return Boolean(oneSignalKeys() || fcmHeaders());
}

/** Which provider a stored device row belongs to. */
function isOneSignalRow(row: { token: string; platform?: string | null }) {
  const platform = (row.platform ?? "").toLowerCase();
  if (platform.includes("onesignal")) return true;
  // OneSignal subscription (player) IDs are UUIDs; FCM tokens never are.
  return UUID_RE.test(row.token);
}

/** Send one notification to a batch of OneSignal subscription IDs. */
async function sendOneSignal(
  subscriptionIds: string[],
  message: PushMessage,
  keys: { appId: string; apiKey: string },
) {
  const body: Record<string, unknown> = {
    app_id: keys.appId,
    include_subscription_ids: subscriptionIds,
    headings: { en: message.title },
    contents: { en: message.body },
    ...(message.subtitle ? { subtitle: { en: message.subtitle } } : {}),
    large_icon: ANDROID_LARGE_ICON,
    android_accent_color: ANDROID_ACCENT,
    // The native app (Median) opens the screen named by `targetUrl` in the notification's data
    // when it is tapped; with no targetUrl it just opens the app's first screen. Until Dec 7, 2026
    // only `path` and a custom-scheme app_url were sent, so every tap landed on the start screen.
    ...(message.path
      ? { data: { path: message.path, targetUrl: `${APP_ORIGIN}${message.path.startsWith("/") ? "" : "/"}${message.path}` } }
      : {}),
    ...(message.ttlSeconds ? { ttl: message.ttlSeconds } : {}),
    ...(message.group ? { thread_id: message.group, android_group: message.group } : {}),
    ...(message.collapseKey ? { collapse_id: message.collapseKey } : {}),
    ...(message.timeSensitive ? { ios_interruption_level: "time_sensitive" } : {}),
    // The app sets the exact unread count when it opens; each new alert adds one until then.
    ios_badgeType: "Increase",
    ios_badgeCount: 1,
  };
  const post = () =>
    fetch(ONESIGNAL_API, {
      method: "POST",
      headers: { Authorization: `Key ${keys.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  let res = await post();
  // One retry for rate limits and server hiccups, so the alert isn't simply lost.
  if (res.status === 429 || res.status >= 500) {
    await new Promise((r) => setTimeout(r, 1500));
    res = await post();
  }
  const text = await res.text();
  if (!res.ok) {
    console.error(`OneSignal send failed [${res.status}]: ${text}`);
    return { sent: 0, stale: [] as string[] };
  }
  const parsed = JSON.parse(text) as {
    recipients?: number;
    errors?: { invalid_player_ids?: string[]; invalid_external_user_ids?: string[] } | string[];
  };
  const errors = Array.isArray(parsed.errors) ? undefined : parsed.errors;
  return {
    sent: parsed.recipients ?? 0,
    stale: errors?.invalid_player_ids ?? [],
  };
}

async function sendFcmToken(token: string, message: PushMessage, headers: Record<string, string>) {
  const payload: Record<string, unknown> = {
    token,
    notification: { title: message.title, body: message.body },
    data: message.path ? { path: message.path } : {},
    ...(message.ttlSeconds || message.collapseKey || message.group
      ? {
          android: {
            ...(message.ttlSeconds ? { ttl: `${message.ttlSeconds}s` } : {}),
            ...(message.collapseKey ? { collapse_key: message.collapseKey } : {}),
            ...(message.group ? { notification: { tag: message.collapseKey ?? message.group } } : {}),
          },
        }
      : {}),
  };
  const res = await fetch(`${FCM_GATEWAY_URL}/v1/projects/_/messages:send`, {
    method: "POST",
    headers,
    body: JSON.stringify({ message: payload }),
  });
  if (!res.ok) {
    const body = await res.text();
    // Stale token — the app should delete it rather than retry.
    if (res.status === 404 || (res.status === 400 && body.includes("INVALID_ARGUMENT"))) {
      return { ok: false as const, stale: true as const };
    }
    console.error(`FCM send failed [${res.status}]: ${body}`);
    return { ok: false as const, stale: false as const };
  }
  return { ok: true as const, stale: false as const };
}

/**
 * Send a push to every registered device of the given users.
 * Stale device tokens are deleted. Returns how many sends succeeded.
 */
export async function sendPushToUsers(userIds: string[], message: PushMessage) {
  const keys = oneSignalKeys();
  const headers = fcmHeaders();
  const configured = Boolean(keys || headers);
  if (!configured || userIds.length === 0) return { sent: 0, configured };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: rows } = await supabaseAdmin
    .from("push_device_tokens")
    .select("id, token, platform")
    .in("user_id", userIds);
  if (!rows || rows.length === 0) return { sent: 0, configured };

  let sent = 0;
  const staleIds: string[] = [];

  const oneSignalRows = keys ? rows.filter(isOneSignalRow) : [];
  const fcmRows = rows.filter((row) => !oneSignalRows.includes(row));

  if (keys && oneSignalRows.length > 0) {
    for (let i = 0; i < oneSignalRows.length; i += 2000) {
      const batch = oneSignalRows.slice(i, i + 2000);
      const result = await sendOneSignal(batch.map((r) => r.token), message, keys);
      sent += result.sent;
      for (const bad of result.stale) {
        const row = batch.find((r) => r.token === bad);
        if (row) staleIds.push(row.id);
      }
    }
  }

  if (headers) {
    for (const row of fcmRows) {
      const result = await sendFcmToken(row.token, message, headers);
      if (result.ok) sent += 1;
      if (result.stale) staleIds.push(row.id);
    }
  }

  if (staleIds.length > 0) {
    await supabaseAdmin.from("push_device_tokens").delete().in("id", staleIds);
  }
  return { sent, configured };
}
