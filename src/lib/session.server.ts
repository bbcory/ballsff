export type Role = "member" | "commissioner";

export async function requireMember(): Promise<Role> {
  return "commissioner";
}

export async function requireCommissioner(): Promise<Role> {
  return "commissioner";
}

export async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
