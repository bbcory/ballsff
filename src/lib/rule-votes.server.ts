/** Server-only: decide rule votes and save the result (rulebook entry + league alert). */
import type { SupabaseClient } from "@supabase/supabase-js";

import type { RuleThreshold } from "./rule-vote";

export async function eligibleVoters(conn: SupabaseClient, leagueId: string) {
  const { count } = await conn.from("league_members").select("user_id", { count: "exact", head: true }).eq("league_id", leagueId).eq("status", "active").eq("hidden", false);
  return count ?? 0;
}

export type Proposal = { id: string; league_id: string; title: string; details: string; threshold: RuleThreshold; status: string; closes_at: string; proposed_by: string | null };

/** Decide an open vote if it's time; the first request to decide it saves the result. */
export async function settle(conn: SupabaseClient, p: Proposal) {
  if (p.status !== "open") return p.status;
  const [{ data: votes }, eligible] = await Promise.all([
    conn.from("league_rule_votes").select("vote").eq("proposal_id", p.id),
    eligibleVoters(conn, p.league_id),
  ]);
  const yes = (votes ?? []).filter((v) => v.vote).length;
  const no = (votes ?? []).length - yes;
  const { ruleVoteOutcome, resultLine } = await import("./rule-vote");
  const outcome = ruleVoteOutcome({ yes, no, eligible, threshold: p.threshold, closed: Date.parse(p.closes_at) <= Date.now() });
  if (outcome === "open") return "open";
  const now = new Date();
  const { data: won } = await conn
    .from("league_rule_proposals")
    .update({ status: outcome, yes_count: yes, no_count: no, resolved_at: now.toISOString() })
    .eq("id", p.id)
    .eq("status", "open")
    .select("id");
  if (!won?.length) return outcome;
  if (outcome === "passed") {
    const { data: last } = await conn.from("rules_sections").select("sort_order").eq("league_id", p.league_id).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    await conn.from("rules_sections").insert({
      league_id: p.league_id,
      title: p.title,
      body: `${p.details.trim() ? p.details.trim() + "\n\n" : ""}${resultLine("passed", yes, no, now)}`,
      sort_order: Number(last?.sort_order ?? 0) + 1,
    });
  }
  const { notifyRuleVote } = await import("./notify.server");
  await notifyRuleVote({ leagueId: p.league_id, proposalId: p.id, kind: outcome, title: p.title, yes, no }).catch(() => null);
  return outcome;
}

/** Scheduled: close votes whose time is up, even if nobody opens the page. */
export async function settleDueRuleVotes() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const conn = supabaseAdmin as unknown as SupabaseClient;
  const { data } = await conn
    .from("league_rule_proposals")
    .select("id, league_id, title, details, threshold, status, closes_at, proposed_by")
    .eq("status", "open")
    .lte("closes_at", new Date().toISOString())
    .limit(50);
  let settled = 0;
  for (const p of (data ?? []) as Proposal[]) if ((await settle(conn, p).catch(() => "open")) !== "open") settled++;
  return { settled };
}
