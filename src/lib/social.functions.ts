import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const requestMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; body: string }) =>
    z.object({ userId: z.string().uuid(), body: z.string().trim().min(1).max(500) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.rpc("social_request", {
      other_id: data.userId,
      introduction: data.body,
    });
    if (error)
      throw new Error(
        error.code === "23505"
          ? "You already sent an introduction to this person."
          : "Could not send this request.",
      );
    return { ok: true };
  });
export const respondMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; accept: boolean }) =>
    z.object({ id: z.string().uuid(), accept: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: threadId, error } = await context.supabase.rpc("social_respond", {
      request_id: data.id,
      accept: data.accept,
    });
    if (error) throw new Error("This request is no longer available.");
    return { threadId };
  });
export const getSocialInbox = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const [requests, events] = await Promise.all([
      context.supabase
        .from("message_requests")
        .select("*")
        .eq("recipient_id", context.userId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(50),
      context.supabase
        .from("social_events")
        .select("*")
        .eq("user_id", context.userId)
        .order("created_at", { ascending: false })
        .limit(30),
    ]);
    if (requests.error || events.error) throw new Error("Could not load your inbox.");
    const ids = Array.from(
      new Set([
        ...(requests.data ?? []).map((r) => r.sender_id),
        ...(events.data ?? []).map((r) => r.actor_id),
      ]),
    );
    const { data: people } = ids.length
      ? await context.supabase
          .from("profiles")
          .select("user_id,username,display_name,avatar_path")
          .in("user_id", ids)
      : { data: [] };
    return { requests: requests.data ?? [], events: events.data ?? [], people: people ?? [] };
  });
export const getContactState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) =>
    z.object({ userId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const [allowed, blocked, request] = await Promise.all([
      context.supabase.rpc("can_message", { _me: context.userId, _other: data.userId }),
      context.supabase.rpc("social_blocked", { a: context.userId, b: data.userId }),
      context.supabase
        .from("message_requests")
        .select("id,status")
        .eq("sender_id", context.userId)
        .eq("recipient_id", data.userId)
        .maybeSingle(),
    ]);
    if (allowed.error || blocked.error || request.error)
      throw new Error("Could not check conversation permissions.");
    return {
      allowed: Boolean(allowed.data),
      blocked: Boolean(blocked.data),
      requested: Boolean(request.data),
    };
  });
