import { createServerFn } from "@tanstack/react-start";
import { guestPreset } from "./growth";
import type { LabPool } from "./lab";
import type { LabIntel } from "./lab-boards";

/** Snapshot-only public reads: cannot select a league or initiate a model build. */
export const getGuestLab = createServerFn({ method: "GET" })
  .inputValidator((data: { preset?: string }) => ({ preset: guestPreset(data?.preset)?.key ?? "ppr" }))
  .handler(async ({ data }): Promise<{ pool: LabPool; intel: LabIntel; builtAt: string } | null> => {
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return null;
    const db = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      } },
    });
    const { data: row, error } = await db.from("public_lab_snapshots").select("pool,intel,built_at").eq("preset", data.preset).maybeSingle();
    if (error) throw new Error("Advice is temporarily unavailable. Please try again.");
    return row ? { pool: row.pool as LabPool, intel: row.intel as LabIntel, builtAt: row.built_at as string } : null;
  });