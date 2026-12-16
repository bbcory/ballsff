/**
 * One short piece of writing from Claude, on Cory's own Anthropic key and under the same monthly
 * spend cap as Ask the Big Baller (baller.server canSpend / recordSpend).
 *
 * Dec 11, 2026: Start/Sit takes and trade stories used to go through the Lovable AI gateway, which
 * spends Lovable credits. Everything written by AI in the app now goes through here or through the
 * Big Baller / power rankings writers, so no AI call spends Lovable credits. Never call
 * ai.gateway.lovable.dev from new code.
 *
 * Never throws. `why` says what stopped it: "key" (no ANTHROPIC_API_KEY), "cap" (monthly cap reached),
 * "failed" (the request itself failed).
 */
import type { BallerMode } from "./baller";

export type ClaudeWrite<T> = { ok: true; out: T } | { ok: false; why: "key" | "cap" | "failed"; /** What went wrong, for logs and admin screens (Anthropic's own message when it answered). */ detail?: string };

interface Ask {
  /** "quick" = Haiku (cheap, short blurbs), "deep" = Sonnet. Priced and capped as that Big Baller mode. */
  mode: BallerMode;
  system: string;
  prompt: string;
  maxTokens: number;
  /** For logs only. */
  label: string;
  /** Give a tool to get structured output back (the tool's input); leave out for plain text. */
  tool?: { name: string; description: string; input_schema: Record<string, unknown> };
  timeoutMs?: number;
}

export async function claudeWrite<T = string>(ask: Ask): Promise<ClaudeWrite<T>> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key) return { ok: false, why: "key" };
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ask.timeoutMs ?? 60_000);
  try {
    const { canSpend, recordSpend, admin } = await import("./baller.server");
    const { costMicros, MODELS } = await import("./baller");
    const db = await admin();
    if (!(await canSpend(db, ask.mode))) return { ok: false, why: "cap" };
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: MODELS[ask.mode],
        max_tokens: ask.maxTokens,
        system: ask.system,
        messages: [{ role: "user", content: ask.prompt }],
        ...(ask.tool ? { tools: [ask.tool], tool_choice: { type: "tool", name: ask.tool.name } } : {}),
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      const body = (await res.text().catch(() => "")).slice(0, 300);
      console.error(`[${ask.label}] claude failed`, res.status, body);
      let msg = body;
      try { msg = (JSON.parse(body) as { error?: { message?: string } }).error?.message ?? body; } catch { /* not JSON */ }
      return { ok: false, why: "failed", detail: `Anthropic ${res.status}: ${msg}`.slice(0, 240) };
    }
    const j = (await res.json()) as { usage?: Record<string, number>; content?: { type: string; name?: string; text?: string; input?: unknown }[] };
    await recordSpend(db, ask.mode, costMicros(ask.mode, j.usage ?? {})).catch(() => {});
    if (ask.tool) {
      const input = j.content?.find((c) => c.type === "tool_use" && c.name === ask.tool!.name)?.input;
      return input ? { ok: true, out: input as T } : { ok: false, why: "failed", detail: `No structured answer (stop: ${(j as { stop_reason?: string }).stop_reason ?? "?"})` };
    }
    const text = (j.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("").trim();
    return text ? { ok: true, out: text as T } : { ok: false, why: "failed" };
  } catch (e) {
    console.error(`[${ask.label}] claude error`, e instanceof Error ? e.message : e);
    return { ok: false, why: "failed", detail: (e instanceof Error ? e.message : String(e)).slice(0, 240) };
  } finally {
    clearTimeout(timer);
  }
}
