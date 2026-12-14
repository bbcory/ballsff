import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { packBadgeQuery } from "@/lib/packs-queries";
import { AUTO_OPEN_KEY } from "./card-views";
import { HomeTile } from "@/components/league/home/home-tile";

/*
 * In a file of its own so League Home does not load card artwork: the tile is text only.
 * Keep card art imports (set-card-art, card-art-view, cards-intro) out of this file.
 */

/** Home tile: today's free pack, while it's unopened. */
export function PackReadyTile() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const q = useQuery({ ...packBadgeQuery(), enabled: Boolean(user) });
  const set = q.data?.set;
  if (!user || !q.data?.ready || !set) return null;
  return (
    <HomeTile
      label="Free daily pack"
      value="Ready"
      tone="text-primary"
      sub={`${set.name} · tap to open`}
      onClick={() => {
        try { sessionStorage.setItem(AUTO_OPEN_KEY, "1"); } catch { /* private mode */ }
        void navigate({ to: "/cards", search: { view: "packs", u: undefined } });
      }}
    />
  );
}
