import { useEffect, useState, type ImgHTMLAttributes } from "react";
import { smallEspnImage } from "@/lib/espn-image";

/**
 * <img> for small ESPN headshots/logos: loads a thumbnail sized to `px` first,
 * the original if the thumbnail fails, then calls onError like a normal image.
 * Not for canvas exports (those need the CORS-safe image cache).
 */
export function EspnImg({ src, px, onError, loading = "lazy", decoding = "async", ...rest }: Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { src: string; px: number }) {
  const small = smallEspnImage(src, px);
  const [useOriginal, setUseOriginal] = useState(false);
  useEffect(() => setUseOriginal(false), [src]);
  return (
    <img
      {...rest}
      src={useOriginal ? src : small}
      loading={loading}
      decoding={decoding}
      onError={(e) => {
        if (!useOriginal && small !== src) setUseOriginal(true);
        else onError?.(e);
      }}
    />
  );
}
