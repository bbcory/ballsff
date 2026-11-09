import { getRequest } from "@tanstack/react-start/server";

/**
 * Simple sliding-window rate limits backed by rate_limit_take (migration 0211).
 * Fails open: if the database function isn't there yet (migration not applied)
 * or the call errors, the request goes through — a limiter must never take the
 * app down.
 */
export async function takeRate(key: string, windowSeconds: number, max: number): Promise<boolean> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as unknown as {
      rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>;
    }).rpc("rate_limit_take", { _key: key.slice(0, 200), _window_seconds: windowSeconds, _max: max });
    if (error) return true;
    return data !== false;
  } catch {
    return true;
  }
}

/** The caller's network address (Cloudflare header first), or "unknown". */
export function clientIp(): string {
  try {
    const h = (getRequest() as unknown as Request | undefined)?.headers;
    return (h?.get("cf-connecting-ip") || h?.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown").slice(0, 64);
  } catch {
    return "unknown";
  }
}
