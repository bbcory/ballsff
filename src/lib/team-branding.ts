import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export type TeamBranding = {
  espn_team_id: number;
  owner_user_id: string;
  display_name: string | null;
  image_path: string | null;
  image_url: string | null;
};

async function loadTeamBranding(): Promise<TeamBranding[]> {
  const { data, error } = await supabase
    .from("team_branding")
    .select("espn_team_id, owner_user_id, display_name, image_path")
    .order("espn_team_id");
  if (error) throw new Error(error.message);

  return Promise.all(
    (data ?? []).map(async (row) => {
      let imageUrl: string | null = null;
      if (row.image_path) {
        const signed = await supabase.storage.from("team-images").createSignedUrl(row.image_path, 3600);
        imageUrl = signed.data?.signedUrl ?? null;
      }
      return { ...row, image_url: imageUrl };
    }),
  );
}

export const teamBrandingQuery = queryOptions({
  queryKey: ["team-branding"],
  queryFn: loadTeamBranding,
  staleTime: 1000 * 60 * 5,
});

export function teamIdentity<T extends { id: number; name: string; logo: string | null }>(
  team: T,
  branding: TeamBranding[],
): T {
  const custom = branding.find((item) => item.espn_team_id === team.id);
  if (!custom) return team;
  return {
    ...team,
    name: custom.display_name?.trim() || team.name,
    logo: custom.image_url || team.logo,
  };
}
