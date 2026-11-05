/** Browser-only: wraps any square/portrait graphic in a branded 1080×1920 story frame. */
function cssVar(token: string, fallback: string) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return v || fallback;
}

export async function toStory(source: Blob, opts: { kicker: string; link: string }) {
  await document.fonts.ready;
  const W = 1080, H = 1920;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Image generation is unavailable");
  const bg = cssVar("--background", "#0b1220"), fg = cssVar("--foreground", "#f5f7fb");
  const primary = cssVar("--primary", "#3b82f6"), muted = cssVar("--muted-foreground", "#8a94a6");
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  const glow = ctx.createRadialGradient(W / 2, 0, 40, W / 2, 0, 1100);
  glow.addColorStop(0, primary); glow.addColorStop(1, "transparent");
  ctx.globalAlpha = 0.28; ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
  ctx.fillStyle = primary; ctx.fillRect(80, 150, 8, 60);
  ctx.fillStyle = fg; ctx.font = "700 72px 'Bebas Neue', sans-serif"; ctx.fillText("BB SPORTS", 108, 205);
  ctx.fillStyle = muted; ctx.font = "600 30px 'Barlow', sans-serif"; ctx.fillText(opts.kicker.toUpperCase().slice(0, 48), 82, 262);
  const bmp = await createImageBitmap(source);
  const maxW = W - 80, maxH = 1340;
  const s = Math.min(maxW / bmp.width, maxH / bmp.height);
  const w = bmp.width * s, h = bmp.height * s;
  const x = (W - w) / 2, y = 320 + (maxH - h) / 2;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 28); ctx.clip(); ctx.drawImage(bmp, x, y, w, h); ctx.restore();
  bmp.close();
  ctx.textAlign = "center";
  ctx.fillStyle = fg; ctx.font = "700 44px 'Barlow', sans-serif"; ctx.fillText("Open it live", W / 2, H - 200);
  ctx.fillStyle = primary; ctx.font = "700 52px 'Bebas Neue', sans-serif";
  ctx.fillText(opts.link.replace(/^https?:\/\//, "").slice(0, 44), W / 2, H - 130);
  return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("Could not create image"))), "image/png"));
}

/**
 * Save an image. In the app it goes straight to the camera roll with no share
 * sheet; in a browser it opens the share sheet (phones) or downloads (computers).
 */
export async function shareImage(blob: Blob, filename: string, title: string, url?: string) {
  try {
    const { saveImageToPhotos } = await import("./median-native");
    if (await saveImageToPhotos(blob)) {
      const { toast } = await import("sonner");
      toast.success("Saved to Photos");
      return;
    }
  } catch { /* fall back to the browser */ }
  const file = new File([blob], filename, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.share && (!nav.canShare || nav.canShare({ files: [file] }))) {
    try { await nav.share({ files: [file], title, ...(url ? { url } : {}) }); return; }
    catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; }
  }
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = href; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}
