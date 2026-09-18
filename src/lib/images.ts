import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";

/**
 * Shrinks a photo in the browser before upload so avatars and logos stay
 * small and lists keep scrolling fast.
 */
export async function shrinkImage(file: File, max = 512): Promise<Blob> {
  if (typeof window === "undefined") return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), "image/jpeg", 0.85),
  );
  return blob ?? file;
}

type Entry = { url: string; expires: number };
const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<string | null>>();

async function sign(bucket: string, path: string): Promise<string | null> {
  const key = `${bucket}/${path}`;
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.url;
  const existing = inflight.get(key);
  if (existing) return existing;

  const job = supabase.storage
    .from(bucket)
    .createSignedUrl(path, 60 * 60)
    .then(({ data }) => {
      const url = data?.signedUrl ?? null;
      if (url) cache.set(key, { url, expires: Date.now() + 50 * 60 * 1000 });
      return url;
    })
    .catch(() => null)
    .finally(() => inflight.delete(key));

  inflight.set(key, job);
  return job;
}

/** Forget a cached link so a freshly uploaded image shows right away. */
export function forgetImage(bucket: string, path: string | null | undefined) {
  if (path) cache.delete(`${bucket}/${path}`);
}

/** A viewable link for a stored image. Returns null while loading or if missing. */
export function useStoredImage(bucket: string, path: string | null | undefined) {
  const [url, setUrl] = useState<string | null>(() => {
    if (!path) return null;
    const hit = cache.get(`${bucket}/${path}`);
    return hit && hit.expires > Date.now() ? hit.url : null;
  });

  useEffect(() => {
    let alive = true;
    if (!path) {
      setUrl(null);
      return;
    }
    void sign(bucket, path).then((next) => {
      if (alive) setUrl(next);
    });
    return () => {
      alive = false;
    };
  }, [bucket, path]);

  return url;
}

export const AVATAR_BUCKET = "avatars";
export const TEAM_LOGO_BUCKET = "team-logos";
export const PROFILE_BANNER_BUCKET = "profile-banners";
