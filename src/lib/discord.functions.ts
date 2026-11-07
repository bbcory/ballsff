import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { base64Bytes, cleanDiscordMessage, configuredChannels, DISCORD_CHANNEL_KEYS, DISCORD_CHANNELS, DISCORD_MAX_IMAGE_BYTES, isDiscordWebhook, isPng, retryAfterMs } from "./discord-post";

/** Only the site admin posts to the official server; creators never get this (their posts need admin approval). */
function assertSiteAdmin(allowed: unknown, error: unknown) {
  if (error || allowed !== true) throw new Error("Only the site admin can post to the BB Sports Discord.");
}

/** Which Discord channels have a webhook set up (names only; URLs never leave the server). */
export const getDiscordChannels = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: allowed, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    assertSiteAdmin(allowed, error);
    return { channels: configuredChannels(process.env as Record<string, string | undefined>) };
  });

export const postGraphicToDiscord = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    channel: z.enum(DISCORD_CHANNEL_KEYS),
    message: z.string().max(4000),
    image: z.string().min(100).max(13_000_000),
    filename: z.string().regex(/^[\w.-]{1,80}\.png$/).default("bb-sports.png"),
  }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: allowed, error } = await context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" });
    assertSiteAdmin(allowed, error);
    const channel = DISCORD_CHANNELS.find((c) => c.key === data.channel);
    const url = channel ? process.env[channel.secret] : undefined;
    if (!channel || !isDiscordWebhook(url)) throw new Error(`${channel?.label ?? "That channel"} isn't connected yet. Add its webhook in Lovable Cloud secrets.`);
    if (base64Bytes(data.image) > DISCORD_MAX_IMAGE_BYTES) throw new Error("This image is too big for Discord (10 MB limit).");
    let bytes: Uint8Array<ArrayBuffer>;
    try { const raw = atob(data.image); bytes = Uint8Array.from(raw, (ch) => ch.charCodeAt(0)); } catch { throw new Error("The image didn't upload correctly. Try again."); }
    if (!isPng(bytes)) throw new Error("Only PNG graphics can be posted.");

    const send = () => {
      const form = new FormData();
      // allowed_mentions parse [] = the post can never ping anyone, whatever the text says.
      form.append("payload_json", JSON.stringify({ content: cleanDiscordMessage(data.message), allowed_mentions: { parse: [] }, attachments: [{ id: 0, filename: data.filename }] }));
      form.append("files[0]", new Blob([bytes], { type: "image/png" }), data.filename);
      return fetch(`${url.trim()}?wait=true`, { method: "POST", body: form });
    };
    let res = await send();
    if (res.status === 429) {
      const body: unknown = await res.json().catch(() => null);
      await new Promise((r) => setTimeout(r, retryAfterMs(body, res.headers.get("retry-after"))));
      res = await send();
    }
    if (res.status === 401 || res.status === 404) throw new Error(`The ${channel.label} webhook was deleted or changed in Discord. Make a new one and update the secret.`);
    if (!res.ok) { console.error("Discord post failed", res.status, (await res.text().catch(() => "")).slice(0, 300)); throw new Error("Discord didn't accept the post. Try again in a minute."); }
    const message = await res.json().catch(() => null) as { id?: string; channel_id?: string } | null;
    const guild = process.env["DISCORD_GUILD_ID"];
    const link = guild && /^\d+$/.test(guild) && message?.id && message.channel_id ? `https://discord.com/channels/${guild}/${message.channel_id}/${message.id}` : null;
    return { ok: true as const, channel: channel.label, link };
  });
