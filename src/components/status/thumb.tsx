import { useState } from "react";

import { smallEspnImage } from "@/lib/espn-image";

/** Lazy, thumbnail-sized headshot; falls back to the original image if the thumbnail fails. */
export function Thumb({ src, px, className }: { src: string; px: number; className?: string }) {
  const [full, setFull] = useState(false);
  if (!src) return null;
  return (
    <img
      src={full ? src : smallEspnImage(src, px)}
      alt=""
      loading="lazy"
      decoding="async"
      width={px}
      height={px}
      onError={() => setFull(true)}
      className={className ?? "h-full w-full object-cover"}
    />
  );
}
