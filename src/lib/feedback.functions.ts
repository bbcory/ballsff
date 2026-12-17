import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** Site-admin switch that opens or pauses feedback intake for everyone. */
export const setFeedbackEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { enabled: boolean }) => ({ enabled: !!input.enabled }))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("site_settings").upsert(
      { key: "feedback_enabled", value: { enabled: data.enabled }, updated_at: new Date().toISOString() },
      { onConflict: "key" },
    );
    if (error) throw new Error(error.message);
    return { enabled: data.enabled };
  });

async function assertAdmin(context: { supabase: any; userId: string }) {
  const { data: isAdmin } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
  if (!isAdmin) throw new Error("Site admin only.");
}

/**
 * Site admin: reply to a piece of feedback. The sender gets a push and an
 * Activity item, and the reply is saved on the submission.
 */
export const replyToFeedback = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; reply: string; status?: string }) => ({
    id: String(d.id).slice(0, 40),
    reply: String(d.reply ?? "").trim().slice(0, 1000),
    status: typeof d.status === "string" ? d.status.slice(0, 20) : undefined,
  }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    if (data.reply.length < 2) throw new Error("Write a reply first.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data: row } = await db.from("feedback_submissions").select("user_id, message").eq("id", data.id).maybeSingle();
    if (!row) throw new Error("That feedback is gone.");
    const patch: Record<string, unknown> = { admin_reply: data.reply, replied_at: new Date().toISOString(), reviewed_by: context.userId, reviewed_at: new Date().toISOString() };
    if (data.status) patch["status"] = data.status;
    let { error } = await db.from("feedback_submissions").update(patch).eq("id", data.id);
    // Before migration 0211 the reply columns don't exist: still send the reply.
    if (error && /admin_reply|replied_at/.test(error.message)) ({ error } = await db.from("feedback_submissions").update({ reviewed_by: context.userId, reviewed_at: new Date().toISOString(), ...(data.status ? { status: data.status } : {}) }).eq("id", data.id));
    if (error) throw new Error(error.message);
    const { notify } = await import("./notify.server");
    await notify([row.user_id], "league_announcements", {
      title: "BB Sports replied to your feedback",
      body: data.reply.slice(0, 220),
      path: "/feedback",
    }).catch(() => null);
    return { ok: true };
  });

/** Let someone know their report was fixed, without writing a full reply. */
export const notifyFeedbackResolved = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => ({ id: String(d.id).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await (supabaseAdmin as any).from("feedback_submissions").select("user_id, message").eq("id", data.id).maybeSingle();
    if (!row) return { ok: false };
    const { notify, once } = await import("./notify.server");
    if (!(await once(`feedback-resolved:${data.id}`))) return { ok: true };
    await notify([row.user_id], "league_announcements", {
      title: "Something you reported is fixed",
      body: `"${String(row.message).slice(0, 120)}${String(row.message).length > 120 ? "…" : ""}" — thanks for letting us know.`,
      path: "/feedback",
    }).catch(() => null);
    return { ok: true };
  });

/**
 * Signed-out "I can't get in" request from the support page. Rate limited per
 * network. Goes to the admin Feedback page with a one-tap temporary password.
 */
export const submitLockedOut = createServerFn({ method: "POST" })
  .inputValidator((d: { username: string; contact: string; message?: string }) => ({
    username: String(d?.username ?? "").trim().slice(0, 40),
    contact: String(d?.contact ?? "").trim().slice(0, 120),
    message: String(d?.message ?? "").trim().slice(0, 600),
  }))
  .handler(async ({ data }) => {
    if (data.username.length < 3) throw new Error("Enter your username.");
    if (data.contact.length < 3) throw new Error("Tell us how to reach you (email, phone, Discord or X).");
    const { takeRate, clientIp } = await import("./rate-limit.server");
    if (!(await takeRate(`locked-out:${clientIp()}`, 3600, 3))) throw new Error("We already have your request. Hang tight.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from("support_requests").insert({ kind: "locked_out", username: data.username, contact: data.contact, message: data.message });
    if (error) throw new Error("Couldn't send that. Email support instead.");
    const { data: admins } = await (supabaseAdmin as any).from("user_roles").select("user_id").eq("role", "admin");
    const { notify } = await import("./notify.server");
    await notify(((admins ?? []) as { user_id: string }[]).map((a) => a.user_id), "league_announcements", {
      title: `Locked out: ${data.username}`,
      body: `Reach them at ${data.contact}. Set a temporary password from the Feedback page.`,
      path: "/admin/feedback",
    }).catch(() => null);
    return { ok: true };
  });

/** Site admin: open locked-out requests. */
export const listSupportRequests = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const { data, error } = await db.from("support_requests").select("*").eq("status", "open").order("created_at", { ascending: false }).limit(50);
    if (error) return { requests: [] as Array<{ id: string; username: string; contact: string; message: string; created_at: string; userId: string | null }> };
    const keys = ((data ?? []) as { username: string }[]).map((r) => r.username.toLowerCase().replace(/[^a-z0-9._-]/g, ""));
    const { data: profs } = keys.length ? await db.from("profiles").select("user_id, username_key").in("username_key", keys) : { data: [] };
    const idOf = new Map(((profs ?? []) as { user_id: string; username_key: string }[]).map((p) => [p.username_key, p.user_id]));
    return {
      requests: ((data ?? []) as Array<{ id: string; username: string; contact: string; message: string; created_at: string }>).map((r) => ({
        ...r,
        userId: idOf.get(r.username.toLowerCase().replace(/[^a-z0-9._-]/g, "")) ?? null,
      })),
    };
  });

export const closeSupportRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => ({ id: String(d.id).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context as never);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as any).from("support_requests").update({ status: "done", resolved_at: new Date().toISOString() }).eq("id", data.id);
    return { ok: true };
  });

/** The signed-in person's recent feedback with the admin's replies (never the private admin notes). */
export const myFeedback = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    let { data, error } = await db.from("feedback_submissions").select("id, message, status, created_at, admin_reply, replied_at").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(10);
    if (error) ({ data } = await db.from("feedback_submissions").select("id, message, status, created_at").eq("user_id", context.userId).order("created_at", { ascending: false }).limit(10));
    return { items: (data ?? []) as Array<{ id: string; message: string; status: string; created_at: string; admin_reply?: string | null; replied_at?: string | null }> };
  });
