import { useSession } from "@tanstack/react-start/server";
import { redirect } from "@tanstack/react-router";

export type Role = "member" | "commissioner";

export type LeagueSession = { role?: Role };

function sessionConfig() {
  return {
    password: process.env["SESSION_SECRET"]!,
    name: "league-gate",
    maxAge: 60 * 60 * 24 * 30,
    cookie: {
      httpOnly: true,
      secure: true,
      // The app is viewed inside an iframe (Lovable preview), where a
      // SameSite=Lax cookie is dropped — the gate would never stay unlocked.
      sameSite: "none" as const,
      path: "/",
    },
  };
}

export async function getLeagueSession() {
  return useSession<LeagueSession>(sessionConfig());
}

export async function currentRole(): Promise<Role | null> {
  const session = await getLeagueSession();
  return session.data.role ?? null;
}

export async function requireMember(): Promise<Role> {
  const role = await currentRole();
  if (!role) throw redirect({ to: "/unlock" });
  return role;
}

export async function requireCommissioner(): Promise<Role> {
  const role = await requireMember();
  if (role !== "commissioner") throw new Error("Commissioner access required.");
  return role;
}

export async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
