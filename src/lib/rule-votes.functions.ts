import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { RuleThreshold } from "./rule-vote";
import type { Proposal } from "./rule-votes.server";

async function db(): Promise<SupabaseClient> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as unknown as SupabaseClient;
}

async function memberRole(conn: SupabaseClient, leagueId: string, userId: string) {
  const { data } = await conn.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle();
  if (!data) throw new Error("You are not in this league.");
  return data.role as string;
}

export const listRuleVotes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const conn = await db();
    const role = await memberRole(conn, data.leagueId, context.userId);
    const { settle, eligibleVoters } = await import("./rule-votes.server");
    const { data: rows } = await conn
      .from("league_rule_proposals")
      .select("id, league_id, title, details, threshold, status, closes_at, proposed_by, yes_count, no_count, created_at, resolved_at")
      .eq("league_id", data.leagueId)
      .order("created_at", { ascending: false })
      .limit(20);
    const list = (rows ?? []) as (Proposal & { yes_count: number | null; no_count: number | null; created_at: string; resolved_at: string | null })[];
    for (const p of list) if (p.status === "open") p.status = await settle(conn, p);
    const ids = list.map((p) => p.id);
    const { data: votes } = ids.length ? await conn.from("league_rule_votes").select("proposal_id, user_id, vote").in("proposal_id", ids) : { data: [] };
    const people = [...new Set([...(votes ?? []).map((v) => v.user_id as string), ...list.map((p) => p.proposed_by).filter(Boolean) as string[]])];
    const { data: profiles } = people.length ? await conn.from("profiles").select("user_id, display_name, username").in("user_id", people) : { data: [] };
    const name = new Map((profiles ?? []).map((p) => [p.user_id as string, (p.display_name || p.username || "Member") as string]));
    const isCommish = role === "commissioner" || role === "co_commissioner";
    // Setting changes a vote can carry (rule-change.ts), and the one each listed vote carries.
    const [{ getLeagueSettings }, rc, { data: lg }, { data: changeRows }] = await Promise.all([
      import("./engine.server"), import("./rule-change"),
      conn.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle(),
      ids.length ? conn.from("lab_cache").select("key, payload").in("key", ids.map((id) => `rule-change:${id}`)) : Promise.resolve({ data: [] as { key: string; payload: unknown }[] }),
    ]);
    const settingsNow = await getLeagueSettings(data.leagueId).catch(() => null);
    const sportNow = String(lg?.sport ?? "nfl");
    const changeOf = new Map(((changeRows ?? []) as { key: string; payload: { key: string; value: string } }[]).map((r) => [r.key.slice("rule-change:".length), r.payload]));
    return {
      menu: settingsNow ? rc.ruleChangeMenu(settingsNow, sportNow) : [],
      eligible: await eligibleVoters(conn, data.leagueId),
      proposals: list.map((p) => {
        const mine = (votes ?? []).filter((v) => v.proposal_id === p.id);
        return {
          id: p.id,
          title: p.title,
          details: p.details,
          threshold: p.threshold,
          status: p.status as "open" | "passed" | "failed" | "cancelled",
          closesAt: p.closes_at,
          proposedBy: p.proposed_by ? name.get(p.proposed_by) ?? "Member" : "Member",
          yes: mine.filter((v) => v.vote).map((v) => name.get(v.user_id) ?? "Member"),
          no: mine.filter((v) => !v.vote).map((v) => name.get(v.user_id) ?? "Member"),
          myVote: mine.find((v) => v.user_id === context.userId)?.vote ?? null,
          canCancel: p.status === "open" && (isCommish || p.proposed_by === context.userId),
          /** "Trade deadline week: Week 12" when this vote changes a setting if it passes. */
          change: settingsNow ? rc.ruleChangeLine(settingsNow, sportNow, changeOf.get(p.id)) : null,
        };
      }),
    };
  });

