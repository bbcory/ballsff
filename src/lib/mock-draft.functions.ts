import { createServerFn } from "@tanstack/react-start";

import { requireMember, db } from "./session.server";
import type { MockDraftRecord, MockPick } from "./mock-draft";

export const listMockDrafts = createServerFn({ method: "POST" })
  .inputValidator((data: { ownerKey: string }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    const key = (data.ownerKey ?? "").trim().toLowerCase();
    if (!key) return [] as MockDraftRecord[];
    const supabase = await db();
    const { data: rows } = await supabase
      .from("mock_drafts")
      .select("id, title, slot, rounds, team_count, picks, created_at")
      .eq("owner_key", key)
      .order("created_at", { ascending: false })
      .limit(30);
    return (rows ?? []) as unknown as MockDraftRecord[];
  });

export const saveMockDraft = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      ownerKey: string;
      ownerName: string;
      espnTeamId: number | null;
      title: string;
      slot: number;
      rounds: number;
      teamCount: number;
      picks: MockPick[];
    }) => data,
  )
  .handler(async ({ data }) => {
    await requireMember();
    const key = (data.ownerKey ?? "").trim().toLowerCase();
    if (!key) throw new Error("Check in with your name first so we know whose mock this is.");
    const supabase = await db();
    const { error } = await supabase.from("mock_drafts").insert({
      owner_key: key,
      owner_name: (data.ownerName ?? "").trim().slice(0, 60),
      espn_team_id: data.espnTeamId ?? null,
      title: (data.title ?? "").trim().slice(0, 80) || "Untitled mock",
      slot: data.slot,
      rounds: data.rounds,
      team_count: data.teamCount,
      picks: data.picks as unknown as never,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteMockDraft = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string; ownerKey: string }) => data)
  .handler(async ({ data }) => {
    await requireMember();
    const key = (data.ownerKey ?? "").trim().toLowerCase();
    const supabase = await db();
    await supabase.from("mock_drafts").delete().eq("id", data.id).eq("owner_key", key);
    return { ok: true };
  });
