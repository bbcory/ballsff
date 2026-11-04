import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type GifResult = { id: string; url: string; preview: string; width: number; height: number };

type GiphyImage = { url?: string; width?: string; height?: string };
type GiphyItem = {
  id?: string;
  images?: {
    original?: GiphyImage;
    fixed_width?: GiphyImage;
    preview_gif?: GiphyImage;
  };
};

/**
 * GIF search. Uses GIPHY (Tenor was shut down June 30, 2026) when a key is
 * configured; returns a friendly "not configured" flag otherwise so the
 * picker can explain itself.
 */
export const searchGifs = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { q: string }) => ({ q: String(d.q ?? "").slice(0, 80) }))
  .handler(async ({ data }) => {
    const key = process.env["GIPHY_API_KEY"];
    if (!key) return { configured: false as const, results: [] as GifResult[] };

    const params = new URLSearchParams({
      api_key: key,
      limit: "24",
      rating: "pg-13",
      bundle: "messaging_non_clips",
    });
    const path = data.q.trim() ? "search" : "trending";
    if (data.q.trim()) params.set("q", data.q.trim());

    const res = await fetch(`https://api.giphy.com/v1/gifs/${path}?${params.toString()}`);
    if (!res.ok) {
      return { configured: true as const, results: [] as GifResult[], error: `GIPHY ${res.status}` };
    }
    const json = (await res.json()) as { data?: GiphyItem[] };
    const results: GifResult[] = (json.data ?? []).flatMap((item) => {
      const full = item.images?.original;
      const previewImg =
        item.images?.fixed_width ?? item.images?.preview_gif ?? full;
      if (!full?.url || !previewImg?.url) return [];
      const width = Number(previewImg.width) || 200;
      const height = Number(previewImg.height) || 200;
      return [
        {
          id: String(item.id ?? full.url),
          url: full.url,
          preview: previewImg.url,
          width,
          height,
        },
      ];
    });
    return { configured: true as const, results };
  });
