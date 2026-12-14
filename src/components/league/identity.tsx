import { useEffect, useState } from "react";
import { AVATAR_BUCKET, TEAM_LOGO_BUCKET, useStoredImage } from "@/lib/images";

export function initialsOf(name: string) {
  return (
    name
      .split(/[\s_-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("") || "?"
  );
}

type AvatarProps = {
  name: string;
  path?: string | null;
  size?: number;
  className?: string;
};

/** A person's picture, falling back to their initials. */
export function UserAvatar({ name, path, size = 36, className = "" }: AvatarProps) {
  const url = useStoredImage(AVATAR_BUCKET, path);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.34)) };
  return (
    <span
      style={style}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-2 font-bold text-muted-foreground ${className}`}
    >
      {url && !failed ? (
        <img decoding="async" src={url} alt={name} className="h-full w-full object-cover" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
}

/** A team's logo, falling back to its initials. */
export function TeamLogo({ name, path, size = 36, className = "" }: AvatarProps) {
  const isRemote = Boolean(path && /^https?:\/\//.test(path));
  const url = useStoredImage(TEAM_LOGO_BUCKET, isRemote ? null : path);
  const src = isRemote ? path : url;
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.32)) };
  return (
    <span
      style={style}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border bg-surface-2 font-bold uppercase text-muted-foreground ${className}`}
    >
      {src && !failed ? (
        <img decoding="async" src={src} alt={name} className="h-full w-full object-cover" loading="lazy" onError={() => setFailed(true)} />
      ) : (
        initialsOf(name)
      )}
    </span>
  );
}
