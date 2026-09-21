/**
 * Server-side push sending via the Firebase Cloud Messaging connector gateway.
 * Nothing here runs in the browser; tokens come from public.push_device_tokens.
 */

const GATEWAY_URL = "https://connector-gateway.lovable.dev/firebase_messaging";

export interface PushMessage {
  title: string;
  body: string;
  /** In-app path opened when the notification is tapped, e.g. "/chat". */
  path?: string;
  /**
   * Groups related alerts so phones stack them under one thread (per matchup,
   * per league) instead of scattering them down the lock screen.
   */
  group?: string;
}

async function gatewayKeys() {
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
  return Boolean(
    process.env["LOVABLE_API_KEY"] && process.env["FIREBASE_MESSAGING_API_KEY"],
  );
}

async function sendToToken(token: string, message: PushMessage, headers: Record<string, string>) {
  const payload: Record<string, unknown> = {
    token,
    notification: { title: message.title, body: message.body },
    data: message.path ? { path: message.path } : {},
  };
  if (message.group) {
    payload["android"] = { tag: message.group };
    payload["apns"] = { payload: { aps: { "thread-id": message.group } } };
  }
  const res = await fetch(`${GATEWAY_URL}/v1/projects/_/messages:send`, {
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
  const headers = await gatewayKeys();
  if (!headers || userIds.length === 0) return { sent: 0, configured: Boolean(headers) };

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: rows } = await supabaseAdmin
    .from("push_device_tokens")
    .select("id, token")
    .in("user_id", userIds);
  if (!rows || rows.length === 0) return { sent: 0, configured: true };

  let sent = 0;
  const staleIds: string[] = [];
  for (const row of rows) {
    const result = await sendToToken(row.token, message, headers);
    if (result.ok) sent += 1;
    if (result.stale) staleIds.push(row.id);
  }
  if (staleIds.length > 0) {
    await supabaseAdmin.from("push_device_tokens").delete().in("id", staleIds);
  }
  return { sent, configured: true };
}
