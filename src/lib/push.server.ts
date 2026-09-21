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
}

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
    ...(message.path
      ? { data: { path: message.path }, app_url: `bbsports:/${message.path}` }
      : {}),
  };
  const res = await fetch(ONESIGNAL_API, {
    method: "POST",
    headers: { Authorization: `Key ${keys.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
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
