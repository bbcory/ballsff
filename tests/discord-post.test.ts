import { describe, expect, it } from "vitest";
import { base64Bytes, cleanDiscordMessage, configuredChannels, defaultDiscordMessage, DISCORD_CHANNELS, DISCORD_MAX_MESSAGE, isDiscordWebhook, isPng, retryAfterMs } from "../src/lib/discord-post";

const HOOK = "https://discord.com/api/webhooks/1568405692061192303/abcDEF_123-ghiJKL456mnoPQR789stuVWX";

describe("Discord webhooks", () => {
  it("accepts only real Discord webhook URLs", () => {
    expect(isDiscordWebhook(HOOK)).toBe(true);
    expect(isDiscordWebhook(HOOK.replace("discord.com", "discordapp.com"))).toBe(true);
    expect(isDiscordWebhook(`${HOOK}  `)).toBe(true);
    expect(isDiscordWebhook("https://evil.example/api/webhooks/1568405692061192303/abcDEF_123-ghiJKL456mnoPQR")).toBe(false);
    expect(isDiscordWebhook("http://discord.com/api/webhooks/1568405692061192303/abcDEF_123-ghiJKL456mnoPQR")).toBe(false);
    expect(isDiscordWebhook(`${HOOK}/extra`)).toBe(false);
    expect(isDiscordWebhook(undefined)).toBe(false);
    expect(isDiscordWebhook("")).toBe(false);
  });
  it("lists only channels whose secret is set and valid, names only", () => {
    const env = { DISCORD_WEBHOOK_ANALYST_PICKS: HOOK, DISCORD_WEBHOOK_TRADE_TALK: "not a url" };
    expect(configuredChannels(env)).toEqual([{ key: "analyst_picks", label: "#analyst-picks" }]);
    expect(JSON.stringify(configuredChannels(env))).not.toContain("webhooks");
  });
  it("every channel has its own secret", () => {
    expect(new Set(DISCORD_CHANNELS.map((c) => c.secret)).size).toBe(DISCORD_CHANNELS.length);
    expect(new Set(DISCORD_CHANNELS.map((c) => c.key)).size).toBe(DISCORD_CHANNELS.length);
  });
});

describe("Discord messages", () => {
  it("defuses mass pings", () => {
    const out = cleanDiscordMessage("Big week @everyone and @here, @Here too");
    expect(out).not.toMatch(/@(everyone|here)\b/i);
    expect(out).toContain("everyone");
  });
  it("tidies blank lines and fits the 2,000-character limit on a word boundary", () => {
    expect(cleanDiscordMessage("a\n\n\n\nb  \n")).toBe("a\n\nb");
    const long = cleanDiscordMessage("word ".repeat(600));
    expect(long.length).toBeLessThanOrEqual(DISCORD_MAX_MESSAGE);
    expect(long.endsWith("word…")).toBe(true);
  });
  it("default message is headline, the creator's words and the app link", () => {
    expect(defaultDiscordMessage("Biggest booms", "Chase ate.")).toBe("**Biggest booms**\n\nChase ate.\n\nbbsports.app");
    expect(defaultDiscordMessage("Biggest booms", "")).toBe("**Biggest booms**\n\nbbsports.app");
  });
});

describe("Discord upload checks", () => {
  it("measures base64 size without decoding", () => {
    expect(base64Bytes(btoa("hello"))).toBe(5);
    expect(base64Bytes(btoa("hi"))).toBe(2);
    expect(base64Bytes(btoa("abc"))).toBe(3);
  });
  it("recognizes PNG files only", () => {
    expect(isPng(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe(true);
    expect(isPng(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0]))).toBe(false);
    expect(isPng(new Uint8Array([0x89, 0x50]))).toBe(false);
  });
  it("waits as long as Discord asks, capped at 5 seconds", () => {
    expect(retryAfterMs({ retry_after: 0.5 }, null)).toBe(750);
    expect(retryAfterMs(null, "2")).toBe(2250);
    expect(retryAfterMs({ retry_after: 60 }, null)).toBe(5000);
    expect(retryAfterMs(null, null)).toBe(1000);
  });
});
