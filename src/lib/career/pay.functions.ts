/** Career: client to server. The only thing Career asks the server for: BB Points for a first (pay.ts). */
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CAREER_PAY, CAREER_PAY_KEYS, CAREER_REF, payRef, type CareerPayKey } from "./pay";

/** Pays the firsts that haven't been paid yet and says which. While Career is being built only the site admin is paid. */
export const careerFirsts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ sport: z.enum(["nfl", "nba"]), keys: z.array(z.enum(CAREER_PAY_KEYS)).min(1).max(CAREER_PAY_KEYS.length) }).parse(d))
  .handler(async ({ data, context }): Promise<{ paid: { k: CareerPayKey; amount: number }[]; settled: CareerPayKey[] }> => {
    const [{ supabaseAdmin }, { alreadyPaid, awardOnce }, { takeRate }] = await Promise.all([import("@/integrations/supabase/client.server"), import("@/lib/points.server"), import("@/lib/rate-limit.server")]);
    const db = supabaseAdmin as any;
    const { data: admin } = await db.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    if (!admin) return { paid: [], settled: [] };
    if (!(await takeRate(`career-pay:${context.userId}`, 600, 20))) return { paid: [], settled: [] };
    const paid: { k: CareerPayKey; amount: number }[] = [];
    const settled: CareerPayKey[] = [];
    for (const x of CAREER_PAY) {
      if (!data.keys.includes(x.k)) continue;
      const ref = payRef(data.sport, x.k);
      if (!(await alreadyPaid(db, context.userId, CAREER_REF, ref))) {
        const got = await awardOnce(db, context.userId, x.amount, `Career: ${x.name}`, CAREER_REF, ref);
        // Nothing paid means today's limit is reached: it's asked for again another day.
        if (!got) continue;
        paid.push({ k: x.k, amount: got });
      }
      settled.push(x.k);
    }
    return { paid, settled };
  });
