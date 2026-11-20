import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * The nightly trivia show (rules: trivia-show.ts, I/O: trivia-show.server.ts).
 * Phones poll getTriviaState; it never carries an answer for an open question.
 */

export const getTriviaState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = await import("./trivia-show.server");
    return s.triviaState(context.userId);
  });

export const triviaStateQuery = () => queryOptions({ queryKey: ["trivia", "state"], queryFn: () => getTriviaState(), staleTime: 500 });

export const joinTriviaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = await import("./trivia-show.server");
    const { takeRate } = await import("./rate-limit.server");
    if (!(await takeRate(`trivia-join:${context.userId}`, 60, 10))) return { ok: false, reason: "Slow down a second." };
    return s.joinTrivia(context.userId);
  });

export const answerTriviaFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ round: z.number().int().min(0).max(9), choice: z.number().int().min(0).max(3) }).parse(d))
  .handler(async ({ data, context }) => {
    const s = await import("./trivia-show.server");
    return s.answerTrivia(context.userId, data.round, data.choice);
  });

async function assertAdmin(userId: string) {
  const { isSiteAdmin, admin } = await import("./baller.server");
  if (!(await isSiteAdmin(await admin(), userId))) throw new Error("Site admin only.");
}

export const getTriviaAdmin = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    const s = await import("./trivia-show.server");
    return s.triviaAdmin();
  });

export const triviaAdminQuery = () => queryOptions({ queryKey: ["trivia", "admin"], queryFn: () => getTriviaAdmin(), staleTime: 5_000 });

const questionZ = z.object({
  q: z.string().min(8).max(240),
  options: z.array(z.string().min(1).max(80)).length(4),
  answer: z.number().int().min(0).max(3),
  source: z.string().max(200).default(""),
  difficulty: z.number().int().min(1).max(3).default(2),
});
const dayZ = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const saveTriviaSetFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ day: dayZ, questions: z.array(questionZ).max(10).optional(), spares: z.array(questionZ).max(6).optional(), approve: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const s = await import("./trivia-show.server");
    await s.saveTriviaSet(data.day, context.userId, { ...(data.questions ? { questions: data.questions } : {}), ...(data.spares ? { spares: data.spares } : {}), ...(data.approve !== undefined ? { approve: data.approve } : {}) });
    return s.triviaAdmin();
  });

export const rewriteTriviaSetFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ day: dayZ }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const s = await import("./trivia-show.server");
    const made = await s.rewriteTriviaSet(data.day);
    return { made, admin: await s.triviaAdmin() };
  });

export const voidTriviaQuestionFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ day: dayZ, round: z.number().int().min(0).max(9) }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const s = await import("./trivia-show.server");
    const r = await s.voidQuestion(data.day, data.round);
    return { ...r, admin: await s.triviaAdmin() };
  });
