import { createServerFn } from "@tanstack/react-start";

export type GifResult = { id: string; url: string; preview: string; width: number; height: number };

type TenorMedia = { url?: string; dims?: number[] };
type TenorItem = {
  id?: string;
  media_formats?: Record<string, TenorMedia>;
};

/**
 * GIF search. Uses Tenor when a key is configured; returns a friendly
 * "not configured" flag otherwise so the picker can explain itself.
 */
export const searchGifs = createServerFn({ method: "POST" })
  .inputValidator((d: { q: string }) => ({ q: String(d.q ?? "").slice(0, 80) }))
  .handler(async ({ data }) => {
    const key = process.env["TENOR_API_KEY"];
    if (!key) return { configured: false as const, results: [] as GifResult[] };

    const params = new URLSearchParams({
      key,
      client_key: "bb_fantasy",
      limit: "24",
      media_filter: "tinygif,gif",
      contentfilter: "medium",
    });
    const path = data.q.trim() ? "search" : "featured";
    if (data.q.trim()) params.set("q", data.q.trim());

    const res = await fetch(`https://tenor.googleapis.com/v2/${path}?${params.toString()}`);
    if (!res.ok) {
      return { configured: true as const, results: [] as GifResult[], error: `Tenor ${res.status}` };
    }
    const json = (await res.json()) as { results?: TenorItem[] };
    const results: GifResult[] = (json.results ?? []).flatMap((item) => {
      const full = item.media_formats?.["gif"];
      const tiny = item.media_formats?.["tinygif"] ?? full;
      if (!full?.url || !tiny?.url) return [];
      const dims = tiny.dims ?? [200, 200];
      return [
        {
          id: String(item.id ?? full.url),
          url: full.url,
          preview: tiny.url,
          width: dims[0] ?? 200,
          height: dims[1] ?? 200,
        },
      ];
    });
    return { configured: true as const, results };
  });
