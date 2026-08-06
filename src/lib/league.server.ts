type AnyClient = {
  from: (table: string) => any;
};

export async function applyTrade(supabase: AnyClient, tradeId: string) {
  const { data: items } = await supabase
    .from("trade_items")
    .select("*")
    .eq("trade_id", tradeId);

  for (const item of items ?? []) {
    if (item.kind === "player" && item.player_id) {
      await supabase
        .from("roster_players")
        .update({ team_id: item.to_team_id })
        .eq("id", item.player_id);
    }
    if (item.kind === "pick" && item.pick_id) {
      await supabase
        .from("draft_picks")
        .update({ current_team_id: item.to_team_id })
        .eq("id", item.pick_id);
    }
  }
}
