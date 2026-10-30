import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Star } from "lucide-react";

import { sportPrefsQuery } from "@/lib/sports-scores-queries";
import { toggleFavoriteTeam } from "@/lib/sports-scores.functions";
import { sportHasTeamProfiles, type SportKey } from "@/lib/sports-config";

interface Team { code: string; name?: string; logo?: string }

/** One-tap favorite for either team; favorites lead the scores board. */
export function FavoriteTeamsRow({ sport, away, home, signedIn }: { sport: SportKey; away: Team; home: Team; signedIn: boolean }) {
  const queryClient = useQueryClient();
  const prefs = useQuery({ ...sportPrefsQuery, enabled: signedIn });
  if (!signedIn || !sportHasTeamProfiles(sport) || !away.code || !home.code) return null;
  const favs = (prefs.data?.favorites?.[sport] ?? []) as string[];
  const toggle = async (code: string) => {
    const res = await toggleFavoriteTeam({ data: { sport, code } }).catch(() => null);
    if (res) queryClient.setQueryData(["sport-prefs"], { order: prefs.data?.order ?? [], favorites: res.favorites });
  };
  return (
    <div className="mt-2 flex items-center gap-1.5">
      <span className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">Favorite</span>
      {[away, home].map((t) => {
        const on = favs.includes(t.code);
        return (
          <button
            key={t.code}
            type="button"
            aria-pressed={on}
            aria-label={on ? `Remove ${t.name || t.code} from favorites` : `Favorite ${t.name || t.code}`}
            onClick={() => void toggle(t.code)}
            className={`flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold uppercase ${on ? "border-primary/60 bg-primary/10 text-primary" : "border-border bg-surface-2 text-muted-foreground"}`}
          >
            <Star className={`h-3 w-3 ${on ? "fill-primary" : ""}`} />
            {t.code}
          </button>
        );
      })}
    </div>
  );
}
