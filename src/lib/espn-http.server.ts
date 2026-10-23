/** Try each ESPN URL in order; return the first JSON body that loads. */
export async function espnJsonAny(urls: string[]): Promise<unknown> {
  for (const url of urls) {
    try {
      const res = await fetch(url, { headers: { accept: "application/json", "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)" } });
      if (!res.ok) continue;
      const body = await res.json().catch(() => null);
      if (body) return body;
    } catch { /* try next */ }
  }
  return null;
}
