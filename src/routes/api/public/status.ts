import { createFileRoute } from "@tanstack/react-router";

/**
 * Public up/down check for an outside uptime monitor (UptimeRobot or similar).
 * Times one tiny database read and the sign-in service's own health endpoint.
 * 200 = healthy, 503 = down or too slow. Returns no data, keys or error text.
 */
export const Route = createFileRoute("/api/public/status")({
  server: {
    handlers: {
      GET: async () => {
        const { CHECK_TIMEOUT_MS, healthVerdict } = await import("@/lib/health-check");
        const { withTimeout } = await import("@/lib/auth-errors");

        const time = async (run: () => Promise<boolean>) => {
          const started = Date.now();
          try {
            const ok = await withTimeout(run(), CHECK_TIMEOUT_MS, "health");
            return { ok, ms: Date.now() - started };
          } catch {
            return { ok: false, ms: Date.now() - started };
          }
        };

        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];

        const [db, auth] = await Promise.all([
          time(async () => {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const { error } = await supabaseAdmin.from("site_settings").select("key").limit(1);
            return !error;
          }),
          time(async () => {
            if (!url || !key) return false;
            const res = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key } });
            return res.ok;
          }),
        ]);

        const verdict = healthVerdict({ db, auth });
        return new Response(
          JSON.stringify({ ok: verdict.ok, problems: verdict.problems, db, auth, at: new Date().toISOString() }),
          {
            status: verdict.status,
            headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
          },
        );
      },
    },
  },
});
