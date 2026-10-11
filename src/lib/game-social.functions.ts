import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
const scope = z.object({
  sport: z.string().min(1).max(20),
  competition: z.string().max(40).default(""),
  gameId: z.string().min(1).max(80),
});
type Scope = { sport: string; competition: string; gameId: string };
export const getGameSocial = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Scope & { before?: string }) =>
    scope.extend({ before: z.string().datetime().optional() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    let messages = context.supabase
      .from("game_conversations")
      .select("*")
      .eq("sport", data.sport)
      .eq("competition", data.competition)
      .eq("game_id", data.gameId)
      .order("created_at", { ascending: false })
      .limit(30);
    if (data.before) messages = messages.lt("created_at", data.before);
    const [posts, watchers] = await Promise.all([
      messages,
      context.supabase
        .from("game_watching")
        .select("*")
        .eq("sport", data.sport)
        .eq("competition", data.competition)
        .eq("game_id", data.gameId)
        .gt("expires_at", new Date().toISOString())
        .limit(30),
    ]);
    if (posts.error || watchers.error) throw new Error("Could not load the game conversation.");
    const ids = Array.from(
      new Set([
        ...(posts.data ?? []).map((p) => p.user_id),
        ...(watchers.data ?? []).map((p) => p.user_id),
      ]),
    );
    const [people, reactions] = await Promise.all([
      ids.length
        ? context.supabase
            .from("profiles")
            .select("user_id,display_name,username,avatar_path")
            .in("user_id", ids)
        : Promise.resolve({ data: [] }),
      posts.data?.length
        ? context.supabase
            .from("game_conversation_reactions")
            .select("*")
            .in(
              "message_id",
              posts.data.map((p) => p.id),
            )
        : Promise.resolve({ data: [] }),
    ]);
    return {
      posts: posts.data ?? [],
      watchers: watchers.data ?? [],
      people: people.data ?? [],
      reactions: reactions.data ?? [],
    };
  });
export const postGameMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Scope & { body: string; replyTo?: string }) =>
    scope
      .extend({ body: z.string().trim().min(1).max(1000), replyTo: z.string().uuid().optional() })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("game_conversations")
      .insert({
        sport: data.sport,
        competition: data.competition,
        game_id: data.gameId,
        user_id: context.userId,
        body: data.body,
        reply_to_id: data.replyTo ?? null,
      });
    if (error) throw new Error("Could not post. Please wait a moment and try again.");
    return { ok: true };
  });
export const setGameWatching = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: Scope & { watching: boolean }) =>
    scope.extend({ watching: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = data.watching
      ? await context.supabase
          .from("game_watching")
          .upsert({
            user_id: context.userId,
            sport: data.sport,
            competition: data.competition,
            game_id: data.gameId,
          })
      : await context.supabase
          .from("game_watching")
          .delete()
          .eq("user_id", context.userId)
          .eq("sport", data.sport)
          .eq("competition", data.competition)
          .eq("game_id", data.gameId);
    if (error) throw new Error("Could not update watching status.");
    return { ok: true };
  });
export const reactGameMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { id: string; emoji: string; remove: boolean }) =>
    z
      .object({
        id: z.string().uuid(),
        emoji: z.enum(["🔥", "👏", "😂", "👍"]),
        remove: z.boolean(),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { error } = data.remove
      ? await context.supabase
          .from("game_conversation_reactions")
          .delete()
          .eq("message_id", data.id)
          .eq("user_id", context.userId)
          .eq("emoji", data.emoji)
      : await context.supabase
          .from("game_conversation_reactions")
          .upsert({ message_id: data.id, user_id: context.userId, emoji: data.emoji });
    if (error) throw new Error("Could not update reaction.");
    return { ok: true };
  });
