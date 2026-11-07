/**
 * Posting Creator Studio graphics to the BB Sports Discord.
 * Pure rules only (tested): which channels exist, which secret holds each
 * channel's webhook, and how a message is cleaned before it leaves the app.
 * The webhook URLs themselves live only in Lovable Cloud secrets.
 */

export const DISCORD_CHANNELS = [
  { key: "analyst_picks", label: "#analyst-picks", secret: "DISCORD_WEBHOOK_ANALYST_PICKS" },
  { key: "announcements", label: "#announcements", secret: "DISCORD_WEBHOOK_ANNOUNCEMENTS" },
  { key: "start_sit", label: "#start-sit", secret: "DISCORD_WEBHOOK_START_SIT" },
  { key: "trade_talk", label: "#trade-talk", secret: "DISCORD_WEBHOOK_TRADE_TALK" },
  { key: "waivers", label: "#waivers-and-streamers", secret: "DISCORD_WEBHOOK_WAIVERS" },
  { key: "rankings_talk", label: "#rankings-talk", secret: "DISCORD_WEBHOOK_RANKINGS_TALK" },
  { key: "show_your_squad", label: "#show-your-squad", secret: "DISCORD_WEBHOOK_SHOW_YOUR_SQUAD" },
  { key: "sunday_sweat", label: "#sunday-sweat", secret: "DISCORD_WEBHOOK_SUNDAY_SWEAT" },
] as const;
export type DiscordChannelKey = typeof DISCORD_CHANNELS[number]["key"];
export const DISCORD_CHANNEL_KEYS = DISCORD_CHANNELS.map((c) => c.key) as [DiscordChannelKey, ...DiscordChannelKey[]];

/** Discord's attachment limit for servers without boosts is 10 MB; stay under it. */
export const DISCORD_MAX_IMAGE_BYTES = 9_500_000;
/** Discord message content limit. */
export const DISCORD_MAX_MESSAGE = 2000;

const WEBHOOK = /^https:\/\/(?:canary\.|ptb\.)?(?:discord|discordapp)\.com\/api\/webhooks\/\d{5,25}\/[\w-]{20,200}$/;
/** Only real Discord webhook URLs are ever called, so a mistyped secret can't send the image elsewhere. */
export function isDiscordWebhook(url: string | undefined | null): url is string {
  return typeof url === "string" && WEBHOOK.test(url.trim());
}

/** The channels whose webhook secret is set and valid. */
export function configuredChannels(env: Record<string, string | undefined>) {
  return DISCORD_CHANNELS.filter((c) => isDiscordWebhook(env[c.secret])).map(({ key, label }) => ({ key, label }));
}

/**
 * Clean a message before it posts: trims, collapses runs of blank lines,
 * defuses @everyone / @here so a graphic post can never mass-ping the server,
 * and fits Discord's 2,000-character limit without cutting a word in half.
 */
export function cleanDiscordMessage(text: string) {
  let out = text.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  out = out.replace(/@(everyone|here)\b/gi, "@​$1");
  if (out.length <= DISCORD_MAX_MESSAGE) return out;
  const cut = out.slice(0, DISCORD_MAX_MESSAGE - 1);
  const space = cut.lastIndexOf(" ");
  return `${space > DISCORD_MAX_MESSAGE - 200 ? cut.slice(0, space) : cut}…`;
}

/** Bytes in a base64 string without decoding it (for the size check before upload). */
export function base64Bytes(b64: string) {
  const clean = b64.replace(/\s/g, "");
  const pad = clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0;
  return Math.floor((clean.length * 3) / 4) - pad;
}

/** PNG files start with these 8 bytes; anything else is refused. */
export function isPng(bytes: Uint8Array) {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  return bytes.length > sig.length && sig.every((b, i) => bytes[i] === b);
}

/** Default message for a graphic: bold headline, the creator's own words, the app link. */
export function defaultDiscordMessage(title: string, caption?: string | null) {
  return cleanDiscordMessage([title.trim() ? `**${title.trim()}**` : "", caption?.trim() ?? "", "bbsports.app"].filter(Boolean).join("\n\n"));
}

/** How long to wait after a 429, capped so a request never hangs. */
export function retryAfterMs(body: unknown, header: string | null) {
  const fromBody = body && typeof body === "object" && "retry_after" in body ? Number((body as { retry_after: unknown }).retry_after) : NaN;
  const fromHeader = header === null || header.trim() === "" ? NaN : Number(header);
  const seconds = Number.isFinite(fromBody) ? fromBody : fromHeader;
  return Number.isFinite(seconds) && seconds >= 0 ? Math.min(5000, Math.ceil(seconds * 1000) + 250) : 1000;
}