export const proposeRule = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string; title: string; details: string; threshold: RuleThreshold; days: number; change?: { key: string; value: string } | null }) => ({
    change: d.change && typeof d.change.key === "string" && typeof d.change.value === "string" ? { key: d.change.key.slice(0, 40), value: d.change.value.slice(0, 40) } : null,
    leagueId: String(d.leagueId).slice(0, 40),
    title: String(d.title ?? "").trim().slice(0, 120),
    details: String(d.details ?? "").trim().slice(0, 2000),
    threshold: (d.threshold === "two_thirds" ? "two_thirds" : "majority") as RuleThreshold,
    days: Math.min(7, Math.max(1, Math.round(Number(d.days) || 3))),
  }))
  .handler(async ({ data, context }) => {
    if (data.title.length < 3) throw new Error("Give the rule a short title.");
    const conn = await db();
    await memberRole(conn, data.leagueId, context.userId);
    const { assertNotDemo } = await import("./demo-account.server");
    await assertNotDemo(context.userId, "propose rules");
    const { count } = await conn.from("league_rule_proposals").select("id", { count: "exact", head: true }).eq("league_id", data.leagueId).eq("status", "open");
    if ((count ?? 0) >= 5) throw new Error("This league already has 5 open votes. Let some finish first.");
    // A setting change has to be one this league can vote on, and a real change, before the vote opens.
    if (data.change) {
      const [{ getLeagueSettings }, { applyRuleChange }, { data: lg }] = await Promise.all([import("./engine.server"), import("./rule-change"), conn.from("leagues").select("sport").eq("id", data.leagueId).maybeSingle()]);
      const check = applyRuleChange(await getLeagueSettings(data.leagueId), String(lg?.sport ?? "nfl"), data.change);
      if (!check.ok) throw new Error(check.error);
    }
    const { data: row, error } = await conn
      .from("league_rule_proposals")
      .insert({ league_id: data.leagueId, proposed_by: context.userId, title: data.title, details: data.details, threshold: data.threshold, closes_at: new Date(Date.now() + data.days * 86_400_000).toISOString() })
      .select("id")
      .single();
    if (error || !row) throw new Error("Couldn't start that vote.");
    if (data.change) await (await import("./rule-votes.server")).storeChange(conn, row.id as string, data.change);
    // The proposer votes yes.
    await conn.from("league_rule_votes").insert({ proposal_id: row.id, user_id: context.userId, vote: true });
    const { notifyRuleVote } = await import("./notify.server");
    await notifyRuleVote({ leagueId: data.leagueId, proposalId: row.id, kind: "open", title: data.title, actorId: context.userId }).catch(() => null);
    return { id: row.id as string };
  });

export const castRuleVote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { proposalId: string; vote: boolean }) => ({ proposalId: String(d.proposalId).slice(0, 40), vote: Boolean(d.vote) }))
  .handler(async ({ data, context }) => {
    const conn = await db();
    const { data: p } = await conn.from("league_rule_proposals").select("id, league_id, title, details, threshold, status, closes_at, proposed_by").eq("id", data.proposalId).maybeSingle();
    if (!p) throw new Error("That vote doesn't exist.");
    await memberRole(conn, p.league_id as string, context.userId);
    const { assertNotDemo } = await import("./demo-account.server");
    await assertNotDemo(context.userId, "vote");
    const { settle } = await import("./rule-votes.server");
    if ((await settle(conn, p as Proposal)) !== "open") throw new Error("This vote has closed.");
    await conn.from("league_rule_votes").upsert({ proposal_id: p.id, user_id: context.userId, vote: data.vote, created_at: new Date().toISOString() }, { onConflict: "proposal_id,user_id" });
    return { status: await settle(conn, p as Proposal) };
  });

export const cancelRuleProposal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { proposalId: string }) => ({ proposalId: String(d.proposalId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const conn = await db();
    const { data: p } = await conn.from("league_rule_proposals").select("league_id, proposed_by").eq("id", data.proposalId).maybeSingle();
    if (!p) throw new Error("That vote doesn't exist.");
    const role = await memberRole(conn, p.league_id as string, context.userId);
    if (p.proposed_by !== context.userId && role !== "commissioner" && role !== "co_commissioner") throw new Error("Only the person who proposed it or the commissioner can cancel.");
    await conn.from("league_rule_proposals").update({ status: "cancelled", resolved_at: new Date().toISOString() }).eq("id", data.proposalId).eq("status", "open");
    return { ok: true };
  });
