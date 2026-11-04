import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/** account_recovery_codes is newer than the generated types. */
async function admin(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

const NO_MATCH = "That username and recovery code don't match.";

export const getRecoveryStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const { data } = await db.from("account_recovery_codes").select("created_at").eq("user_id", context.userId).maybeSingle();
    return { hasCode: !!data, createdAt: (data?.created_at as string | undefined) ?? null };
  });

/** Makes (or replaces) the caller's code. The plain code is shown once and never stored. */
export const createRecoveryCode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { assertNotDemo } = await import("./demo-account.server");
    await assertNotDemo(context.userId, "make a recovery code");
    const { newRecoveryCode, normalizeRecoveryCode, hashRecoveryCode } = await import("./recovery-code");
    const code = newRecoveryCode();
    const hash = await hashRecoveryCode(context.userId, normalizeRecoveryCode(code)!);
    const db = await admin();
    const { error } = await db.from("account_recovery_codes").upsert(
      { user_id: context.userId, code_hash: hash, created_at: new Date().toISOString(), failed_attempts: 0, locked_until: null },
      { onConflict: "user_id" },
    );
    if (error) throw new Error("Couldn't save a recovery code. Try again.");
    return { code };
  });

/** Signed-out reset: username + recovery code + new password. The code is used up on success. */
export const resetPasswordWithCode = createServerFn({ method: "POST" })
  .inputValidator((input: { username: string; code: string; password: string }) => ({
    username: String(input.username ?? "").slice(0, 64),
    code: String(input.code ?? "").slice(0, 40),
    password: String(input.password ?? "").slice(0, 200),
  }))
  .handler(async ({ data }) => {
    if (data.password.length < 8) throw new Error("Use at least 8 characters for the new password.");
    const { normalizeUsername } = await import("./account.functions");
    const { normalizeRecoveryCode, hashRecoveryCode, lockoutUntil } = await import("./recovery-code");
    const normalized = normalizeRecoveryCode(data.code);
    if (!normalized) throw new Error("Recovery codes are 16 letters and numbers, like ABCD-EFGH-JKLM-NPQR.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const profile = await supabaseAdmin.from("profiles").select("user_id").eq("username_key", normalizeUsername(data.username)).maybeSingle();
    const userId = profile.data?.user_id;
    if (!userId) throw new Error(NO_MATCH);

    const db = await admin();
    const row = await db.from("account_recovery_codes").select("code_hash, failed_attempts, locked_until").eq("user_id", userId).maybeSingle();
    if (!row.data) throw new Error(NO_MATCH);
    const now = new Date();
    if (row.data.locked_until && new Date(row.data.locked_until as string) > now) {
      throw new Error("Too many wrong tries. Wait a while and try again, or contact support.");
    }

    const hash = await hashRecoveryCode(userId, normalized);
    // Claim the code by deleting it; only one request can win, so it can't be used twice.
    const claimed = await db.from("account_recovery_codes").delete().eq("user_id", userId).eq("code_hash", hash).select("user_id");
    if (!claimed.data?.length) {
      const failed = Number(row.data.failed_attempts ?? 0) + 1;
      const until = lockoutUntil(failed, now);
      await db
        .from("account_recovery_codes")
        .update({ failed_attempts: failed, locked_until: until ? until.toISOString() : null })
        .eq("user_id", userId);
      throw new Error(NO_MATCH);
    }

    const updated = await supabaseAdmin.auth.admin.updateUserById(userId, { password: data.password });
    if (updated.error) {
      // Put the code back so the person can try again.
      await db.from("account_recovery_codes").insert({ user_id: userId, code_hash: hash, failed_attempts: 0 });
      throw new Error("Couldn't set the new password. Try again.");
    }
    return { ok: true as const };
  });

/** Site admin only: sets a temporary password for someone locked out without a code. */
export const adminSetTemporaryPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => ({ userId: String(input.userId ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const { data: isAdmin } = await (context.supabase as unknown as SupabaseClient).rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!isAdmin) throw new Error("Site admin only.");
    const { isDemoUser } = await import("./demo-account.server");
    if (await isDemoUser(data.userId)) throw new Error("The demo account resets itself.");
    const { newRecoveryCode } = await import("./recovery-code");
    // Reuse the recovery alphabet: easy to read out loud, no look-alike characters.
    const temp = newRecoveryCode().slice(0, 9).replace("-", "").toLowerCase() + "!";
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const res = await supabaseAdmin.auth.admin.updateUserById(data.userId, { password: temp });
    if (res.error) throw new Error("Couldn't reset that password.");
    return { password: temp };
  });
